import RFB from "./vendor/novnc/core/rfb.js";
import keysyms from "./vendor/novnc/core/input/keysymdef.js";

(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);

  function readBoolPref(key) {
    try { return localStorage.getItem(key) === "1"; } catch { return false; }
  }
  function writePref(key, val) {
    try { localStorage.setItem(key, val); } catch {}
  }
  function readJsonPref(key) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
  }

  const vncState = {
    rfb: null,
    connected: false,
    connecting: false,
    running: false,
    installed: true,
    geometry: "1280x720",
    scaleMode: (() => {
      try {
        const v = localStorage.getItem("vnc_scale_mode");
        return ["remote", "scale", "stretch", "cover", "off"].includes(v) ? v : "remote";
      } catch { return "remote"; }
    })(),
    fullscreen: false,
    orientation: "auto", // auto | landscape | portrait
    drawerOpen: false,
    dragMode: false,
    inputMode: (() => {
      try {
        const v = localStorage.getItem("vnc_input_mode");
        return v === "touch" ? "touch" : "mouse";
      } catch { return "mouse"; }
    })(),
    ctrlHeld: false,
    altHeld: false,
    winHeld: false,
    shiftHeld: false,
    floatKbdEnabled: readBoolPref("vnc_float_kbd"),
    floatKeysEnabled: readBoolPref("vnc_float_keys"),
    floatMouseEnabled: readBoolPref("vnc_float_mouse"),
    immersiveFs: readBoolPref("vnc_immersive_fs"),
    customKeys: [],
    editingKeyIdx: null,
    kbdFocused: false,
    kbdActuallyOpened: false,
    mouseLeftHeld: false,
    mouseRightHeld: false,
    audioEnabled: false,
    audioAvailable: false,
    audioRunning: false,
    audioCodec: (() => {
      try {
        const v = localStorage.getItem("vnc_audio_codec");
        return v === "pcm" || v === "mp3" ? v : "mp3";
      } catch { return "mp3"; }
    })(),
    audioWs: null,
    audioCtx: null,
    audioNextTime: 0,
    audioPendingByte: null,
    audioEl: null,
    audioMs: null,
    audioSb: null,
    audioQueue: [],
    audioObjUrl: null,
    audioSampleRate: 24000,
    statusText: "Не подключено",
  };

  function api() { return window.__panelApi; }
  function toast(msg) { try { api()?.showToast?.(msg); } catch {} }

  function setDrawerOpen(open) {
    vncState.drawerOpen = !!open;
    const d = $("vncDrawer");
    const h = $("vncHandle");
    if (d) d.classList.toggle("open", vncState.drawerOpen);
    if (h) {
      h.classList.toggle("open", vncState.drawerOpen);
      h.textContent = vncState.drawerOpen ? "‹" : "›";
    }
  }

  function patchDisplayCoordMapping(rfb, customActive) {
    const disp = rfb?._display;
    const canvas = rfb?._canvas;
    if (!disp || !canvas) return;
    if (!disp.__origAbsX) {
      disp.__origAbsX = disp.absX.bind(disp);
      disp.__origAbsY = disp.absY.bind(disp);
    }
    if (customActive) {
      disp.absX = (x) => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !disp._fbWidth) return disp.__origAbsX(x);
        return Math.max(0, Math.min(disp._fbWidth - 1, Math.round((x / rect.width) * disp._fbWidth)));
      };
      disp.absY = (y) => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.height || !disp._fbHeight) return disp.__origAbsY(y);
        return Math.max(0, Math.min(disp._fbHeight - 1, Math.round((y / rect.height) * disp._fbHeight)));
      };
    } else {
      disp.absX = disp.__origAbsX;
      disp.absY = disp.__origAbsY;
    }
  }

  function updateCoverCanvasSize() {
    if (vncState.scaleMode !== "cover" || !vncState.rfb) return;
    const screenEl = $("vncScreen");
    const canvas = vncState.rfb._canvas;
    const disp = vncState.rfb._display;
    if (!screenEl || !canvas || !disp || !disp._fbWidth || !disp._fbHeight) return;
    const sw = screenEl.clientWidth;
    const sh = screenEl.clientHeight;
    if (!sw || !sh) return;
    const scale = Math.max(sw / disp._fbWidth, sh / disp._fbHeight);
    canvas.style.width = `${Math.ceil(disp._fbWidth * scale)}px`;
    canvas.style.height = `${Math.ceil(disp._fbHeight * scale)}px`;
  }

  function clearCustomCanvasStyles(rfb) {
    const canvas = rfb?._canvas;
    if (canvas) {
      canvas.style.width = "";
      canvas.style.height = "";
    }
  }

  function applyScaleMode(mode, userChanged = false) {
    if (!["remote", "scale", "stretch", "cover", "off"].includes(mode)) mode = "remote";
    const prevMode = vncState.scaleMode;
    vncState.scaleMode = mode;
    writePref("vnc_scale_mode", mode);
    const sel = $("vncScaleMode");
    if (sel && sel.value !== mode) sel.value = mode;
    const screenEl = $("vncScreen");
    if (screenEl) {
      screenEl.classList.toggle("mode-stretch", mode === "stretch");
      screenEl.classList.toggle("mode-cover", mode === "cover");
    }
    if (!vncState.rfb) return;
    if (mode === "scale") {
      patchDisplayCoordMapping(vncState.rfb, false);
      clearCustomCanvasStyles(vncState.rfb);
      vncState.rfb.resizeSession = false;
      vncState.rfb.clipViewport = false;
      vncState.rfb.scaleViewport = true;
    } else if (mode === "stretch") {
      vncState.rfb.resizeSession = false;
      vncState.rfb.clipViewport = false;
      vncState.rfb.scaleViewport = false;
      patchDisplayCoordMapping(vncState.rfb, true);
    } else if (mode === "cover") {
      vncState.rfb.resizeSession = false;
      vncState.rfb.clipViewport = false;
      vncState.rfb.scaleViewport = false;
      patchDisplayCoordMapping(vncState.rfb, true);
      updateCoverCanvasSize();
      setTimeout(updateCoverCanvasSize, 120);
    } else if (mode === "remote") {
      patchDisplayCoordMapping(vncState.rfb, false);
      clearCustomCanvasStyles(vncState.rfb);
      vncState.rfb.scaleViewport = false;
      vncState.rfb.clipViewport = false;
      vncState.rfb.resizeSession = true;
    } else {
      patchDisplayCoordMapping(vncState.rfb, false);
      clearCustomCanvasStyles(vncState.rfb);
      vncState.rfb.resizeSession = false;
      vncState.rfb.scaleViewport = false;
      vncState.rfb.clipViewport = true;
    }
    // If leaving "remote" (which may have shrunk :1 to e.g. 360x573), restore selected desktop geometry live
    if (userChanged && prevMode === "remote" && mode !== "remote" && vncState.running) {
      const target = $("vncGeomSelect")?.value || vncState.geometry || "1280x720";
      resizeVncRemote(target, true);
    }
  }

  function notifyFullscreen(active) {
    vncState.fullscreen = !!active;
    document.body.classList.toggle("vnc-fullscreen", vncState.fullscreen);
    document.body.classList.toggle("term-fullscreen", vncState.fullscreen);
    const fsBtn = $("vncFullscreenBtn");
    if (fsBtn) fsBtn.classList.toggle("active-toggle", vncState.fullscreen);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({
        type: "panel:fullscreen",
        active: vncState.fullscreen,
        immersive: vncState.immersiveFs,
      }, "*");
    } else {
      try {
        if (vncState.fullscreen && vncState.immersiveFs) {
          document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
        } else if (document.fullscreenElement) {
          document.exitFullscreen?.().catch(() => {});
        }
      } catch {}
    }
    setTimeout(() => {
      if (vncState.rfb) applyScaleMode(vncState.scaleMode);
    }, 150);
  }

  function setOrientation(mode) {
    vncState.orientation = mode;
    const lbl = $("vncRotateLabel");
    const btn = $("vncRotateBtn");
    if (lbl) lbl.textContent = mode === "landscape" ? "Портретная" : "Альбомная";
    if (btn) btn.classList.toggle("active-toggle", mode === "landscape");
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "panel:orientation", mode }, "*");
    } else {
      try {
        if (mode === "unlock" && screen.orientation?.unlock) screen.orientation.unlock();
        else if (screen.orientation?.lock) screen.orientation.lock(mode).catch(() => {});
      } catch {}
    }
    toast(mode === "landscape" ? "Ориентация: альбомная" : mode === "portrait" ? "Ориентация: портретная" : "Ориентация: авто");
  }

  function syncGeomSelects(val) {
    ["vncGeomSelect", "vncEmptyGeom"].forEach((id) => {
      const sel = $(id);
      if (sel && Array.from(sel.options).some((o) => o.value === val)) sel.value = val;
    });
  }

  function renderStatus() {
    const badge = $("vncStatusBadge");
    if (badge) {
      if (vncState.connected) { badge.textContent = "Онлайн"; badge.className = "badge ok"; }
      else if (vncState.connecting) { badge.textContent = "Вход…"; badge.className = "badge warn"; }
      else if (vncState.running) { badge.textContent = vncState.geometry; badge.className = "badge info"; }
      else { badge.textContent = vncState.installed ? "Стоп" : "Нет VNC"; badge.className = "badge"; }
    }
    const show = (id, vis) => { const el = $(id); if (el) el.style.display = vis ? "flex" : "none"; };
    show("vncStartBtn", !vncState.running);
    show("vncStopBtn", vncState.running);
    show("vncConnectBtn", !vncState.connected);
    show("vncDisconnectBtn", vncState.connected);
    const connBtn = $("vncConnectBtn");
    if (connBtn) connBtn.disabled = vncState.connecting || !vncState.installed;
    const emptyEl = $("vncEmpty");
    if (emptyEl) emptyEl.classList.toggle("hidden", vncState.connected || vncState.connecting);
    const hintEl = $("vncEmptyText");
    if (hintEl) hintEl.textContent = vncState.statusText;
    updateAudioUi();
    updateFloatingOverlays();
  }

  function updateAudioUi() {
    const btn = $("vncAudioBtn");
    const lbl = $("vncAudioLabel");
    const icon = $("vncAudioIcon");
    const sel = $("vncAudioCodec");
    if (sel && sel.value !== vncState.audioCodec) sel.value = vncState.audioCodec;
    if (btn) {
      btn.classList.toggle("active-toggle", vncState.audioEnabled);
      btn.setAttribute("aria-pressed", String(vncState.audioEnabled));
    }
    if (lbl) {
      lbl.textContent = vncState.audioEnabled
        ? `Звук: вкл (${vncState.audioCodec.toUpperCase()})`
        : "Звук: выкл";
    }
    if (icon) {
      icon.innerHTML = vncState.audioEnabled
        ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
        : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
    }
  }

  function stopAudio(silent = false) {
    const wasOn = vncState.audioEnabled || !!vncState.audioWs;
    vncState.audioEnabled = false;
    if (vncState.audioWs) {
      const ws = vncState.audioWs;
      vncState.audioWs = null;
      try { ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close(); } catch {}
    }
    if (vncState.audioCtx) {
      try { vncState.audioCtx.close(); } catch {}
      vncState.audioCtx = null;
    }
    vncState.audioNextTime = 0;
    vncState.audioPendingByte = null;
    vncState.audioQueue = [];
    vncState.audioSb = null;
    vncState.audioMs = null;
    if (vncState.audioEl) {
      try { vncState.audioEl.pause(); vncState.audioEl.removeAttribute("src"); vncState.audioEl.load(); } catch {}
      try { vncState.audioEl.remove(); } catch {}
      vncState.audioEl = null;
    }
    if (vncState.audioObjUrl) {
      try { URL.revokeObjectURL(vncState.audioObjUrl); } catch {}
      vncState.audioObjUrl = null;
    }
    updateAudioUi();
    if (wasOn && !silent) toast("Звук выключен");
  }

  function appendMp3Chunk(buf) {
    if (!vncState.audioSb || !vncState.audioMs || vncState.audioMs.readyState !== "open") {
      if (vncState.audioQueue.length < 40) vncState.audioQueue.push(buf);
      return;
    }
    vncState.audioQueue.push(buf);
    drainMp3Queue();
  }

  function drainMp3Queue() {
    const sb = vncState.audioSb;
    const el = vncState.audioEl;
    if (!sb || sb.updating || !vncState.audioMs || vncState.audioMs.readyState !== "open") return;
    // Prune old buffered audio & keep latency tight
    if (el && sb.buffered && sb.buffered.length > 0) {
      const start = sb.buffered.start(0);
      const end = sb.buffered.end(sb.buffered.length - 1);
      if (end - el.currentTime > 1.2) {
        try { el.currentTime = Math.max(start, end - 0.35); } catch {}
      }
      if (el.currentTime - start > 6.0) {
        try { sb.remove(start, el.currentTime - 2.0); return; } catch {}
      }
    }
    const next = vncState.audioQueue.shift();
    if (!next) return;
    try {
      sb.appendBuffer(next);
    } catch {
      vncState.audioQueue = [];
    }
  }

  function playPcmChunk(arrayBuf) {
    const ctx = vncState.audioCtx;
    if (!ctx) return;
    let bytes = new Uint8Array(arrayBuf);
    if (vncState.audioPendingByte !== null) {
      const merged = new Uint8Array(bytes.length + 1);
      merged[0] = vncState.audioPendingByte;
      merged.set(bytes, 1);
      bytes = merged;
      vncState.audioPendingByte = null;
    }
    if (bytes.length % 2 === 1) {
      vncState.audioPendingByte = bytes[bytes.length - 1];
      bytes = bytes.subarray(0, bytes.length - 1);
    }
    const n = bytes.length / 2;
    if (n === 0) return;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const audioBuf = ctx.createBuffer(1, n, vncState.audioSampleRate || 24000);
    const ch = audioBuf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = view.getInt16(i * 2, true) / 32768;

    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(ctx.destination);
    const now = ctx.currentTime;
    if (vncState.audioNextTime < now + 0.02 || vncState.audioNextTime > now + 0.45) {
      vncState.audioNextTime = now + 0.08;
    }
    src.start(vncState.audioNextTime);
    vncState.audioNextTime += audioBuf.duration;
  }

  async function startAudio() {
    if (!api()) return;
    if (!vncState.running) {
      toast("Сначала запустите XFCE4");
      return;
    }
    stopAudio(true);

    let codec = vncState.audioCodec === "pcm" ? "pcm" : "mp3";
    // Verify MSE MP3 support inside this WebView; fall back to PCM if unavailable
    const mseMp3Ok = typeof window.MediaSource === "function" && MediaSource.isTypeSupported("audio/mpeg");
    if (codec === "mp3" && !mseMp3Ok) {
      codec = "pcm";
      vncState.audioCodec = "pcm";
      toast("WebView не поддерживает MP3 MSE — переключено на PCM");
    }

    // Create/resume audio player synchronously inside user click gesture (Android WebView autoplay rule)
    if (codec === "pcm") {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { toast("Web Audio API не поддерживается"); return; }
      let ctx;
      try { ctx = new AC({ sampleRate: 24000 }); } catch { ctx = new AC(); }
      vncState.audioCtx = ctx;
      vncState.audioSampleRate = 24000;
      vncState.audioNextTime = 0;
      try { if (ctx.state === "suspended") ctx.resume().catch(() => {}); } catch {}
    } else {
      const el = document.createElement("audio");
      el.autoplay = true;
      el.playsInline = true;
      el.style.display = "none";
      const ms = new MediaSource();
      const objUrl = URL.createObjectURL(ms);
      el.src = objUrl;
      document.body.appendChild(el);
      vncState.audioEl = el;
      vncState.audioMs = ms;
      vncState.audioObjUrl = objUrl;
      vncState.audioQueue = [];
      ms.addEventListener("sourceopen", () => {
        if (vncState.audioMs !== ms) return;
        try {
          const sb = ms.addSourceBuffer("audio/mpeg");
          sb.mode = "sequence";
          sb.addEventListener("updateend", drainMp3Queue);
          vncState.audioSb = sb;
          drainMp3Queue();
          el.play().catch(() => {});
        } catch (err) {
          stopAudio(true);
          toast(`Ошибка MP3-потока: ${err.message}`);
        }
      }, { once: true });
    }

    vncState.audioEnabled = true;
    updateAudioUi();

    try {
      const tk = await api().apiFetch("/api/vnc/audio-ticket", { method: "POST" });
      if (!vncState.audioEnabled) return;
      if (!tk?.ticket) throw new Error("Не получен аудиотикет");
      const wsUrl = api().wsUrl(`/api/ws/audio?ticket=${encodeURIComponent(tk.ticket)}&codec=${encodeURIComponent(codec)}`);
      const ws = new WebSocket(wsUrl);
      ws.binaryType = "arraybuffer";
      vncState.audioWs = ws;

      ws.onmessage = (ev) => {
        if (vncState.audioWs !== ws) return;
        if (typeof ev.data === "string") {
          try {
            const meta = JSON.parse(ev.data);
            if (meta.sampleRate) vncState.audioSampleRate = meta.sampleRate;
            if (meta.codec && meta.codec !== codec) {
              // Server fell back (e.g. missing ffmpeg)
              toast(`Сервер переключил звук на ${meta.codec.toUpperCase()}`);
            }
          } catch {}
          return;
        }
        if (codec === "pcm") playPcmChunk(ev.data);
        else appendMp3Chunk(ev.data);
      };
      ws.onerror = () => {
        if (vncState.audioWs !== ws) return;
        stopAudio(true);
        toast("Ошибка аудиопотока (перезапустите XFCE4 после обновления бота)");
      };
      ws.onclose = (ev) => {
        if (vncState.audioWs !== ws) return;
        const clean = ev && ev.code === 1000;
        stopAudio(true);
        if (!clean) toast("Аудиопоток закрыт");
      };
      toast(`Звук включён (${codec.toUpperCase()})`);
    } catch (e) {
      stopAudio(true);
      toast(`Ошибка звука: ${e.message}`);
    }
  }

  function updateFloatingOverlays() {
    const kbdTog = $("vncFloatKbdToggle");
    if (kbdTog) {
      kbdTog.classList.toggle("active-toggle", vncState.floatKbdEnabled);
      kbdTog.setAttribute("aria-pressed", String(vncState.floatKbdEnabled));
    }
    const keysTog = $("vncFloatKeysToggle");
    if (keysTog) {
      keysTog.classList.toggle("active-toggle", vncState.floatKeysEnabled);
      keysTog.setAttribute("aria-pressed", String(vncState.floatKeysEnabled));
    }
    const mouseTog = $("vncFloatMouseToggle");
    if (mouseTog) {
      mouseTog.classList.toggle("active-toggle", vncState.floatMouseEnabled);
      mouseTog.setAttribute("aria-pressed", String(vncState.floatMouseEnabled));
    }
    const fk = $("vncFloatKbd");
    if (fk) {
      const show = vncState.connected && vncState.floatKbdEnabled;
      fk.classList.toggle("hidden", !show);
      fk.classList.toggle("kbd-hidden", vncState.kbdFocused);
    }
    const fkeys = $("vncFloatKeys");
    if (fkeys) {
      const hasPinned = (vncState.customKeys || []).some((k) => k.float);
      const show = vncState.connected && vncState.floatKeysEnabled && hasPinned;
      fkeys.classList.toggle("hidden", !show);
    }
    const fm = $("vncFloatMouse");
    if (fm) {
      const show = vncState.connected && vncState.floatMouseEnabled;
      fm.classList.toggle("hidden", !show);
      if (!show) releaseFloatMouseButtons();
    }
  }

  /* ==================== CUSTOMIZABLE EXTRA KEYS + COPY/PASTE/CUT ==================== */
  const DEFAULT_VNC_KEYS = [
    { id: "ctrl",  label: "Ctrl",  type: "mod",   mod: "ctrl",  float: true },
    { id: "alt",   label: "Alt",   type: "mod",   mod: "alt",   float: false },
    { id: "shift", label: "Shift", type: "mod",   mod: "shift", float: false },
    { id: "win",   label: "Win",   type: "mod",   mod: "win",   float: false },
    { id: "esc",   label: "Esc",   type: "combo", key: "Escape", mods: [], float: true },
    { id: "tab",   label: "Tab",   type: "combo", key: "Tab",    mods: [], float: false },
    { id: "enter", label: "↵",     type: "combo", key: "Enter",  mods: [], float: false },
    { id: "copy",  label: "Copy",  type: "combo", key: "c", mods: ["ctrl"], float: true },
    { id: "paste", label: "Paste", type: "combo", key: "v", mods: ["ctrl"], float: true },
    { id: "cut",   label: "Cut",   type: "combo", key: "x", mods: ["ctrl"], float: true },
    { id: "menu",  label: "Меню",  type: "combo", key: "ContextMenu", mods: [], float: false },
    { id: "cad",   label: "CAD",   type: "cad",   float: false },
  ];

  const VNC_KEY_PRESETS = [
    { label: "Copy",  type: "combo", key: "c", mods: ["ctrl"], float: true },
    { label: "Paste", type: "combo", key: "v", mods: ["ctrl"], float: true },
    { label: "Cut",   type: "combo", key: "x", mods: ["ctrl"], float: true },
    { label: "C+S+C", type: "combo", key: "c", mods: ["ctrl", "shift"], float: true },
    { label: "C+S+V", type: "combo", key: "v", mods: ["ctrl", "shift"], float: true },
    { label: "Undo",  type: "combo", key: "z", mods: ["ctrl"], float: false },
    { label: "All",   type: "combo", key: "a", mods: ["ctrl"], float: false },
    { label: "Alt+Tab", type: "combo", key: "Tab", mods: ["alt"], float: false },
    { label: "Alt+F4",  type: "combo", key: "F4",  mods: ["alt"], float: false },
    { label: "Bksp",  type: "combo", key: "BackSpace", mods: [], float: false },
    { label: "Del",   type: "combo", key: "Delete", mods: [], float: false },
    { label: "F5",    type: "combo", key: "F5", mods: [], float: false },
    { label: "F11",   type: "combo", key: "F11", mods: [], float: false },
    { label: "↑",     type: "combo", key: "Up", mods: [], float: false },
    { label: "↓",     type: "combo", key: "Down", mods: [], float: false },
    { label: "←",     type: "combo", key: "Left", mods: [], float: false },
    { label: "→",     type: "combo", key: "Right", mods: [], float: false },
    { label: "Shift", type: "mod",   mod: "shift", float: false },
  ];

  const MOD_META = {
    ctrl:  { prop: "ctrlHeld",  ks: 0xffe3, code: "ControlLeft" },
    alt:   { prop: "altHeld",   ks: 0xffe9, code: "AltLeft" },
    shift: { prop: "shiftHeld", ks: 0xffe1, code: "ShiftLeft" },
    win:   { prop: "winHeld",   ks: 0xffeb, code: "MetaLeft" },
  };

  const SPECIAL_KEYSYMS = {
    Escape: [0xff1b, "Escape"],
    Tab: [0xff09, "Tab"],
    Enter: [0xff0d, "Enter"],
    BackSpace: [0xff08, "Backspace"],
    Delete: [0xffff, "Delete"],
    Insert: [0xff63, "Insert"],
    Home: [0xff50, "Home"],
    End: [0xff57, "End"],
    PageUp: [0xff55, "PageUp"],
    PageDown: [0xff56, "PageDown"],
    Up: [0xff52, "ArrowUp"],
    Down: [0xff54, "ArrowDown"],
    Left: [0xff51, "ArrowLeft"],
    Right: [0xff53, "ArrowRight"],
    Space: [0x0020, "Space"],
    ContextMenu: [0xff67, "ContextMenu"],
    F1: [0xffbe, "F1"], F2: [0xffbf, "F2"], F3: [0xffc0, "F3"], F4: [0xffc1, "F4"],
    F5: [0xffc2, "F5"], F6: [0xffc3, "F6"], F7: [0xffc4, "F7"], F8: [0xffc5, "F8"],
    F9: [0xffc6, "F9"], F10: [0xffc7, "F10"], F11: [0xffc8, "F11"], F12: [0xffc9, "F12"],
  };

  function loadCustomVncKeys() {
    const saved = readJsonPref("vnc_custom_keys");
    if (Array.isArray(saved) && saved.length) return saved;
    return DEFAULT_VNC_KEYS.map((k) => ({ ...k, mods: k.mods ? [...k.mods] : undefined }));
  }
  function saveCustomVncKeys() {
    writePref("vnc_custom_keys", JSON.stringify(vncState.customKeys));
  }
  function resolveKeysym(keyStr, shiftUsed = false) {
    if (SPECIAL_KEYSYMS[keyStr]) return SPECIAL_KEYSYMS[keyStr];
    const s = String(keyStr || "");
    if (!s) return null;
    const ch = shiftUsed && s.length === 1 && /[a-z]/.test(s) ? s.toUpperCase() : s[0];
    const cp = ch.codePointAt(0);
    if (cp >= 0x20 && cp <= 0x7e) {
      const code = /[a-zA-Z]/.test(ch) ? "Key" + ch.toUpperCase() : (/[0-9]/.test(ch) ? "Digit" + ch : null);
      return [cp, code];
    }
    return [cp > 0xff ? (0x01000000 | cp) : cp, null];
  }
  function syncModHighlights() {
    document.querySelectorAll("[data-vnc-mod]").forEach((btn) => {
      const meta = MOD_META[btn.dataset.vncMod];
      if (meta) btn.classList.toggle("active-toggle", !!vncState[meta.prop]);
    });
  }
  function triggerVncKeyItem(item) {
    const rfb = vncState.rfb;
    if (!rfb || !vncState.connected) { toast("Сначала подключитесь к noVNC"); return; }
    if (item.type === "mod") {
      const meta = MOD_META[item.mod];
      if (!meta) return;
      vncState[meta.prop] = !vncState[meta.prop];
      rfb.sendKey(meta.ks, meta.code, vncState[meta.prop]);
      syncModHighlights();
      return;
    }
    if (item.type === "cad") {
      rfb.sendCtrlAltDel();
      return;
    }
    // combo or single key
    const mods = Array.isArray(item.mods) ? item.mods : [];
    const pressedNow = [];
    for (const m of mods) {
      const meta = MOD_META[m];
      if (meta && !vncState[meta.prop]) {
        rfb.sendKey(meta.ks, meta.code, true);
        pressedNow.push(meta);
      }
    }
    const shiftActive = mods.includes("shift") || vncState.shiftHeld;
    const resolved = resolveKeysym(item.key, shiftActive);
    if (resolved) {
      rfb.sendKey(resolved[0], resolved[1], true);
      rfb.sendKey(resolved[0], resolved[1], false);
    }
    for (let i = pressedNow.length - 1; i >= 0; i--) {
      rfb.sendKey(pressedNow[i].ks, pressedNow[i].code, false);
    }
  }
  function describeVncKey(item) {
    if (item.type === "mod") return `удержание ${item.mod.toUpperCase()}`;
    if (item.type === "cad") return "Ctrl+Alt+Del";
    const mods = (item.mods || []).map((m) => m[0].toUpperCase() + m.slice(1));
    return [...mods, item.key].join("+");
  }
  function renderVncKeysUi() {
    const grid = $("vncKeysGrid");
    if (grid) {
      grid.innerHTML = "";
      vncState.customKeys.forEach((item) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-sm";
        b.textContent = item.label;
        b.title = describeVncKey(item);
        if (item.type === "mod") b.dataset.vncMod = item.mod;
        b.addEventListener("click", (ev) => { ev.stopPropagation(); triggerVncKeyItem(item); });
        grid.appendChild(b);
      });
    }
    const fl = $("vncFloatKeysList");
    if (fl) {
      fl.innerHTML = "";
      vncState.customKeys.filter((k) => k.float).forEach((item) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "vnc-fkey-btn";
        b.textContent = item.label;
        b.title = describeVncKey(item);
        if (item.type === "mod") b.dataset.vncMod = item.mod;
        b.addEventListener("pointerdown", (ev) => { ev.stopPropagation(); });
        b.addEventListener("click", (ev) => { ev.stopPropagation(); triggerVncKeyItem(item); });
        fl.appendChild(b);
      });
    }
    syncModHighlights();
    updateFloatingOverlays();
  }
  function resetKeyForm() {
    vncState.editingKeyIdx = null;
    if ($("vncKeyFormTitle")) $("vncKeyFormTitle").textContent = "Добавить клавишу / комбинацию";
    if ($("vncKeySaveBtn")) $("vncKeySaveBtn").textContent = "+ Добавить";
    if ($("vncKeyCancelEditBtn")) $("vncKeyCancelEditBtn").style.display = "none";
    if ($("vncKeyLabelInp")) $("vncKeyLabelInp").value = "";
    if ($("vncKeyTypeSel")) $("vncKeyTypeSel").value = "combo";
    ["vncModCtrl", "vncModAlt", "vncModShift", "vncModWin"].forEach((id) => { const el = $(id); if (el) el.checked = false; });
    if ($("vncKeyCodeSel")) $("vncKeyCodeSel").value = "c";
    if ($("vncKeyCustomChar")) { $("vncKeyCustomChar").value = ""; $("vncKeyCustomChar").style.display = "none"; }
    if ($("vncKeyFloatChk")) $("vncKeyFloatChk").checked = true;
    syncKeyFormVisibility();
  }
  function syncKeyFormVisibility() {
    const t = $("vncKeyTypeSel")?.value || "combo";
    if ($("vncKeyComboFields")) $("vncKeyComboFields").style.display = t === "combo" ? "block" : "none";
    if ($("vncKeyModField")) $("vncKeyModField").style.display = t === "mod" ? "block" : "none";
    const ks = $("vncKeyCodeSel")?.value;
    if ($("vncKeyCustomChar")) $("vncKeyCustomChar").style.display = (t === "combo" && ks === "custom") ? "block" : "none";
  }
  function renderVncKeysEditList() {
    const list = $("vncKeysEditList");
    if (!list) return;
    list.innerHTML = "";
    vncState.customKeys.forEach((item, idx) => {
      const row = document.createElement("div");
      row.className = "vnc-keys-edit-row";
      row.innerHTML = `
        <button type="button" class="btn btn-sm vnc-ke-pin ${item.float ? "active-toggle" : ""}" title="В плавающую панель">${item.float ? "★" : "☆"}</button>
        <div class="vnc-ke-info">
          <div class="vnc-ke-label"></div>
          <div class="vnc-ke-desc"></div>
        </div>
        <button type="button" class="btn btn-sm vnc-ke-up" ${idx === 0 ? "disabled" : ""}>↑</button>
        <button type="button" class="btn btn-sm vnc-ke-dn" ${idx === vncState.customKeys.length - 1 ? "disabled" : ""}>↓</button>
        <button type="button" class="btn btn-sm vnc-ke-ed">✎</button>
        <button type="button" class="btn btn-sm btn-danger vnc-ke-del">✕</button>
      `;
      row.querySelector(".vnc-ke-label").textContent = item.label;
      row.querySelector(".vnc-ke-desc").textContent = describeVncKey(item);
      row.querySelector(".vnc-ke-pin").onclick = () => {
        item.float = !item.float; saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList();
      };
      row.querySelector(".vnc-ke-up").onclick = () => {
        if (idx <= 0) return;
        const tmp = vncState.customKeys[idx - 1]; vncState.customKeys[idx - 1] = item; vncState.customKeys[idx] = tmp;
        saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList();
      };
      row.querySelector(".vnc-ke-dn").onclick = () => {
        if (idx >= vncState.customKeys.length - 1) return;
        const tmp = vncState.customKeys[idx + 1]; vncState.customKeys[idx + 1] = item; vncState.customKeys[idx] = tmp;
        saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList();
      };
      row.querySelector(".vnc-ke-ed").onclick = () => {
        vncState.editingKeyIdx = idx;
        $("vncKeyFormTitle").textContent = `Редактировать «${item.label}»`;
        $("vncKeySaveBtn").textContent = "Сохранить";
        $("vncKeyCancelEditBtn").style.display = "inline-flex";
        $("vncKeyLabelInp").value = item.label;
        $("vncKeyTypeSel").value = item.type;
        $("vncKeyFloatChk").checked = !!item.float;
        if (item.type === "mod") $("vncModTypeSel").value = item.mod;
        if (item.type === "combo") {
          const mods = item.mods || [];
          $("vncModCtrl").checked = mods.includes("ctrl");
          $("vncModAlt").checked = mods.includes("alt");
          $("vncModShift").checked = mods.includes("shift");
          $("vncModWin").checked = mods.includes("win");
          const sel = $("vncKeyCodeSel");
          if (Array.from(sel.options).some((o) => o.value === item.key)) {
            sel.value = item.key; $("vncKeyCustomChar").value = "";
          } else {
            sel.value = "custom"; $("vncKeyCustomChar").value = item.key || "";
          }
        }
        syncKeyFormVisibility();
      };
      row.querySelector(".vnc-ke-del").onclick = () => {
        vncState.customKeys.splice(idx, 1);
        saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList();
      };
      list.appendChild(row);
    });
  }
  function openVncKeysModal() {
    renderVncKeysEditList();
    resetKeyForm();
    const presetsEl = $("vncKeyPresets");
    if (presetsEl && !presetsEl.dataset.ready) {
      presetsEl.dataset.ready = "1";
      VNC_KEY_PRESETS.forEach((p) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "btn btn-sm";
        b.textContent = p.label;
        b.onclick = () => {
          vncState.customKeys.push({ id: "k_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...p, mods: p.mods ? [...p.mods] : undefined });
          saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList();
          toast(`Добавлено: ${p.label}`);
        };
        presetsEl.appendChild(b);
      });
    }
    $("vncKeysModal")?.classList.add("open");
  }
  function closeVncKeysModal() { $("vncKeysModal")?.classList.remove("open"); }

  function getRfbCursorPos(rfb) {
    const mp = rfb._mousePos;
    if (mp && typeof mp.x === "number" && typeof mp.y === "number") return mp;
    const c = rfb._canvas;
    if (c && c.width && c.height) return { x: Math.round(c.width / 2), y: Math.round(c.height / 2) };
    return { x: 0, y: 0 };
  }

  function sendFloatMouseButton(bmask, down) {
    const rfb = vncState.rfb;
    if (!rfb || rfb._rfbConnectionState !== "connected" || rfb._viewOnly) return;
    const pos = getRfbCursorPos(rfb);
    if (down) rfb._mouseButtonMask |= bmask;
    else rfb._mouseButtonMask &= ~bmask;
    if (typeof rfb._sendMouse === "function") rfb._sendMouse(pos.x, pos.y, rfb._mouseButtonMask);
  }

  function sendFloatWheel(dir) {
    const rfb = vncState.rfb;
    if (!rfb || rfb._rfbConnectionState !== "connected" || rfb._viewOnly) return;
    const pos = getRfbCursorPos(rfb);
    const bmask = dir < 0 ? 0x08 : 0x10;
    const base = rfb._mouseButtonMask & ~(0x08 | 0x10);
    if (typeof rfb._sendMouse === "function") {
      rfb._sendMouse(pos.x, pos.y, base | bmask);
      rfb._sendMouse(pos.x, pos.y, base);
    }
  }

  function releaseFloatMouseButtons() {
    if (vncState.mouseLeftHeld) {
      vncState.mouseLeftHeld = false;
      sendFloatMouseButton(0x01, false);
      $("vncMouseLeft")?.classList.remove("pressed");
    }
    if (vncState.mouseRightHeld) {
      vncState.mouseRightHeld = false;
      sendFloatMouseButton(0x04, false);
      $("vncMouseRight")?.classList.remove("pressed");
    }
  }

  async function refreshStatus() {
    if (!api()) return;
    try {
      const data = await api().apiFetch(`/api/vnc/status?_ts=${Date.now()}`);
      vncState.installed = !!data.installed;
      vncState.running = !!data.running;
      vncState.audioAvailable = !!data.audioAvailable;
      vncState.audioRunning = !!data.audioRunning;
      if (data.geometry) { vncState.geometry = data.geometry; syncGeomSelects(data.geometry); }
      if (!vncState.connected && !vncState.connecting) {
        vncState.statusText = vncState.running
          ? `XFCE4 запущен (${vncState.geometry}). Нажмите «Подключиться».`
          : vncState.installed
            ? "XFCE4 остановлен. Выберите разрешение и нажмите «Запустить и подключиться»."
            : "Xtigervnc / xfce4 не найдены на сервере.";
      }
      renderStatus();
    } catch (e) {
      vncState.statusText = `Ошибка статуса VNC: ${e.message}`;
      renderStatus();
    }
  }

  async function resizeVncRemote(geom, silent = false) {
    if (!api() || !geom) return false;
    try {
      const data = await api().apiFetch("/api/vnc/resize", {
        method: "POST",
        body: JSON.stringify({ geometry: geom }),
      });
      if (data?.geometry) {
        vncState.geometry = data.geometry;
        syncGeomSelects(data.geometry);
      } else {
        vncState.geometry = geom;
      }
      if (vncState.scaleMode === "cover") setTimeout(updateCoverCanvasSize, 150);
      if (!silent) toast(`Разрешение экрана: ${vncState.geometry}`);
      renderStatus();
      return true;
    } catch (e) {
      if (!silent) toast(`Не удалось сменить разрешение: ${e.message}`);
      return false;
    }
  }

  async function startVnc() {
    const geom = $("vncGeomSelect")?.value || $("vncEmptyGeom")?.value || vncState.geometry || "1280x720";
    vncState.statusText = `Запуск XFCE4 (${geom})…`;
    renderStatus();
    try {
      const data = await api().apiFetch("/api/vnc/start", { method: "POST", body: JSON.stringify({ geometry: geom }) });
      vncState.running = !!data.running;
      vncState.geometry = data.geometry || geom;
      syncGeomSelects(vncState.geometry);
      toast(`XFCE4 запущен (${vncState.geometry})`);
      renderStatus();
      return vncState.running;
    } catch (e) {
      vncState.statusText = `Не удалось запустить VNC: ${e.message}`;
      toast(`Ошибка: ${e.message}`);
      renderStatus();
      return false;
    }
  }

  async function stopVnc() {
    disconnect();
    try {
      await api().apiFetch("/api/vnc/stop", { method: "POST" });
      vncState.running = false;
      vncState.statusText = "XFCE4 остановлен (RAM освобождена).";
      toast("VNC остановлен");
      renderStatus();
    } catch (e) { toast(`Ошибка: ${e.message}`); }
  }

  function releaseModifiers() {
    releaseFloatMouseButtons();
    if (vncState.rfb) {
      if (vncState.ctrlHeld) vncState.rfb.sendKey(0xffe3, "ControlLeft", false);
      if (vncState.altHeld) vncState.rfb.sendKey(0xffe9, "AltLeft", false);
      if (vncState.shiftHeld) vncState.rfb.sendKey(0xffe1, "ShiftLeft", false);
      if (vncState.winHeld) vncState.rfb.sendKey(0xffeb, "MetaLeft", false);
    }
    vncState.ctrlHeld = vncState.altHeld = vncState.shiftHeld = vncState.winHeld = false;
    syncModHighlights();
  }

  let resetKbdBufferFn = null;
  let cancelTouchGesturesFn = null;

  function syncInputModeUi() {
    const isTouch = vncState.inputMode === "touch";
    const btn = $("vncTouchBtn");
    const lbl = $("vncTouchLabel");
    if (btn) {
      btn.classList.toggle("active-toggle", isTouch);
      btn.setAttribute("aria-pressed", String(isTouch));
    }
    if (lbl) lbl.textContent = isTouch ? "Режим: тач-скролл" : "Режим: мышь";
  }

  function setInputMode(mode, announce = false) {
    const next = mode === "touch" ? "touch" : "mouse";
    vncState.inputMode = next;
    writePref("vnc_input_mode", next);
    if (next === "touch" && vncState.dragMode) {
      vncState.dragMode = false;
      if (vncState.rfb) vncState.rfb.dragViewport = false;
      $("vncDragBtn")?.classList.remove("active-toggle");
    }
    if (next !== "touch" && cancelTouchGesturesFn) cancelTouchGesturesFn();
    syncInputModeUi();
    if (announce) {
      toast(next === "touch"
        ? "Тач-режим: скролл 1 пальцем, удержание — ПКМ"
        : "Режим мыши: клик и выделение");
    }
  }

  function disconnect() {
    stopAudio(true);
    if (cancelTouchGesturesFn) cancelTouchGesturesFn();
    releaseModifiers();
    setDrawerOpen(false);
    if (resetKbdBufferFn) resetKbdBufferFn();
    if (vncState.rfb) {
      try { vncState.rfb.disconnect(); } catch {}
      vncState.rfb = null;
    }
    vncState.connected = false;
    vncState.connecting = false;
    if (vncState.fullscreen) notifyFullscreen(false);
    if (vncState.orientation !== "auto") setOrientation("unlock");
    renderStatus();
  }

  async function connect() {
    if (vncState.connecting || vncState.connected || !api()) return;
    setDrawerOpen(false);
    if (!vncState.running) {
      const ok = await startVnc();
      if (!ok) return;
    }
    vncState.connecting = true;
    vncState.statusText = "Получение одноразового тикета…";
    renderStatus();
    try {
      const tk = await api().apiFetch("/api/vnc/ticket", { method: "POST" });
      if (!tk?.ticket) throw new Error("Не получен тикет VNC");
      const wsUrl = api().wsUrl(`/api/ws/vnc?ticket=${encodeURIComponent(tk.ticket)}`);
      const screenEl = $("vncScreen");
      screenEl.innerHTML = "";
      vncState.statusText = "Подключение к рабочему столу…";
      renderStatus();

      const rfb = new RFB(screenEl, wsUrl, { wsProtocols: ["binary"] });
      rfb.qualityLevel = Number($("vncQualityRange")?.value ?? 6);
      rfb.compressionLevel = Number($("vncCompRange")?.value ?? 2);
      rfb.viewOnly = Boolean($("vncViewOnlyChk")?.checked);
      rfb.dragViewport = vncState.dragMode;
      applyScaleMode(vncState.scaleMode);

      rfb.addEventListener("connect", () => {
        vncState.connected = true;
        vncState.connecting = false;
        vncState.statusText = "Подключено";
        applyScaleMode(vncState.scaleMode);
        notifyFullscreen(true);
        renderStatus();
        toast("Подключено к XFCE4 (панель слева ›)");
      });
      rfb.addEventListener("disconnect", (ev) => {
        const clean = ev?.detail?.clean;
        if (cancelTouchGesturesFn) cancelTouchGesturesFn();
        vncState.rfb = null;
        vncState.connected = false;
        vncState.connecting = false;
        releaseModifiers();
        if (vncState.fullscreen) notifyFullscreen(false);
        if (vncState.orientation !== "auto") setOrientation("unlock");
        vncState.statusText = clean ? "Сессия noVNC закрыта." : "Соединение разорвано. Нажмите «Подключиться».";
        renderStatus();
      });
      rfb.addEventListener("clipboard", (ev) => {
        const ta = $("vncClipText");
        if (ta && ev?.detail?.text !== undefined) ta.value = ev.detail.text;
      });
      vncState.rfb = rfb;
    } catch (e) {
      vncState.connecting = false;
      vncState.statusText = `Ошибка подключения: ${e.message}`;
      toast(`Ошибка: ${e.message}`);
      renderStatus();
    }
  }

  function sendTextToRfb(text) {
    if (!vncState.rfb || !text) return;
    const norm = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    for (const ch of norm) {
      if (ch === "\n") {
        vncState.rfb.sendKey(0xff0d, "Enter");
      } else if (ch === "\t") {
        vncState.rfb.sendKey(0xff09, "Tab");
      } else {
        const cp = ch.codePointAt(0);
        if (cp >= 0x20 && cp <= 0x10ffff) {
          const ks = keysyms.lookup(cp);
          if (ks) vncState.rfb.sendKey(ks);
        }
      }
    }
  }

  function applyTextDiff(prevText, nextText) {
    if (!vncState.rfb || prevText === nextText) return;
    const prevArr = Array.from(prevText);
    const nextArr = Array.from(nextText);
    let p = 0;
    const minLen = Math.min(prevArr.length, nextArr.length);
    while (p < minLen && prevArr[p] === nextArr[p]) p++;
    const delCount = prevArr.length - p;
    for (let i = 0; i < delCount; i++) {
      vncState.rfb.sendKey(0xff08, "Backspace");
    }
    if (p < nextArr.length) sendTextToRfb(nextArr.slice(p).join(""));
  }

  function bindSoftKeyboardInput() {
    const inp = $("vncKbdInput");
    if (!inp) return;

    let isComposing = false;
    let compText = "";
    let prevFallback = "";
    let skipNextInsertFromComp = false;
    let skipNextDelete = false;
    let skipNextLineBreak = false;
    let skipTimers = { comp: 0, del: 0, enter: 0 };

    const pulseFlag = (key, setter) => {
      setter(true);
      if (skipTimers[key]) clearTimeout(skipTimers[key]);
      skipTimers[key] = setTimeout(() => { setter(false); skipTimers[key] = 0; }, 0);
    };

    const clearInputEl = () => {
      inp.value = "";
      prevFallback = "";
      try { inp.setSelectionRange(0, 0); } catch {}
    };

    const resetBuffer = () => {
      isComposing = false;
      compText = "";
      prevFallback = "";
      skipNextInsertFromComp = false;
      skipNextDelete = false;
      skipNextLineBreak = false;
      clearInputEl();
    };
    resetKbdBufferFn = resetBuffer;

    const stopProp = (ev) => { ev.stopPropagation(); };

    // Keep RFB's own Keyboard handler on <canvas> from double-processing anything
    inp.addEventListener("keyup", stopProp);
    inp.addEventListener("keypress", stopProp);
    inp.addEventListener("beforeinput", stopProp);
    inp.addEventListener("focus", () => {
      vncState.kbdFocused = true;
      vncState.kbdActuallyOpened = false;
      resetBuffer();
      updateFloatingOverlays();
    });
    inp.addEventListener("blur", () => {
      vncState.kbdFocused = false;
      vncState.kbdActuallyOpened = false;
      resetBuffer();
      updateFloatingOverlays();
    });

    inp.addEventListener("keydown", (ev) => {
      ev.stopPropagation();
      if (!vncState.rfb) return;
      // KeyCode 229 means Android/mobile IME is handling this press via composition/input
      if (ev.isComposing || ev.keyCode === 229) return;

      if (ev.key === "Backspace" || ev.keyCode === 8) {
        if (!isComposing) {
          vncState.rfb.sendKey(0xff08, "Backspace");
          resetBuffer();
          pulseFlag("del", (v) => { skipNextDelete = v; });
          ev.preventDefault();
        }
      } else if (ev.key === "Enter" || ev.keyCode === 13) {
        vncState.rfb.sendKey(0xff0d, "Enter");
        if (!isComposing) clearInputEl();
        pulseFlag("enter", (v) => { skipNextLineBreak = v; });
        ev.preventDefault();
      } else if (ev.key === "Tab" || ev.keyCode === 9) {
        vncState.rfb.sendKey(0xff09, "Tab");
        if (!isComposing) clearInputEl();
        ev.preventDefault();
      } else if (ev.key === "Escape" || ev.keyCode === 27) {
        vncState.rfb.sendKey(0xff1b, "Escape");
        ev.preventDefault();
      }
    });

    inp.addEventListener("compositionstart", (ev) => {
      ev.stopPropagation();
      isComposing = true;
      compText = "";
      prevFallback = "";
      skipNextInsertFromComp = false;
    });

    inp.addEventListener("compositionupdate", (ev) => {
      ev.stopPropagation();
      if (!vncState.rfb) return;
      isComposing = true;
      if (typeof ev.data === "string") {
        applyTextDiff(compText, ev.data);
        compText = ev.data;
      }
    });

    inp.addEventListener("compositionend", (ev) => {
      ev.stopPropagation();
      const committed = typeof ev.data === "string" ? ev.data : "";
      if (vncState.rfb && committed.length > 0) {
        applyTextDiff(compText, committed);
      }
      isComposing = false;
      compText = "";
      clearInputEl();
      pulseFlag("comp", (v) => { skipNextInsertFromComp = v; });
    });

    inp.addEventListener("input", (ev) => {
      ev.stopPropagation();
      if (!vncState.rfb) { resetBuffer(); return; }

      const inputType = ev.inputType || "";
      const data = typeof ev.data === "string" ? ev.data : null;

      // Ignore duplicate trailing input fired right after compositionend
      if (inputType === "insertFromComposition" && skipNextInsertFromComp) {
        skipNextInsertFromComp = false;
        clearInputEl();
        return;
      }

      if (inputType === "deleteContentBackward") {
        if (skipNextDelete) {
          skipNextDelete = false;
          if (!isComposing) clearInputEl();
          return;
        }
        if (isComposing || ev.isComposing) {
          const val = inp.value;
          applyTextDiff(compText, val);
          compText = val;
        } else {
          vncState.rfb.sendKey(0xff08, "Backspace");
          clearInputEl();
        }
        return;
      }

      if (inputType === "insertLineBreak" || inputType === "insertParagraph") {
        if (skipNextLineBreak) {
          skipNextLineBreak = false;
          if (!isComposing) clearInputEl();
          return;
        }
        vncState.rfb.sendKey(0xff0d, "Enter");
        if (!isComposing) clearInputEl();
        return;
      }

      if (isComposing || ev.isComposing || inputType === "insertCompositionText") {
        isComposing = true;
        const nextComp = data !== null ? data : inp.value;
        applyTextDiff(compText, nextComp);
        compText = nextComp;
        return;
      }

      if ((inputType === "insertText" || inputType === "insertFromPaste") && data !== null) {
        if (data) sendTextToRfb(data);
        clearInputEl();
        return;
      }

      // Fallback for keyboards that omit inputType/data: common-prefix diff + clear
      const val = inp.value;
      if (val !== prevFallback) {
        applyTextDiff(prevFallback, val);
        prevFallback = val;
      }
      if (!isComposing) clearInputEl();
    });
  }

  function openSoftKeyboard() {
    const inp = $("vncKbdInput");
    if (!inp) return;
    try { vncState.rfb?.blur?.(); } catch {}
    if (resetKbdBufferFn) resetKbdBufferFn();
    vncState.kbdFocused = true;
    updateFloatingOverlays();
    inp.focus();
    inp.click();
  }

  function clampElementToStage(el, leftPx, topPx) {
    const stage = $("vncStage");
    if (!stage || !el) return null;
    const sr = stage.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const w = er.width || el.offsetWidth || 48;
    const h = er.height || el.offsetHeight || 48;
    const maxL = Math.max(4, sr.width - w - 4);
    const maxT = Math.max(4, sr.height - h - 4);
    const cl = Math.min(Math.max(4, leftPx), maxL);
    const ct = Math.min(Math.max(4, topPx), maxT);
    return { left: cl, top: ct, stageW: sr.width, stageH: sr.height };
  }

  function makeStageDraggable(el, grips, storageKey, onTap) {
    const gripList = (Array.isArray(grips) ? grips : [grips]).filter(Boolean);
    if (!el || gripList.length === 0) return () => {};
    let pointerId = null;
    let activeGrip = null;
    let startX = 0, startY = 0;
    let origLeft = 0, origTop = 0;
    let moved = false;

    const applySaved = () => {
      const saved = readJsonPref(storageKey);
      const stage = $("vncStage");
      if (!saved || !stage) return;
      const sr = stage.getBoundingClientRect();
      if (!sr.width || !sr.height) return;
      const pos = clampElementToStage(el, saved.lx * sr.width, saved.ty * sr.height);
      if (!pos) return;
      el.style.left = `${pos.left}px`;
      el.style.top = `${pos.top}px`;
      el.style.right = "auto";
      el.style.bottom = "auto";
    };

    const endDrag = (ev) => {
      if (pointerId !== ev.pointerId) return;
      ev.stopPropagation();
      try { activeGrip?.releasePointerCapture(ev.pointerId); } catch {}
      pointerId = null;
      activeGrip = null;
      if (moved) {
        const stage = $("vncStage");
        if (stage) {
          const sr = stage.getBoundingClientRect();
          const er = el.getBoundingClientRect();
          if (sr.width && sr.height) {
            writePref(storageKey, JSON.stringify({
              lx: Math.max(0, Math.min(1, (er.left - sr.left) / sr.width)),
              ty: Math.max(0, Math.min(1, (er.top - sr.top) / sr.height)),
            }));
          }
        }
      } else if (onTap) {
        onTap(ev);
      }
    };

    gripList.forEach((grip) => {
      grip.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        if (ev.button && ev.button !== 0) return;
        const stage = $("vncStage");
        if (!stage) return;
        const sr = stage.getBoundingClientRect();
        const er = el.getBoundingClientRect();
        pointerId = ev.pointerId;
        activeGrip = grip;
        startX = ev.clientX;
        startY = ev.clientY;
        origLeft = er.left - sr.left;
        origTop = er.top - sr.top;
        moved = false;
        try { grip.setPointerCapture(ev.pointerId); } catch {}
      });

      grip.addEventListener("pointermove", (ev) => {
        if (pointerId !== ev.pointerId) return;
        ev.stopPropagation();
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        ev.preventDefault();
        const pos = clampElementToStage(el, origLeft + dx, origTop + dy);
        if (!pos) return;
        el.style.left = `${pos.left}px`;
        el.style.top = `${pos.top}px`;
        el.style.right = "auto";
        el.style.bottom = "auto";
      });

      grip.addEventListener("pointerup", endDrag);
      grip.addEventListener("pointercancel", endDrag);
    });
    return applySaved;
  }

  function bindHandleVerticalDrag() {
    const handle = $("vncHandle");
    if (!handle) return () => {};

    const applyTopPct = (pct) => {
      const clamped = Math.max(8, Math.min(92, pct));
      handle.style.top = `${clamped}%`;
      return clamped;
    };

    const saved = Number(localStorage.getItem("vnc_handle_top_pct"));
    if (Number.isFinite(saved) && saved > 0) applyTopPct(saved);

    let pointerId = null;
    let startY = 0;
    let startTopPx = 0;
    let moved = false;

    handle.addEventListener("pointerdown", (ev) => {
      ev.stopPropagation();
      if (ev.button && ev.button !== 0) return;
      const stage = $("vncStage");
      if (!stage) return;
      const sr = stage.getBoundingClientRect();
      const hr = handle.getBoundingClientRect();
      pointerId = ev.pointerId;
      startY = ev.clientY;
      startTopPx = (hr.top - sr.top) + hr.height / 2;
      moved = false;
      try { handle.setPointerCapture(ev.pointerId); } catch {}
    });

    handle.addEventListener("pointermove", (ev) => {
      if (pointerId !== ev.pointerId) return;
      ev.stopPropagation();
      const dy = ev.clientY - startY;
      if (!moved && Math.abs(dy) < 6) return;
      moved = true;
      ev.preventDefault();
      handle.classList.add("dragging");
      const stage = $("vncStage");
      if (!stage) return;
      const sr = stage.getBoundingClientRect();
      const halfH = (handle.offsetHeight || 58) / 2;
      const clampedPx = Math.max(halfH + 6, Math.min(sr.height - halfH - 6, startTopPx + dy));
      const pct = (clampedPx / Math.max(1, sr.height)) * 100;
      handle.style.top = `${pct.toFixed(2)}%`;
    });

    const end = (ev) => {
      if (pointerId !== ev.pointerId) return;
      ev.stopPropagation();
      try { handle.releasePointerCapture(ev.pointerId); } catch {}
      pointerId = null;
      handle.classList.remove("dragging");
      if (moved) {
        const pct = parseFloat(handle.style.top);
        if (Number.isFinite(pct)) writePref("vnc_handle_top_pct", pct.toFixed(2));
      } else {
        setDrawerOpen(!vncState.drawerOpen);
      }
    };

    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    // Support keyboard activation (Enter/Space) without double-toggling after pointer events
    handle.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (ev.detail === 0) setDrawerOpen(!vncState.drawerOpen);
    });

    return () => {
      const val = parseFloat(handle.style.top);
      if (Number.isFinite(val)) applyTopPct(val);
    };
  }

  function bindFloatingControls() {
    const reapplyHandle = bindHandleVerticalDrag();

    // Prevent clicks/touches on floating overlays from leaking to the VNC canvas
    ["vncFloatKbd", "vncFloatKeys", "vncFloatMouse"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      ["mousedown", "touchstart", "pointerdown", "wheel"].forEach((evt) => {
        el.addEventListener(evt, (e) => e.stopPropagation(), { passive: false });
      });
    });

    // Bottom-right drawer toggle buttons
    $("vncFloatKbdToggle")?.addEventListener("click", () => {
      vncState.floatKbdEnabled = !vncState.floatKbdEnabled;
      writePref("vnc_float_kbd", vncState.floatKbdEnabled ? "1" : "0");
      updateFloatingOverlays();
    });
    $("vncFloatKeysToggle")?.addEventListener("click", () => {
      vncState.floatKeysEnabled = !vncState.floatKeysEnabled;
      writePref("vnc_float_keys", vncState.floatKeysEnabled ? "1" : "0");
      if (vncState.floatKeysEnabled && !vncState.customKeys.some((k) => k.float)) {
        toast("Отметьте ★ клавиши в «Доп. клавиши → Настроить»");
      }
      updateFloatingOverlays();
    });
    $("vncFloatMouseToggle")?.addEventListener("click", () => {
      vncState.floatMouseEnabled = !vncState.floatMouseEnabled;
      writePref("vnc_float_mouse", vncState.floatMouseEnabled ? "1" : "0");
      updateFloatingOverlays();
    });

    // Floating keyboard button (draggable + tap opens soft keyboard and hides button)
    const fk = $("vncFloatKbd");
    const reapplyKbd = makeStageDraggable(fk, fk, "vnc_float_kbd_pos", () => openSoftKeyboard());
    fk?.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (ev.detail === 0) openSoftKeyboard();
    });

    // Floating extra keys bar (draggable ONLY via left/right edge grip strips)
    const fkeys = $("vncFloatKeys");
    const reapplyKeys = makeStageDraggable(fkeys, [$("vncFloatKeysGripL"), $("vncFloatKeysGripR")], "vnc_float_keys_pos", null);

    // Floating mouse combo (draggable ONLY via left/right edge grip strips)
    const fm = $("vncFloatMouse");
    const reapplyMouse = makeStageDraggable(fm, [$("vncFloatMouseGripL"), $("vncFloatMouseGripR")], "vnc_float_mouse_pos", null);

    const bindMouseBtn = (id, bmask, heldProp) => {
      const btn = $(id);
      if (!btn) return;
      let pid = null;
      const down = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        if (pid !== null) return;
        pid = ev.pointerId;
        try { btn.setPointerCapture(ev.pointerId); } catch {}
        vncState[heldProp] = true;
        btn.classList.add("pressed");
        sendFloatMouseButton(bmask, true);
      };
      const up = (ev) => {
        if (pid !== null && ev.pointerId !== undefined && pid !== ev.pointerId) return;
        ev.stopPropagation();
        if (pid !== null) {
          try { btn.releasePointerCapture(pid); } catch {}
          pid = null;
        }
        if (vncState[heldProp]) {
          vncState[heldProp] = false;
          btn.classList.remove("pressed");
          sendFloatMouseButton(bmask, false);
        }
      };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
    };
    bindMouseBtn("vncMouseLeft", 0x01, "mouseLeftHeld");
    bindMouseBtn("vncMouseRight", 0x04, "mouseRightHeld");

    // Scroll wheel emulator between LMB and RMB
    const wheelEl = $("vncMouseWheel");
    const wheelTrack = $("vncWheelTrack");
    if (wheelEl) {
      let pid = null;
      let lastY = 0;
      let accumY = 0;
      let trackOffset = 0;
      let scrolled = false;
      const STEP_PX = 14;

      wheelEl.addEventListener("pointerdown", (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        pid = ev.pointerId;
        lastY = ev.clientY;
        accumY = 0;
        scrolled = false;
        wheelEl.classList.add("scrolling");
        try { wheelEl.setPointerCapture(ev.pointerId); } catch {}
      });

      wheelEl.addEventListener("pointermove", (ev) => {
        if (pid !== ev.pointerId) return;
        ev.stopPropagation();
        ev.preventDefault();
        const dy = ev.clientY - lastY;
        lastY = ev.clientY;
        accumY += dy;
        trackOffset = (trackOffset + dy) % 6;
        if (wheelTrack) wheelTrack.style.backgroundPosition = `0 ${trackOffset}px`;
        while (Math.abs(accumY) >= STEP_PX) {
          scrolled = true;
          if (accumY < 0) {
            sendFloatWheel(-1); // swipe up -> wheel up
            accumY += STEP_PX;
          } else {
            sendFloatWheel(1); // swipe down -> wheel down
            accumY -= STEP_PX;
          }
        }
      });

      const endWheel = (ev) => {
        if (pid !== ev.pointerId) return;
        ev.stopPropagation();
        try { wheelEl.releasePointerCapture(ev.pointerId); } catch {}
        pid = null;
        wheelEl.classList.remove("scrolling");
        if (!scrolled) {
          // Single tap on upper half scrolls up, lower half scrolls down
          const rect = wheelEl.getBoundingClientRect();
          const dir = ev.clientY < rect.top + rect.height / 2 ? -1 : 1;
          sendFloatWheel(dir);
        }
      };

      wheelEl.addEventListener("pointerup", endWheel);
      wheelEl.addEventListener("pointercancel", endWheel);
      wheelEl.addEventListener("wheel", (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
        if (ev.deltaY !== 0) sendFloatWheel(ev.deltaY < 0 ? -1 : 1);
      }, { passive: false });
    }

    // Detect Android soft keyboard collapse (Back button / hide-keyboard button) via visualViewport
    let baseViewportH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const onViewportResize = () => {
      const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      if (!vncState.kbdFocused || h > baseViewportH) {
        baseViewportH = h;
        return;
      }
      if (baseViewportH - h > 120) {
        vncState.kbdActuallyOpened = true;
      } else if (vncState.kbdActuallyOpened && baseViewportH - h < 80) {
        vncState.kbdActuallyOpened = false;
        vncState.kbdFocused = false;
        const inp = $("vncKbdInput");
        if (inp && document.activeElement === inp) {
          try { inp.blur(); } catch {}
        }
        updateFloatingOverlays();
      }
    };
    window.visualViewport?.addEventListener("resize", onViewportResize);
    window.addEventListener("orientationchange", () => {
      setTimeout(() => {
        baseViewportH = window.visualViewport ? window.visualViewport.height : window.innerHeight;
        reapplyHandle();
        reapplyKbd();
        reapplyKeys();
        reapplyMouse();
      }, 200);
    });
    window.addEventListener("resize", () => {
      reapplyHandle();
      reapplyKbd();
      reapplyKeys();
      reapplyMouse();
      updateCoverCanvasSize();
    });

    // Apply saved positions once visible
    setTimeout(() => { reapplyHandle(); reapplyKbd(); reapplyKeys(); reapplyMouse(); }, 60);
  }

  function bindTouchScrollMode() {
    const screenEl = $("vncScreen");
    if (!screenEl) return;

    const MOVE_SLOP = 9;
    const LONG_PRESS_MS = 520;
    const DOUBLE_TAP_MS = 320;
    const DOUBLE_TAP_SLOP = 28;
    const WHEEL_STEP_PX = 24;
    const PINCH_STEP_PX = 32;
    const MAX_STEPS_PER_TICK = 4;
    const VELOCITY_WINDOW_MS = 100;
    const MAX_VELOCITY = 3.5; // px/ms
    const MIN_FLING_VELOCITY = 0.18; // px/ms
    const STOP_VELOCITY = 0.04; // px/ms
    const DECAY_MS = 260;

    let phase = "idle"; // idle | pending | scroll | longpress | pinch | consumed
    let activeId = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let anchorPos = null;
    let accumX = 0;
    let accumY = 0;
    let axisLock = "none"; // none | x | y | both
    let samples = [];
    let longPressTimer = 0;
    let inertiaRaf = 0;
    let inertiaVx = 0;
    let inertiaVy = 0;
    let inertiaLastTs = 0;
    let inertiaAccumX = 0;
    let inertiaAccumY = 0;
    let inertiaPos = null;
    let inertiaAxis = "both";
    let pinchLastDist = 0;
    let pinchCtrlActive = false;
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;

    const isTouchActive = () =>
      vncState.inputMode === "touch" &&
      !vncState.dragMode &&
      vncState.connected &&
      vncState.rfb &&
      vncState.rfb._rfbConnectionState === "connected" &&
      !vncState.rfb._viewOnly;

    const clientToRfb = (rfb, cx, cy) => {
      const canvas = rfb?._canvas;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      return { x: cx - rect.left, y: cy - rect.top };
    };

    const showRipple = (cx, cy) => {
      const r = document.createElement("div");
      r.className = "vnc-touch-ripple";
      r.style.left = `${cx}px`;
      r.style.top = `${cy}px`;
      document.body.appendChild(r);
      setTimeout(() => { r.remove(); }, 380);
    };

    const sendWheel = (rfb, pos, bmask) => {
      if (!rfb || rfb._rfbConnectionState !== "connected" || rfb._viewOnly || !pos) return;
      const base = rfb._mouseButtonMask & ~(0x08 | 0x10 | 0x20 | 0x40);
      if (typeof rfb._sendMouse === "function") {
        rfb._sendMouse(pos.x, pos.y, base | bmask);
        rfb._sendMouse(pos.x, pos.y, base);
      }
    };

    const sendClick = (rfb, cx, cy, bmask) => {
      const pos = clientToRfb(rfb, cx, cy);
      if (!pos || rfb._rfbConnectionState !== "connected" || rfb._viewOnly) return;
      rfb._mousePos = { x: pos.x, y: pos.y };
      try { rfb._cursor?.move?.(cx, cy); } catch {}
      const base = rfb._mouseButtonMask & ~bmask;
      if (typeof rfb._sendMouse === "function") {
        rfb._sendMouse(pos.x, pos.y, base | bmask);
        rfb._sendMouse(pos.x, pos.y, base);
      }
      rfb._mouseButtonMask = base;
    };

    const clearLongPress = () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = 0;
      }
    };

    const releasePinchCtrl = () => {
      if (pinchCtrlActive) {
        pinchCtrlActive = false;
        if (vncState.rfb && !vncState.ctrlHeld) {
          try { vncState.rfb.sendKey(0xffe3, "ControlLeft", false); } catch {}
        }
      }
    };

    const stopInertia = () => {
      const wasActive = !!inertiaRaf;
      if (inertiaRaf) {
        cancelAnimationFrame(inertiaRaf);
        inertiaRaf = 0;
      }
      inertiaVx = 0;
      inertiaVy = 0;
      inertiaAccumX = 0;
      inertiaAccumY = 0;
      return wasActive;
    };

    const drainWheel = (rfb, pos, isInertia) => {
      let ax = isInertia ? inertiaAccumX : accumX;
      let ay = isInertia ? inertiaAccumY : accumY;
      let steps = 0;
      // Natural scrolling: drag up (dy < 0) -> wheel down (0x10); drag down (dy > 0) -> wheel up (0x08)
      while (Math.abs(ay) >= WHEEL_STEP_PX && steps < MAX_STEPS_PER_TICK) {
        if (ay < 0) {
          sendWheel(rfb, pos, 0x10);
          ay += WHEEL_STEP_PX;
        } else {
          sendWheel(rfb, pos, 0x08);
          ay -= WHEEL_STEP_PX;
        }
        steps++;
      }
      // Drag left (dx < 0) -> wheel right (0x40); drag right (dx > 0) -> wheel left (0x20)
      while (Math.abs(ax) >= WHEEL_STEP_PX && steps < MAX_STEPS_PER_TICK) {
        if (ax < 0) {
          sendWheel(rfb, pos, 0x40);
          ax += WHEEL_STEP_PX;
        } else {
          sendWheel(rfb, pos, 0x20);
          ax -= WHEEL_STEP_PX;
        }
        steps++;
      }
      // Clamp excess backlog if capped so scrolling never jumps late
      const maxBacklog = WHEEL_STEP_PX * 2;
      if (ay > maxBacklog) ay = maxBacklog;
      else if (ay < -maxBacklog) ay = -maxBacklog;
      if (ax > maxBacklog) ax = maxBacklog;
      else if (ax < -maxBacklog) ax = -maxBacklog;
      if (isInertia) { inertiaAccumX = ax; inertiaAccumY = ay; }
      else { accumX = ax; accumY = ay; }
    };

    const startInertia = (vx, vy, pos, axis) => {
      stopInertia();
      if (axis === "y") vx = 0;
      else if (axis === "x") vy = 0;
      const speed = Math.hypot(vx, vy);
      if (speed < MIN_FLING_VELOCITY || !pos) return;
      const scale = speed > MAX_VELOCITY ? MAX_VELOCITY / speed : 1;
      inertiaVx = vx * scale;
      inertiaVy = vy * scale;
      inertiaPos = pos;
      inertiaAxis = axis;
      inertiaLastTs = performance.now();

      const step = (now) => {
        if (!isTouchActive()) { stopInertia(); return; }
        const dt = Math.min(48, Math.max(4, now - inertiaLastTs));
        inertiaLastTs = now;
        inertiaAccumX += inertiaVx * dt;
        inertiaAccumY += inertiaVy * dt;
        drainWheel(vncState.rfb, inertiaPos, true);
        const decay = Math.exp(-dt / DECAY_MS);
        inertiaVx *= decay;
        inertiaVy *= decay;
        if (Math.hypot(inertiaVx, inertiaVy) < STOP_VELOCITY) {
          stopInertia();
          return;
        }
        inertiaRaf = requestAnimationFrame(step);
      };
      inertiaRaf = requestAnimationFrame(step);
    };

    const computeVelocity = (now) => {
      const cutoff = now - VELOCITY_WINDOW_MS;
      const recent = samples.filter((s) => s.t >= cutoff);
      if (recent.length < 2) return { vx: 0, vy: 0 };
      let totalDx = 0;
      let totalDy = 0;
      for (let i = 1; i < recent.length; i++) {
        totalDx += recent[i].dx;
        totalDy += recent[i].dy;
      }
      const dt = Math.max(12, recent[recent.length - 1].t - recent[0].t);
      return { vx: totalDx / dt, vy: totalDy / dt };
    };

    const resetGesture = () => {
      clearLongPress();
      releasePinchCtrl();
      phase = "idle";
      activeId = null;
      anchorPos = null;
      accumX = 0;
      accumY = 0;
      axisLock = "none";
      samples = [];
    };

    cancelTouchGesturesFn = () => {
      stopInertia();
      resetGesture();
    };

    const touchDist = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    screenEl.addEventListener("touchstart", (ev) => {
      if (!isTouchActive()) return;
      ev.stopPropagation();
      ev.preventDefault();

      const rfb = vncState.rfb;
      if (vncState.drawerOpen) {
        setDrawerOpen(false);
        stopInertia();
        phase = "consumed";
        return;
      }

      if (!vncState.kbdFocused) {
        try { rfb._canvas?.focus?.({ preventScroll: true }); } catch {}
      }

      const wasGliding = stopInertia();

      if (ev.touches.length >= 2) {
        clearLongPress();
        phase = "pinch";
        activeId = null;
        pinchLastDist = touchDist(ev.touches[0], ev.touches[1]);
        const midX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2;
        const midY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2;
        anchorPos = clientToRfb(rfb, midX, midY);
        return;
      }

      if (ev.touches.length === 1) {
        const t = ev.touches[0];
        activeId = t.identifier;
        startX = lastX = t.clientX;
        startY = lastY = t.clientY;
        anchorPos = clientToRfb(rfb, t.clientX, t.clientY);
        accumX = 0;
        accumY = 0;
        axisLock = "none";
        samples = [{ t: performance.now(), dx: 0, dy: 0 }];
        // If finger catches a gliding page, don't fire a click on quick lift (drag still scrolls)
        phase = wasGliding ? "consumed" : "pending";

        if (!wasGliding) {
          clearLongPress();
          longPressTimer = setTimeout(() => {
            longPressTimer = 0;
            if (phase !== "pending" || !isTouchActive()) return;
            phase = "longpress";
            sendClick(vncState.rfb, startX, startY, 0x04);
            showRipple(startX, startY);
            try { navigator.vibrate?.(18); } catch {}
          }, LONG_PRESS_MS);
        }
      }
    }, { capture: true, passive: false });

    screenEl.addEventListener("touchmove", (ev) => {
      if (!isTouchActive()) return;
      ev.stopPropagation();
      ev.preventDefault();

      const rfb = vncState.rfb;

      if (phase === "pinch" && ev.touches.length >= 2) {
        const d = touchDist(ev.touches[0], ev.touches[1]);
        const delta = d - pinchLastDist;
        if (Math.abs(delta) >= PINCH_STEP_PX) {
          if (!vncState.ctrlHeld && !pinchCtrlActive) {
            pinchCtrlActive = true;
            try { rfb.sendKey(0xffe3, "ControlLeft", true); } catch {}
          }
          const midX = (ev.touches[0].clientX + ev.touches[1].clientX) / 2;
          const midY = (ev.touches[0].clientY + ev.touches[1].clientY) / 2;
          const pos = clientToRfb(rfb, midX, midY) || anchorPos;
          const steps = Math.min(3, Math.floor(Math.abs(delta) / PINCH_STEP_PX));
          for (let i = 0; i < steps; i++) {
            sendWheel(rfb, pos, delta > 0 ? 0x08 : 0x10);
          }
          pinchLastDist += (delta > 0 ? 1 : -1) * steps * PINCH_STEP_PX;
        }
        return;
      }

      if (phase !== "pending" && phase !== "scroll" && phase !== "consumed") return;
      let t = null;
      for (let i = 0; i < ev.touches.length; i++) {
        if (ev.touches[i].identifier === activeId) { t = ev.touches[i]; break; }
      }
      if (!t) return;

      const totalDx = t.clientX - startX;
      const totalDy = t.clientY - startY;
      const dx = t.clientX - lastX;
      const dy = t.clientY - lastY;
      lastX = t.clientX;
      lastY = t.clientY;

      if (phase === "pending" || phase === "consumed") {
        if (Math.hypot(totalDx, totalDy) < MOVE_SLOP) return;
        clearLongPress();
        phase = "scroll";
        if (Math.abs(totalDy) >= Math.abs(totalDx) * 1.2) axisLock = "y";
        else if (Math.abs(totalDx) >= Math.abs(totalDy) * 1.2) axisLock = "x";
        else axisLock = "both";
        accumX = axisLock === "y" ? 0 : totalDx;
        accumY = axisLock === "x" ? 0 : totalDy;
      } else {
        if (axisLock !== "y") accumX += dx;
        if (axisLock !== "x") accumY += dy;
      }

      const now = performance.now();
      samples.push({ t: now, dx: axisLock === "y" ? 0 : dx, dy: axisLock === "x" ? 0 : dy });
      const cutoff = now - VELOCITY_WINDOW_MS * 2;
      while (samples.length > 1 && samples[0].t < cutoff) samples.shift();

      if (anchorPos) drainWheel(rfb, anchorPos, false);
    }, { capture: true, passive: false });

    const onTouchEnd = (ev) => {
      if (!isTouchActive()) {
        if (phase !== "idle") resetGesture();
        return;
      }
      ev.stopPropagation();
      ev.preventDefault();

      if (phase === "pinch") {
        if (ev.touches.length < 2) {
          releasePinchCtrl();
          resetGesture();
        }
        return;
      }

      // Wait until the tracked finger actually lifts
      for (let i = 0; i < ev.touches.length; i++) {
        if (ev.touches[i].identifier === activeId) return;
      }

      clearLongPress();
      const now = performance.now();

      if (phase === "pending" && ev.type === "touchend") {
        let tapX = startX;
        let tapY = startY;
        if (now - lastTapTime < DOUBLE_TAP_MS && Math.hypot(startX - lastTapX, startY - lastTapY) < DOUBLE_TAP_SLOP) {
          tapX = lastTapX;
          tapY = lastTapY;
          lastTapTime = 0;
        } else {
          lastTapTime = now;
          lastTapX = startX;
          lastTapY = startY;
        }
        sendClick(vncState.rfb, tapX, tapY, 0x01);
      } else if (phase === "scroll" && ev.type === "touchend") {
        const { vx, vy } = computeVelocity(now);
        startInertia(vx, vy, anchorPos, axisLock);
      }

      resetGesture();
    };

    screenEl.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
    screenEl.addEventListener("touchcancel", onTouchEnd, { capture: true, passive: false });
  }

  function bindControls() {
    // Slide-out drawer handle (vertical drag + tap toggle) & tap-canvas auto-close
    bindFloatingControls();
    bindTouchScrollMode();
    $("vncScreen")?.addEventListener("pointerdown", (ev) => {
      if (vncState.inputMode === "touch" && ev.pointerType === "touch") return;
      if (vncState.drawerOpen) setDrawerOpen(false);
    });

    // Accordion subpanels inside drawer
    const toggleSub = (btnId, subId) => {
      $(btnId)?.addEventListener("click", () => {
        const sub = $(subId);
        if (!sub) return;
        const willOpen = sub.classList.contains("hidden");
        sub.classList.toggle("hidden", !willOpen);
        $(btnId).classList.toggle("active-toggle", willOpen);
      });
    };
    toggleSub("vncKeysToggleBtn", "vncKeysSub");
    toggleSub("vncClipToggleBtn", "vncClipSub");
    toggleSub("vncSettingsToggleBtn", "vncSettingsSub");

    // Soft keyboard button
    $("vncKbdBtn")?.addEventListener("click", () => {
      setDrawerOpen(false);
      openSoftKeyboard();
    });
    bindSoftKeyboardInput();

    // Connection / Start / Stop
    $("vncStartBtn")?.addEventListener("click", startVnc);
    $("vncStopBtn")?.addEventListener("click", () => { if (confirm("Остановить VNC и закрыть сессию XFCE4?")) stopVnc(); });
    $("vncConnectBtn")?.addEventListener("click", connect);
    $("vncEmptyConnectBtn")?.addEventListener("click", connect);
    $("vncDisconnectBtn")?.addEventListener("click", disconnect);

    // Fullscreen & Orientation (manual button!)
    $("vncFullscreenBtn")?.addEventListener("click", () => { setDrawerOpen(false); notifyFullscreen(!vncState.fullscreen); });
    $("vncRotateBtn")?.addEventListener("click", () => setOrientation(vncState.orientation === "landscape" ? "portrait" : "landscape"));
    $("vncAudioBtn")?.addEventListener("click", () => {
      if (vncState.audioEnabled) stopAudio();
      else startAudio();
    });
    $("vncAudioCodec")?.addEventListener("change", (e) => {
      const next = e.target.value === "pcm" ? "pcm" : "mp3";
      vncState.audioCodec = next;
      writePref("vnc_audio_codec", next);
      updateAudioUi();
      if (vncState.audioEnabled) startAudio();
    });

    // Touch-scroll vs Mouse mode (persisted in localStorage)
    syncInputModeUi();
    $("vncTouchBtn")?.addEventListener("click", () => {
      setInputMode(vncState.inputMode === "touch" ? "mouse" : "touch", true);
    });

    // Drag/pan mode
    $("vncDragBtn")?.addEventListener("click", () => {
      vncState.dragMode = !vncState.dragMode;
      if (vncState.dragMode && cancelTouchGesturesFn) cancelTouchGesturesFn();
      if (vncState.rfb) vncState.rfb.dragViewport = vncState.dragMode;
      $("vncDragBtn").classList.toggle("active-toggle", vncState.dragMode);
      toast(vncState.dragMode
        ? "Режим: сдвиг экрана"
        : (vncState.inputMode === "touch" ? "Режим: тач-скролл" : "Режим: мышь/клик"));
    });

    // Dynamic extra keys + Editor modal
    vncState.customKeys = loadCustomVncKeys();
    renderVncKeysUi();
    $("vncKeysEditBtn")?.addEventListener("click", () => { setDrawerOpen(false); openVncKeysModal(); });
    $("closeVncKeysModal")?.addEventListener("click", closeVncKeysModal);
    $("vncKeysDoneBtn")?.addEventListener("click", closeVncKeysModal);
    $("vncKeysModal")?.addEventListener("click", (e) => { if (e.target === $("vncKeysModal")) closeVncKeysModal(); });
    $("vncKeyTypeSel")?.addEventListener("change", syncKeyFormVisibility);
    $("vncKeyCodeSel")?.addEventListener("change", syncKeyFormVisibility);
    $("vncKeyCancelEditBtn")?.addEventListener("click", resetKeyForm);
    $("vncKeysResetBtn")?.addEventListener("click", () => {
      if (!confirm("Сбросить доп. клавиши к стандартному набору (включая Copy, Paste, Cut)?")) return;
      vncState.customKeys = DEFAULT_VNC_KEYS.map((k) => ({ ...k, mods: k.mods ? [...k.mods] : undefined }));
      saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList(); resetKeyForm();
    });
    $("vncKeySaveBtn")?.addEventListener("click", () => {
      const label = ($("vncKeyLabelInp")?.value || "").trim();
      const type = $("vncKeyTypeSel")?.value || "combo";
      const isFloat = !!$("vncKeyFloatChk")?.checked;
      if (!label) { toast("Укажите подпись кнопки"); return; }
      const item = {
        id: vncState.editingKeyIdx !== null ? vncState.customKeys[vncState.editingKeyIdx].id : ("k_" + Date.now().toString(36)),
        label, type, float: isFloat,
      };
      if (type === "mod") {
        item.mod = $("vncModTypeSel")?.value || "ctrl";
      } else if (type === "combo") {
        const mods = [];
        if ($("vncModCtrl")?.checked) mods.push("ctrl");
        if ($("vncModAlt")?.checked) mods.push("alt");
        if ($("vncModShift")?.checked) mods.push("shift");
        if ($("vncModWin")?.checked) mods.push("win");
        const selVal = $("vncKeyCodeSel")?.value || "c";
        const key = selVal === "custom" ? ($("vncKeyCustomChar")?.value || "").trim() : selVal;
        if (!key) { toast("Выберите клавишу или введите символ"); return; }
        item.mods = mods; item.key = key;
      }
      if (vncState.editingKeyIdx !== null) vncState.customKeys[vncState.editingKeyIdx] = item;
      else vncState.customKeys.push(item);
      saveCustomVncKeys(); renderVncKeysUi(); renderVncKeysEditList(); resetKeyForm();
    });

    // Immersive Android fullscreen checkbox (hide status bar + Android nav buttons)
    const immChk = $("vncImmersiveChk");
    if (immChk) {
      immChk.checked = vncState.immersiveFs;
      immChk.addEventListener("change", (e) => {
        vncState.immersiveFs = Boolean(e.target.checked);
        writePref("vnc_immersive_fs", vncState.immersiveFs ? "1" : "0");
        if (vncState.fullscreen) notifyFullscreen(true);
      });
    }

    // Clipboard
    $("vncClipSendBtn")?.addEventListener("click", () => {
      const txt = $("vncClipText")?.value || "";
      if (!vncState.rfb || !txt) return;
      try { vncState.rfb.clipboardPasteFrom(txt); toast("Отправлено в буфер обмена VNC"); } catch {}
    });
    $("vncClipTypeBtn")?.addEventListener("click", () => {
      const txt = $("vncClipText")?.value || "";
      if (!vncState.rfb || !txt) return;
      sendTextToRfb(txt);
      toast("Текст напечатан");
    });

    // Settings
    const scaleSel = $("vncScaleMode");
    if (scaleSel) {
      scaleSel.value = vncState.scaleMode;
      scaleSel.addEventListener("change", (e) => applyScaleMode(e.target.value, true));
    }
    $("vncEmptyGeom")?.addEventListener("change", (e) => syncGeomSelects(e.target.value));
    $("vncGeomSelect")?.addEventListener("change", async (e) => {
      const next = e.target.value;
      syncGeomSelects(next);
      if (!vncState.running) { vncState.geometry = next; return; }
      // If currently in "remote", switch to "scale" so resizeSession won't immediately shrink it back
      if (vncState.scaleMode === "remote") applyScaleMode("scale", false);
      const ok = await resizeVncRemote(next, false);
      if (!ok && next !== vncState.geometry) {
        if (confirm(`Перезапустить XFCE4 с разрешением ${next}?`)) { disconnect(); startVnc(); }
        else syncGeomSelects(vncState.geometry);
      }
    });
    $("vncQualityRange")?.addEventListener("input", (e) => {
      const v = Number(e.target.value);
      $("vncQualityVal").textContent = String(v);
      if (vncState.rfb) vncState.rfb.qualityLevel = v;
    });
    $("vncCompRange")?.addEventListener("input", (e) => {
      const v = Number(e.target.value);
      $("vncCompVal").textContent = String(v);
      if (vncState.rfb) vncState.rfb.compressionLevel = v;
    });
    $("vncViewOnlyChk")?.addEventListener("change", (e) => {
      if (vncState.rfb) vncState.rfb.viewOnly = Boolean(e.target.checked);
    });

    renderStatus();
  }

  window.PanelVnc = {
    onTabOpen() { refreshStatus(); updateFloatingOverlays(); },
    onTabLeave() {
      stopAudio(true);
      if (cancelTouchGesturesFn) cancelTouchGesturesFn();
      releaseFloatMouseButtons();
      setDrawerOpen(false);
      if (vncState.fullscreen) notifyFullscreen(false);
      updateFloatingOverlays();
    },
    refreshStatus,
    disconnect,
    setDrawerOpen,
    isConnected: () => vncState.connected,
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindControls, { once: true });
  else bindControls();
})();
