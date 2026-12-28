/* OpenSSH Ed25519 key parser, generator, formatter and signer (uses vendor/nacl-fast.min.js) */
(function (global) {
  'use strict';

  const te = new TextEncoder();
  const td = new TextDecoder();

  function u8ToB64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64ToU8(str) {
    const clean = String(str || '').replace(/\s+/g, '');
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function writeU32(n) {
    return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  }
  function readU32(buf, off) {
    return ((buf[off] << 24) | (buf[off + 1] << 16) | (buf[off + 2] << 8) | buf[off + 3]) >>> 0;
  }
  function concatU8(...arrs) {
    let total = 0;
    for (const a of arrs) total += a.length;
    const out = new Uint8Array(total);
    let off = 0;
    for (const a of arrs) { out.set(a, off); off += a.length; }
    return out;
  }
  function writeSshStr(bytesOrStr) {
    const b = typeof bytesOrStr === 'string' ? te.encode(bytesOrStr) : bytesOrStr;
    return concatU8(writeU32(b.length), b);
  }
  function readSshStr(buf, state) {
    if (state.off + 4 > buf.length) throw new Error('Повреждён OpenSSH ключ (EOF).');
    const len = readU32(buf, state.off);
    state.off += 4;
    if (state.off + len > buf.length) throw new Error('Повреждён OpenSSH ключ (неверная длина поля).');
    const slice = buf.subarray(state.off, state.off + len);
    state.off += len;
    return slice;
  }
  function formatOpenSshPublicKey(pub32, comment = 'altare-app') {
    const blob = concatU8(writeSshStr('ssh-ed25519'), writeSshStr(pub32));
    const safeComment = String(comment || 'altare-app').replace(/[\r\n]/g, ' ').trim();
    return `ssh-ed25519 ${u8ToB64(blob)}${safeComment ? ' ' + safeComment : ''}`;
  }
  async function computeFingerprint(pub32) {
    const blob = concatU8(writeSshStr('ssh-ed25519'), writeSshStr(pub32));
    if (global.crypto && global.crypto.subtle) {
      const hash = new Uint8Array(await global.crypto.subtle.digest('SHA-256', blob));
      return 'SHA256:' + u8ToB64(hash).replace(/=+$/, '');
    }
    return 'ed25519:' + u8ToB64(pub32).slice(0, 16);
  }
  function formatOpenSshPrivatePem(pub32, sec64, comment = 'altare-app') {
    const magic = concatU8(te.encode('openssh-key-v1'), new Uint8Array([0]));
    const pubBlob = concatU8(writeSshStr('ssh-ed25519'), writeSshStr(pub32));
    const check = new Uint8Array([0x5a, 0xa5, 0x3c, 0xc3]);
    let privInner = concatU8(
      check, check,
      writeSshStr('ssh-ed25519'),
      writeSshStr(pub32),
      writeSshStr(sec64),
      writeSshStr(comment)
    );
    const padLen = (8 - (privInner.length % 8)) % 8;
    const pad = new Uint8Array(padLen);
    for (let i = 0; i < padLen; i++) pad[i] = i + 1;
    privInner = concatU8(privInner, pad);
    const raw = concatU8(
      magic,
      writeSshStr('none'),
      writeSshStr('none'),
      writeSshStr(new Uint8Array(0)),
      writeU32(1),
      writeSshStr(pubBlob),
      writeSshStr(privInner)
    );
    const b64 = u8ToB64(raw);
    const lines = b64.match(/.{1,70}/g) || [];
    return `-----BEGIN OPENSSH PRIVATE KEY-----\n${lines.join('\n')}\n-----END OPENSSH PRIVATE KEY-----\n`;
  }

  async function parseOpenSshPrivateKey(pem) {
    const m = String(pem || '').match(/-----BEGIN OPENSSH PRIVATE KEY-----([\s\S]+?)-----END OPENSSH PRIVATE KEY-----/);
    if (!m) {
      throw new Error('Ожидается OpenSSH-ключ формата "-----BEGIN OPENSSH PRIVATE KEY-----" (Ed25519).');
    }
    const buf = b64ToU8(m[1]);
    const magic = 'openssh-key-v1\0';
    if (buf.length < magic.length || td.decode(buf.subarray(0, magic.length)) !== magic) {
      throw new Error('Неверная сигнатура openssh-key-v1.');
    }
    const st = { off: magic.length };
    const cipher = td.decode(readSshStr(buf, st));
    const kdf = td.decode(readSshStr(buf, st));
    readSshStr(buf, st); // kdfoptions
    if (cipher !== 'none' || kdf !== 'none') {
      throw new Error('Приватный ключ защищён паролем SSH. Снимите пароль (ssh-keygen -p -N "") или сгенерируйте новый ключ здесь — приложение само зашифрует его AES-256-GCM.');
    }
    const numKeys = readU32(buf, st.off); st.off += 4;
    if (numKeys < 1) throw new Error('В файле нет ни одного ключа.');
    readSshStr(buf, st); // public key blob
    const privBlob = readSshStr(buf, st);
    const pst = { off: 0 };
    const c1 = readU32(privBlob, pst.off); pst.off += 4;
    const c2 = readU32(privBlob, pst.off); pst.off += 4;
    if (c1 !== c2) throw new Error('Контрольная сумма OpenSSH ключа не совпала.');
    const keyType = td.decode(readSshStr(privBlob, pst));
    if (keyType !== 'ssh-ed25519') {
      throw new Error(`Поддерживается только Ed25519 (получен тип: ${keyType}).`);
    }
    const pub = readSshStr(privBlob, pst);
    const sec = readSshStr(privBlob, pst);
    const commentBytes = readSshStr(privBlob, pst);
    const comment = td.decode(commentBytes);
    if (pub.length !== 32 || sec.length !== 64) {
      throw new Error('Некорректная длина ключа Ed25519.');
    }
    return {
      secretKeyB64: u8ToB64(sec),
      publicKeyB64: u8ToB64(pub),
      publicKeyOpenSsh: formatOpenSshPublicKey(pub, comment || 'altare-app'),
      fingerprint: await computeFingerprint(pub),
      comment: comment || 'altare-app',
    };
  }

  async function generateKeyPair(comment = 'altare-app') {
    if (!global.nacl || !global.nacl.sign) throw new Error('Не загружена библиотека nacl-fast.min.js');
    const kp = global.nacl.sign.keyPair();
    return {
      secretKeyB64: u8ToB64(kp.secretKey),
      publicKeyB64: u8ToB64(kp.publicKey),
      publicKeyOpenSsh: formatOpenSshPublicKey(kp.publicKey, comment),
      privateKeyPem: formatOpenSshPrivatePem(kp.publicKey, kp.secretKey, comment),
      fingerprint: await computeFingerprint(kp.publicKey),
      comment,
    };
  }

  function signMessageB64(messageStr, secretKeyB64) {
    if (!global.nacl || !global.nacl.sign) throw new Error('Не загружена библиотека nacl-fast.min.js');
    const msg = te.encode(String(messageStr));
    const sec = b64ToU8(secretKeyB64);
    if (sec.length !== 64) throw new Error('Неверная длина секретного ключа Ed25519.');
    const sig = global.nacl.sign.detached(msg, sec);
    return u8ToB64(sig);
  }

  global.SshEd25519 = {
    parseOpenSshPrivateKey,
    generateKeyPair,
    signMessageB64,
    formatOpenSshPublicKey,
  };
})(window);
