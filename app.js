(() => {
'use strict';

/* ==================== CONSTANTS ==================== */
const DEFAULT_API_BASE = 'https://console.altare.gg/api';
const LS_KEYS = {
  apiBase: 'altare_mgr_api_base',
  theme: 'altare_mgr_theme',
  mode: 'altare_mgr_storage_mode', // memory | session | encrypted | plain
  encToken: 'altare_mgr_token_enc',
  plainToken: 'altare_mgr_token_plain',
  autoLockMin: 'altare_mgr_autolock_min',
  lastServerId: 'altare_mgr_last_server',
  demoMode: 'altare_mgr_demo',
  uiScale: 'altare_mgr_ui_scale',
  fontScale: 'altare_mgr_font_scale'
};
const SS_TOKEN = 'altare_mgr_token_session';

const ERROR_TEXTS = {
  TOKEN_INVALID: 'Токен недействителен или его создатель покинул команду.',
  TOKEN_EXPIRED: 'Срок действия API-токена истёк.',
  TOKEN_REVOKED: 'Токен был отозван в консоли Altare.',
  TOKEN_WRONG_TEAM: 'Токен принадлежит другой команде.',
  TOKEN_ROUTE_NOT_ALLOWED: 'API-токены не имеют доступа к этому действию — выполните его в консоли Altare.',
  IMAGE_PREPARING: 'Песочница ещё подготавливается из образа. Попробуйте через минуту.',
  RATE_LIMITED: 'Превышен лимит запросов. Подождите немного.',
  file_exists: 'Файл с таким именем уже существует.'
};

const SCOPE_LABELS = {
  'servers:view': 'Просмотр приложений',
  'servers:power': 'Питание и деплой',
  'servers:console': 'Логи и вывод задач',
  'servers:settings': 'Имя и переменные',
  'servers:files': 'Файлы',
  'servers:backups': 'Бэкапы',
  'servers:snapshots': 'Снепшоты',
  'servers:network': 'Домены и порты',
  'servers:schedules': 'Задачи и расписания',
  'servers:startup': 'Параметры запуска',
  'servers:activity': 'Активность',
  'servers:resources': 'Ресурсы (только просмотр)',
  'team:settings:view': 'Настройки команды (чтение)',
  'team:settings:manage': 'Настройки команды (изм.)',
  'team:members:view': 'Участники',
  'team:roles:view': 'Роли',
  'team:logs:view': 'Журнал аудита'
};

const NOTIF_EVENTS = [
  'deploy.succeeded', 'deploy.failed', 'app.down', 'app.up', 'app.alert',
  'cron.failed', 'cron.recovered', 'preview.ready',
  'team.billing', 'team.team', 'team.security', 'team.apps'
];

/* ==================== ICONS (SVG) ==================== */
const ICONS = {
  home: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/>',
  grid: '<circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/><circle cx="5" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
  globe: '<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18"/>',
  git: '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M6 21V9a9 9 0 0 0 9 9"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  chevDown: '<polyline points="6 9 12 15 18 9"/>',
  chevLeft: '<polyline points="15 18 9 12 15 6"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  archive: '<polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/>',
  restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><polyline points="3 3 3 8 8 8"/><polyline points="12 7 12 12 15 15"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
  cpu: '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3m6-3v3M9 20v3m6-3v3M20 9h3m-3 6h3M1 9h3m-3 6h3"/>',
  activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  folderPlus: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>',
  fingerprint: '<path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/>'
};
const ico = (name, cls = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" class="${cls}">${ICONS[name] || ''}</svg>`;

/* ==================== UTILITIES ==================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[ch]));
}
function fmtBytes(n) {
  if (n == null || isNaN(n)) return '—';
  const units = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  let i = 0, val = Number(n);
  while (val >= 1024 && i < units.length - 1) { val /= 1024; i++; }
  return `${val >= 100 || i === 0 ? Math.round(val) : val.toFixed(1)} ${units[i]}`;
}
function fmtMb(mb) {
  if (mb == null) return '—';
  return mb >= 1024 ? `${(mb / 1024).toFixed(mb % 1024 === 0 ? 0 : 1)} ГБ` : `${mb} МБ`;
}
function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtShortTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function fmtRel(iso) {
  if (!iso) return '—';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (isNaN(diff)) return String(iso);
  const abs = Math.abs(diff);
  const prefix = diff < 0 ? 'через ' : '';
  const suffix = diff < 0 ? '' : ' назад';
  if (abs < 60) return `${prefix}${Math.round(abs)} сек${suffix}`;
  if (abs < 3600) return `${prefix}${Math.round(abs / 60)} мин${suffix}`;
  if (abs < 86400) return `${prefix}${Math.round(abs / 3600)} ч${suffix}`;
  return `${prefix}${Math.round(abs / 86400)} д${suffix}`;
}
function joinPath(dir, name) {
  const cleanDir = (!dir || dir === '/') ? '' : '/' + dir.replace(/^\/+|\/+$/g, '');
  const cleanName = String(name || '').replace(/^\/+/, '');
  return (cleanDir + '/' + cleanName) || '/';
}
function dirname(p) {
  const s = (p || '/').replace(/\/+$/, '');
  if (!s || s === '/') return '/';
  const i = s.lastIndexOf('/');
  return i <= 0 ? '/' : s.slice(0, i);
}
async function copyText(text, label = 'Скопировано') {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
    }
    toast(label, 'success');
  } catch {
    toast('Не удалось скопировать', 'error');
  }
}
function isSafeUrl(u) {
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch { return false; }
}
function triggerDownload(url) {
  if (!isSafeUrl(url)) { toast('Небезопасная ссылка загрузки', 'error'); return; }
  const a = document.createElement('a');
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  document.body.appendChild(a); a.click(); a.remove();
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function hasScope(scope) {
  if (state.demo) return true;
  if (!state.self || !Array.isArray(state.self.scopes)) return true;
  return state.self.scopes.includes(scope);
}
function scopeWarning(scope) {
  return `<div class="alert alert-warning">${ico('shield')}<div>Токену не хватает разрешения <span class="mono"><strong>${esc(scope)}</strong></span> (${esc(SCOPE_LABELS[scope] || scope)}). Выдайте его в консоли Altare → Team → Settings → API tokens.</div></div>`;
}

/* ==================== TOAST & MODAL ==================== */
function toast(msg, type = 'info', ms = 3600) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const iconName = type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'warning' ? 'alert' : 'info';
  el.innerHTML = `<span style="color:var(--${type === 'error' ? 'danger' : type});display:flex;margin-top:1px">${ico(iconName)}</span><div class="toast-msg">${esc(msg)}</div><button class="btn btn-icon" style="width:26px;min-height:26px;margin:-4px -6px -4px 0">${ico('x')}</button>`;
  el.querySelector('button').onclick = () => el.remove();
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), ms);
}

let sheetOnClose = null;
function openSheet({ title, body, foot = '', wide = false, onClose = null }) {
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = body;
  const footEl = $('#sheetFoot');
  footEl.innerHTML = foot;
  footEl.classList.toggle('hidden', !foot);
  $('#sheetBox').classList.toggle('wide', wide);
  $('#sheetOverlay').classList.remove('hidden');
  sheetOnClose = onClose;
}
function closeSheet() {
  $('#sheetOverlay').classList.add('hidden');
  $('#sheetBody').innerHTML = '';
  $('#sheetFoot').innerHTML = '';
  if (sheetOnClose) { const fn = sheetOnClose; sheetOnClose = null; fn(); }
}
$('#sheetClose').innerHTML = ico('x');
$('#sheetClose').onclick = closeSheet;
$('#sheetOverlay').onclick = (e) => { if (e.target === $('#sheetOverlay')) closeSheet(); };

function confirmAction({ title, message, confirmText = 'Подтвердить', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (val) => { if (!settled) { settled = true; resolve(val); } };
    openSheet({
      title,
      body: `<p style="margin:0;line-height:1.5;color:var(--text-muted)">${message}</p>`,
      foot: `<button class="btn" id="cfCancel">Отмена</button><button class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" id="cfOk">${esc(confirmText)}</button>`,
      onClose: () => done(false)
    });
    $('#cfCancel').onclick = () => { done(false); closeSheet(); };
    $('#cfOk').onclick = () => { done(true); closeSheet(); };
  });
}

/* ==================== SECURE TOKEN STORE (Web Crypto AES-GCM: Password + Pattern Lock) ==================== */
const b64 = {
  enc: buf => btoa(String.fromCharCode(...new Uint8Array(buf))),
  dec: str => Uint8Array.from(atob(str), c => c.charCodeAt(0))
};
const cryptoAvailable = () => !!(window.crypto && window.crypto.subtle);

async function deriveKey(password, saltBytes, iterations = 200000) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations, hash: 'SHA-256' },
    km,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}
async function aesEncryptRaw(key, rawBytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, rawBytes);
  return { iv: b64.enc(iv), ct: b64.enc(ct) };
}
async function aesDecryptRaw(key, ivB64, ctB64) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64.dec(ivB64) }, key, b64.dec(ctB64));
  return new Uint8Array(pt);
}
async function wrapDekWithSecret(dekRaw, secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iter = 200000;
  const kw = await deriveKey(secret, salt, iter);
  const { iv, ct } = await aesEncryptRaw(kw, dekRaw);
  return { iter, salt: b64.enc(salt), iv, ct };
}
async function unwrapDekWithSecret(slot, secret) {
  const kw = await deriveKey(secret, b64.dec(slot.salt), slot.iter || 200000);
  return aesDecryptRaw(kw, slot.iv, slot.ct);
}
async function encryptToken(token, password) {
  const dekRaw = crypto.getRandomValues(new Uint8Array(32));
  const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const data = await aesEncryptRaw(dekKey, new TextEncoder().encode(token));
  const pw = await wrapDekWithSecret(dekRaw, password);
  return JSON.stringify({ v: 2, alg: 'AES-256-GCM', iv: data.iv, ct: data.ct, pw, pattern: null });
}
async function decryptPayloadWithDek(p, dekRaw) {
  const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['decrypt']);
  const pt = await aesDecryptRaw(dekKey, p.iv, p.ct);
  return new TextDecoder().decode(pt);
}
async function decryptToken(payloadJson, password) {
  const p = JSON.parse(payloadJson);
  if (p.v === 2 && p.pw) {
    const dekRaw = await unwrapDekWithSecret(p.pw, password);
    return decryptPayloadWithDek(p, dekRaw);
  }
  // Legacy v1 compatibility
  const key = await deriveKey(password, b64.dec(p.salt), p.iter || 200000);
  const pt = await aesDecryptRaw(key, p.iv, p.ct);
  return new TextDecoder().decode(pt);
}

/* ==================== 3x3 PATTERN PAD COMPONENT ==================== */
function createPatternPad(container, { onComplete, minDots = 4 } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const size = 248;
  const coords = [];
  const step = 74, start = 50;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) coords.push({ x: start + c * step, y: start + r * step });
  }
  container.className = 'pattern-pad';
  container.innerHTML = '';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);

  const pathEl = document.createElementNS(NS, 'polyline');
  pathEl.setAttribute('class', 'pattern-line');
  svg.appendChild(pathEl);

  const dotEls = coords.map((pt, idx) => {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'pattern-dot');
    g.dataset.idx = String(idx);
    const outer = document.createElementNS(NS, 'circle');
    outer.setAttribute('class', 'pattern-dot-outer');
    outer.setAttribute('cx', pt.x); outer.setAttribute('cy', pt.y); outer.setAttribute('r', '22');
    const inner = document.createElementNS(NS, 'circle');
    inner.setAttribute('class', 'pattern-dot-inner');
    inner.setAttribute('cx', pt.x); inner.setAttribute('cy', pt.y); inner.setAttribute('r', '7');
    g.appendChild(outer); g.appendChild(inner);
    svg.appendChild(g);
    return g;
  });
  container.appendChild(svg);

  let selected = [];
  let drawing = false;

  const getSvgPt = (ev) => {
    const rect = svg.getBoundingClientRect();
    return { x: ((ev.clientX - rect.left) / rect.width) * size, y: ((ev.clientY - rect.top) / rect.height) * size };
  };
  const findMidDot = (a, b) => {
    const ar = Math.floor(a / 3), ac = a % 3, br = Math.floor(b / 3), bc = b % 3;
    const dr = Math.abs(ar - br), dc = Math.abs(ac - bc);
    if ((dr === 2 && dc === 0) || (dr === 0 && dc === 2) || (dr === 2 && dc === 2)) {
      return ((ar + br) / 2) * 3 + ((ac + bc) / 2);
    }
    return -1;
  };
  const render = (cursor = null) => {
    dotEls.forEach((el, i) => el.classList.toggle('active', selected.includes(i)));
    const pts = selected.map(i => `${coords[i].x},${coords[i].y}`);
    if (cursor && selected.length) pts.push(`${cursor.x},${cursor.y}`);
    pathEl.setAttribute('points', pts.join(' '));
  };
  const addDot = (idx) => {
    if (selected.includes(idx)) return;
    if (selected.length) {
      const mid = findMidDot(selected[selected.length - 1], idx);
      if (mid >= 0 && !selected.includes(mid)) selected.push(mid);
    }
    selected.push(idx);
    try { if (navigator.vibrate) navigator.vibrate(14); } catch {}
  };
  const hitDot = (pt) => {
    for (let i = 0; i < coords.length; i++) {
      const dx = pt.x - coords[i].x, dy = pt.y - coords[i].y;
      if (dx * dx + dy * dy <= 28 * 28) return i;
    }
    return -1;
  };
  const clear = () => { selected = []; container.classList.remove('success', 'error', 'shake'); render(); };
  const flash = (type) => {
    container.classList.remove('success', 'error', 'shake');
    if (type === 'error') { void container.offsetWidth; container.classList.add('error', 'shake'); }
    else if (type === 'success') container.classList.add('success');
    setTimeout(() => clear(), type === 'error' ? 520 : 320);
  };

  svg.onpointerdown = (ev) => {
    ev.preventDefault();
    svg.setPointerCapture?.(ev.pointerId);
    drawing = true;
    selected = [];
    container.classList.remove('success', 'error', 'shake');
    const pt = getSvgPt(ev);
    const hit = hitDot(pt);
    if (hit >= 0) addDot(hit);
    render(pt);
  };
  svg.onpointermove = (ev) => {
    if (!drawing) return;
    ev.preventDefault();
    const pt = getSvgPt(ev);
    const hit = hitDot(pt);
    if (hit >= 0) addDot(hit);
    render(pt);
  };
  const finish = () => {
    if (!drawing) return;
    drawing = false;
    render(null);
    if (!selected.length) return;
    if (selected.length < minDots) {
      flash('error');
      if (onComplete) onComplete(null, selected.length);
      return;
    }
    const seq = selected.join('-');
    if (onComplete) onComplete(seq, selected.length);
  };
  svg.onpointerup = finish;
  svg.onpointercancel = finish;

  return { clear, flash };
}

const TokenStore = {
  memToken: '',
  memSshKey: null, // { secretKeyB64, publicKeyOpenSsh, fingerprint, comment }
  memPanelUrl: '',
  memDekKey: null, // non-exportable CryptoKey while unlocked (cleared on lock!)
  getMode() { return localStorage.getItem(LS_KEYS.mode) || (cryptoAvailable() ? 'encrypted' : 'session'); },
  getEncryptedObj() {
    try { const raw = localStorage.getItem(LS_KEYS.encToken); return raw ? JSON.parse(raw) : null; } catch { return null; }
  },
  hasEncrypted() { return !!localStorage.getItem(LS_KEYS.encToken); },
  hasPattern() { const p = this.getEncryptedObj(); return !!(p && p.v === 2 && p.pattern && p.pattern.ct); },
  isLocked() { return this.getMode() === 'encrypted' && this.hasEncrypted() && !this.memDekKey && !this.memToken; },
  _parseVaultText(txt) {
    try {
      const obj = JSON.parse(txt);
      if (obj && obj._vault === 1) return { token: obj.token || '', sshKey: obj.sshKey || null, panelUrl: obj.panelUrl || '' };
    } catch {}
    return { token: txt || '', sshKey: null, panelUrl: '' };
  },
  _serializeVault() {
    return JSON.stringify({ _vault: 1, token: this.memToken || '', sshKey: this.memSshKey || null, panelUrl: this.memPanelUrl || '' });
  },
  _applyDecoded(v) {
    this.memToken = v.token || '';
    this.memSshKey = v.sshKey || null;
    this.memPanelUrl = v.panelUrl || localStorage.getItem('altare_mgr_panel_url') || '';
  },
  getToken() {
    if (this.memToken) return this.memToken;
    const mode = this.getMode();
    if (mode === 'session') return sessionStorage.getItem(SS_TOKEN) || '';
    if (mode === 'plain') return localStorage.getItem(LS_KEYS.plainToken) || '';
    return '';
  },
  getSshKey() {
    if (this.memSshKey) return this.memSshKey;
    const mode = this.getMode();
    try {
      if (mode === 'session') return JSON.parse(sessionStorage.getItem('altare_mgr_ssh_session') || 'null');
      if (mode === 'plain') return JSON.parse(localStorage.getItem('altare_mgr_ssh_plain') || 'null');
    } catch {}
    return null;
  },
  getPanelUrl() {
    return normalizePanelUrl(this.memPanelUrl || localStorage.getItem('altare_mgr_panel_url') || '');
  },
  async _persistCurrentVault() {
    const mode = this.getMode();
    if (this.memPanelUrl) localStorage.setItem('altare_mgr_panel_url', this.memPanelUrl.replace(/\/+$/, ''));
    if (mode === 'encrypted' && this.memDekKey) {
      const p = this.getEncryptedObj();
      if (p && p.v === 2) {
        const data = await aesEncryptRaw(this.memDekKey, new TextEncoder().encode(this._serializeVault()));
        p.iv = data.iv; p.ct = data.ct;
        localStorage.setItem(LS_KEYS.encToken, JSON.stringify(p));
      }
    } else if (mode === 'session') {
      sessionStorage.setItem(SS_TOKEN, this.memToken || '');
      if (this.memSshKey) sessionStorage.setItem('altare_mgr_ssh_session', JSON.stringify(this.memSshKey));
      else sessionStorage.removeItem('altare_mgr_ssh_session');
    } else if (mode === 'plain') {
      localStorage.setItem(LS_KEYS.plainToken, this.memToken || '');
      if (this.memSshKey) localStorage.setItem('altare_mgr_ssh_plain', JSON.stringify(this.memSshKey));
      else localStorage.removeItem('altare_mgr_ssh_plain');
    }
  },
  async setSshKey(keyObj) {
    this.memSshKey = keyObj || null;
    await this._persistCurrentVault();
  },
  async setPanelUrl(url) {
    this.memPanelUrl = normalizePanelUrl(url);
    if (this.memPanelUrl) localStorage.setItem('altare_mgr_panel_url', this.memPanelUrl);
    else localStorage.removeItem('altare_mgr_panel_url');
    await this._persistCurrentVault();
  },
  async save(token, mode, passphrase = '') {
    token = (token || '').trim();
    const keepSsh = this.getSshKey();
    const keepUrl = this.getPanelUrl();
    this.clearAll(false);
    this.memSshKey = keepSsh;
    this.memPanelUrl = keepUrl;
    localStorage.setItem(LS_KEYS.mode, mode);
    this.memToken = token;
    if (mode === 'memory') {
      return;
    } else if (mode === 'session') {
      if (token) sessionStorage.setItem(SS_TOKEN, token);
      if (keepSsh) sessionStorage.setItem('altare_mgr_ssh_session', JSON.stringify(keepSsh));
    } else if (mode === 'encrypted') {
      if (!cryptoAvailable()) throw new Error('Web Crypto недоступен (нужен HTTPS или localhost).');
      if (!passphrase || passphrase.length < 4) throw new Error('Укажите мастер-пароль (минимум 4 символа).');
      const dekRaw = crypto.getRandomValues(new Uint8Array(32));
      const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
      const data = await aesEncryptRaw(dekKey, new TextEncoder().encode(this._serializeVault()));
      const pw = await wrapDekWithSecret(dekRaw, passphrase);
      localStorage.setItem(LS_KEYS.encToken, JSON.stringify({ v: 2, alg: 'AES-256-GCM', iv: data.iv, ct: data.ct, pw, pattern: null }));
      this.memDekKey = dekKey;
    } else if (mode === 'plain') {
      if (token) localStorage.setItem(LS_KEYS.plainToken, token);
      if (keepSsh) localStorage.setItem('altare_mgr_ssh_plain', JSON.stringify(keepSsh));
    }
  },
  async unlock(passphrase) {
    const raw = localStorage.getItem(LS_KEYS.encToken);
    if (!raw) throw new Error('Зашифрованный токен не найден.');
    const p = JSON.parse(raw);
    if (p.v === 2 && p.pw) {
      const dekRaw = await unwrapDekWithSecret(p.pw, passphrase);
      const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
      const pt = await aesDecryptRaw(dekKey, p.iv, p.ct);
      this.memDekKey = dekKey;
      this._applyDecoded(this._parseVaultText(new TextDecoder().decode(pt)));
      return this.memToken;
    }
    const token = await decryptToken(raw, passphrase);
    this._applyDecoded(this._parseVaultText(token));
    return this.memToken;
  },
  async setPattern(passphrase, patternSeq) {
    const raw = localStorage.getItem(LS_KEYS.encToken);
    if (!raw) throw new Error('Сначала сохраните сейф с мастер-паролем.');
    let p = JSON.parse(raw);
    let dekRaw;
    if (p.v === 2 && p.pw) {
      dekRaw = await unwrapDekWithSecret(p.pw, passphrase);
      await decryptPayloadWithDek(p, dekRaw);
    } else {
      const txt = await decryptToken(raw, passphrase);
      dekRaw = crypto.getRandomValues(new Uint8Array(32));
      const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
      const data = await aesEncryptRaw(dekKey, new TextEncoder().encode(txt));
      const pw = await wrapDekWithSecret(dekRaw, passphrase);
      p = { v: 2, alg: 'AES-256-GCM', iv: data.iv, ct: data.ct, pw, pattern: null };
      this.memDekKey = dekKey;
    }
    const patSlot = await wrapDekWithSecret(dekRaw, 'altare-pat:' + patternSeq);
    patSlot.len = patternSeq.split('-').length;
    patSlot.addedAt = new Date().toISOString();
    p.pattern = patSlot;
    delete p.bio;
    localStorage.setItem(LS_KEYS.encToken, JSON.stringify(p));
    return true;
  },
  disablePattern() {
    const p = this.getEncryptedObj();
    if (!p || p.v !== 2) return;
    p.pattern = null;
    localStorage.setItem(LS_KEYS.encToken, JSON.stringify(p));
  },
  async unlockWithPattern(patternSeq) {
    const p = this.getEncryptedObj();
    if (!p || p.v !== 2 || !p.pattern) throw new Error('Графический ключ не настроен.');
    const dekRaw = await unwrapDekWithSecret(p.pattern, 'altare-pat:' + patternSeq);
    const dekKey = await crypto.subtle.importKey('raw', dekRaw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const pt = await aesDecryptRaw(dekKey, p.iv, p.ct);
    this.memDekKey = dekKey;
    this._applyDecoded(this._parseVaultText(new TextDecoder().decode(pt)));
    return this.memToken;
  },
  lock() {
    this.memToken = '';
    this.memSshKey = null;
    this.memDekKey = null;
    state.panelSessionToken = '';
    state.panelConnected = false;
    postToPanel({ type: 'altare:logout' });
    updateLockButtons();
    if (this.hasEncrypted() && this.getMode() === 'encrypted') showLockScreen();
  },
  clearAll(resetMode = true) {
    this.memToken = '';
    this.memSshKey = null;
    this.memDekKey = null;
    sessionStorage.removeItem(SS_TOKEN);
    sessionStorage.removeItem('altare_mgr_ssh_session');
    localStorage.removeItem(LS_KEYS.encToken);
    localStorage.removeItem(LS_KEYS.plainToken);
    localStorage.removeItem('altare_mgr_ssh_plain');
    if (resetMode) localStorage.removeItem(LS_KEYS.mode);
  }
};

/* ==================== UI SCALE & FONT SIZE ==================== */
function getScales() {
  const ui = Math.min(125, Math.max(70, Number(localStorage.getItem(LS_KEYS.uiScale)) || 100));
  const font = Math.min(130, Math.max(70, Number(localStorage.getItem(LS_KEYS.fontScale)) || 100));
  return { ui, font };
}
function applyScales(uiPct, fontPct) {
  const ui = Math.min(125, Math.max(70, Number(uiPct) || 100));
  const font = Math.min(130, Math.max(70, Number(fontPct) || 100));
  document.documentElement.style.setProperty('--ui-scale', String(ui / 100));
  document.documentElement.style.setProperty('--font-scale', String(font / 100));
  localStorage.setItem(LS_KEYS.uiScale, String(ui));
  localStorage.setItem(LS_KEYS.fontScale, String(font));
  postToPanel({ type: 'altare:appearance', uiScale: ui, fontScale: font });
}

/* ==================== PANEL SSH BRIDGE & TUNNEL DISCOVERY ==================== */
function postToPanel(msg) {
  const frame = $('#panelFrame');
  if (frame && frame.contentWindow) {
    try { frame.contentWindow.postMessage(msg, '*'); } catch {}
  }
}

function applyImmersiveFullscreen(enable) {
  try {
    if (enable) {
      if (window.NativeBridge && typeof window.NativeBridge.enterFullscreen === 'function') {
        window.NativeBridge.enterFullscreen();
      } else if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
      }
    } else {
      if (window.NativeBridge && typeof window.NativeBridge.exitFullscreen === 'function') {
        window.NativeBridge.exitFullscreen();
      } else if (document.exitFullscreen && document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  } catch {}
}

window.addEventListener('message', async (ev) => {
  const frame = $('#panelFrame');
  if (!frame || ev.source !== frame.contentWindow) return;
  const msg = ev.data;
  if (!msg || typeof msg !== 'object') return;
  if (msg.type === 'panel:fullscreen') {
    const active = !!msg.active;
    document.body.classList.toggle('panel-fullscreen', active);
    applyImmersiveFullscreen(active && !!msg.immersive);
    return;
  }
  if (msg.type === 'panel:orientation') {
    try {
      if (msg.mode === 'landscape' && screen.orientation?.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      } else if (msg.mode === 'unlock' && screen.orientation?.unlock) {
        screen.orientation.unlock();
      }
    } catch {}
    return;
  }
  if (msg.type === 'panel:tab' && msg.tab) {
    state.panelTab = msg.tab;
    state.view = 'panel_' + msg.tab;
    renderNavState();
    return;
  }
  if (msg.type === 'panel:fetch') {
    // Execute HTTP requests on the TOP window so WebToApp's CORS_BYPASS native bridge
    // callback (window.__wtaNativeHttpResponse) ALWAYS resolves instead of hanging in iframe!
    const { id, url, method, headers, body } = msg;
    try {
      const opts = { method: method || 'GET', headers: headers || {}, cache: 'no-store' };
      if (body !== undefined && body !== null && opts.method !== 'GET' && opts.method !== 'HEAD') {
        opts.body = body;
      }
      const resp = await fetch(url, opts);
      const text = await resp.text();
      postToPanel({ type: 'panel:fetch:res', id, ok: resp.ok, status: resp.status, statusText: resp.statusText, text });
    } catch (err) {
      postToPanel({ type: 'panel:fetch:res', id, error: err?.message || String(err) });
    }
    return;
  }
  if (msg.type === 'panel:ready') {
    state.panelReady = true;
    const { ui, font } = getScales();
    postToPanel({ type: 'altare:appearance', theme: document.documentElement.dataset.theme, uiScale: ui, fontScale: font });
    if (state.panelConnected && state.panelSessionToken && state.panelBootstrap) {
      postToPanel({ type: 'altare:init', baseUrl: TokenStore.getPanelUrl(), sessionToken: state.panelSessionToken, bootstrap: state.panelBootstrap, theme: document.documentElement.dataset.theme, uiScale: ui, fontScale: font, tab: state.panelTab });
    }
  }
});

function normalizePanelUrl(raw) {
  let s = String(raw || '').trim();
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s;
  try {
    const u = new URL(s);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    let p = (u.pathname || '').replace(/\/{2,}/g, '/').replace(/\/index\.html$/i, '').replace(/\/+$/, '');
    return `${u.origin}${p}`;
  } catch {
    return s.split('?')[0].split('#')[0].replace(/\/index\.html$/i, '').replace(/\/+$/, '');
  }
}

async function discoverPanelUrlFromAltare({ silent = false } = {}) {
  if (!currentServer() || !state.self?.team?.id) {
    if (!silent) toast('Сначала подключите ALTARE_TOKEN и выберите песочницу', 'warning');
    return '';
  }
  const errors = [];
  const txtCandidates = [
    '/rootfs/root/panel_url.txt',
    '/rootfs/root/.panel_url',
    '/root/panel_url.txt',
    '/panel_url.txt',
    '/root/.panel_url',
    '/.panel_url'
  ];
  for (const path of txtCandidates) {
    try {
      const r = await api(srvPath('/files/contents'), { query: { path }, silent: true });
      const raw = String(r?.content || '').trim().split(/\r?\n/)[0].trim();
      const clean = normalizePanelUrl(raw);
      if (/^https?:\/\//i.test(clean)) {
        await TokenStore.setPanelUrl(clean);
        if (!silent) toast(`Найден URL панели (${path}): ${clean}`, 'success');
        return clean;
      }
    } catch (e) {
      errors.push(`${path}: ${e?.status || e?.code || e?.message || 'ERR'}`);
    }
  }
  // Fallback: extract latest full URL with /p_... prefix from bot.log
  for (const logPath of ['/rootfs/root/python-docker-test/logs/bot.log', '/root/python-docker-test/logs/bot.log', '/python-docker-test/logs/bot.log']) {
    try {
      const logRes = await api(srvPath('/files/contents'), { query: { path: logPath }, silent: true });
      const matches = String(logRes?.content || '').match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\/p_[a-z0-9]+/gi) || [];
      if (matches.length) {
        const clean = normalizePanelUrl(matches[matches.length - 1]);
        await TokenStore.setPanelUrl(clean);
        if (!silent) toast(`Найден URL из bot.log: ${clean}`, 'success');
        return clean;
      }
    } catch (e) {
      errors.push(`${logPath}: ${e?.status || e?.code || e?.message || 'ERR'}`);
    }
  }
  const has403 = errors.some(x => x.includes(': 403'));
  const msg = has403
    ? 'Нет доступа к файлам песочницы (403). Выдайте токену ALTARE_TOKEN scope "servers:files" или введите URL вручную.'
    : `Не удалось найти panel_url.txt / .panel_url / bot.log (${errors.slice(0, 3).join('; ')}). Укажите полный URL с /p_... вручную.`;
  state.panelError = msg;
  if (!silent) toast(msg, 'warning', 7000);
  return '';
}

function updatePanelBadge() {
  const b = $('#panelConnBadge');
  if (!b) return;
  if (state.panelConnected) { b.textContent = 'SSH OK'; b.className = 'badge badge-success'; }
  else if (state.panelConnecting) { b.textContent = 'Подключение…'; b.className = 'badge badge-warning'; }
  else { b.textContent = 'Offline'; b.className = 'badge'; }
}

function renderPanelOfflineState() {
  const box = $('#panelOfflineBox');
  const frame = $('#panelFrame');
  if (!box || !frame) return;
  if (state.panelConnected) {
    box.classList.add('hidden');
    frame.classList.remove('hidden');
    return;
  }
  frame.classList.add('hidden');
  box.classList.remove('hidden');
  const hasKey = !!TokenStore.getSshKey();
  const url = TokenStore.getPanelUrl();
  box.innerHTML = `
    <div class="card">
      <div class="card-title"><span class="card-title-left">${ico('terminal')} Внутренняя панель песочницы (SSH Ed25519)</span></div>
      <p class="card-muted" style="margin:0 0 12px">Панель подключается к <span class="mono">panel_server.py</span> (Ресурсы, SHELL/PTY терминал, Файлы Local↔U3, Сниппеты, Боты) через challenge-response подпись вашим приватным ключом <strong>Ed25519</strong>.</p>
      <div class="kv-list mb-2">
        <div class="kv"><span class="kv-k">SSH-ключ (Ed25519)</span><span class="kv-v">${hasKey ? `<span class="badge badge-success">Готов</span>` : `<span class="badge badge-danger">Не добавлен</span>`}</span></div>
        <div class="kv"><span class="kv-k">URL панели</span><span class="kv-v mono text-xs">${url ? esc(url) : '<span class="badge badge-warning">Не задан</span>'}</span></div>
      </div>
      ${state.panelError ? `<div class="alert alert-danger mb-2">${ico('alert')}<div>${esc(state.panelError)}</div></div>` : ''}
      <div class="flex gap-2 flex-wrap">
        <button class="btn btn-primary" id="pnlDoConnect" ${!hasKey || state.panelConnecting ? 'disabled' : ''}>${ico('zap')}${state.panelConnecting ? 'Подключение…' : 'Войти по SSH-ключу'}</button>
        <button class="btn" id="pnlAutoUrlBtn">${ico('refresh')}Найти URL через Altare API</button>
        <button class="btn btn-ghost" id="pnlGoSettingsBtn">${ico('settings')}Настройки</button>
      </div>
    </div>
  `;
  $('#pnlGoSettingsBtn').onclick = () => navigate('settings');
  $('#pnlAutoUrlBtn').onclick = async () => {
    const found = await discoverPanelUrlFromAltare();
    if (found && TokenStore.getSshKey()) await connectPanelViaSsh();
    else renderPanelOfflineState();
  };
  $('#pnlDoConnect').onclick = () => connectPanelViaSsh();
}

async function connectPanelViaSsh({ tryDiscover = true, silent = false } = {}) {
  const sshKey = TokenStore.getSshKey();
  if (!sshKey) {
    state.panelError = 'Добавьте или сгенерируйте Ed25519 SSH-ключ в Настройках.';
    updatePanelBadge(); renderPanelOfflineState();
    return false;
  }
  let url = TokenStore.getPanelUrl();
  if (!url && tryDiscover && TokenStore.getToken() && currentServer()) {
    url = await discoverPanelUrlFromAltare({ silent: true });
  }
  if (!url) {
    state.panelError = 'Не задан URL панели. Нажмите «Найти URL через Altare API» или введите его в Настройках.';
    updatePanelBadge(); renderPanelOfflineState();
    return false;
  }
  state.panelConnecting = true;
  state.panelError = '';
  updatePanelBadge(); renderPanelOfflineState();
  try {
    const chUrl = `${url}/api/auth/ssh/challenge`;
    const chResp = await fetch(chUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' } });
    const chData = await chResp.json().catch(() => ({}));
    if (!chResp.ok) {
      if (chResp.status === 405) {
        throw new Error(`HTTP 405 на ${chUrl}. Проверьте, что в URL указан секретный префикс /p_... (например: https://xxx.trycloudflare.com/p_...) и нет параметров ?k=...`);
      }
      throw new Error(chData.error || `Challenge HTTP ${chResp.status} (${chUrl})`);
    }
    const sig = window.SshEd25519.signMessageB64((chData.domain || 'altare-panel-ssh-v1:') + chData.challenge, sshKey.secretKeyB64);
    const vfResp = await fetch(`${url}/api/auth/ssh/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challenge: chData.challenge, signature: sig })
    });
    const vfData = await vfResp.json().catch(() => ({}));
    if (!vfResp.ok) throw new Error(vfData.error || `Verify HTTP ${vfResp.status}`);
    state.panelSessionToken = vfData.sessionToken;
    state.panelBootstrap = vfData;
    state.panelConnected = true;
    state.panelError = '';
    if (vfData.tunnel_url && /^https?:\/\//i.test(vfData.tunnel_url)) {
      await TokenStore.setPanelUrl(vfData.tunnel_url);
    }
    const { ui, font } = getScales();
    postToPanel({ type: 'altare:init', baseUrl: TokenStore.getPanelUrl(), sessionToken: vfData.sessionToken, bootstrap: vfData, theme: document.documentElement.dataset.theme, uiScale: ui, fontScale: font, tab: state.panelTab });
    if (!silent) toast('Панель подключена по SSH-ключу Ed25519!', 'success');
    return true;
  } catch (e) {
    state.panelConnected = false;
    state.panelError = e.message === 'Failed to fetch'
      ? `Нет связи с ${url}. Возможно, изменился адрес Cloudflare Tunnel — нажмите «Найти URL через Altare API» или проверьте, что песочница включена.`
      : e.message;
    if (!silent) toast(state.panelError, 'error', 5000);
    return false;
  } finally {
    state.panelConnecting = false;
    updatePanelBadge();
    renderPanelOfflineState();
  }
}

/* Auto-lock timer */
let lastActivityTs = Date.now();
['click', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => { lastActivityTs = Date.now(); }, { passive: true }));
setInterval(() => {
  const min = Number(localStorage.getItem(LS_KEYS.autoLockMin) || 0);
  if (min > 0 && TokenStore.getMode() === 'encrypted' && TokenStore.hasEncrypted() && TokenStore.memToken && !state.demo) {
    if (Date.now() - lastActivityTs > min * 60 * 1000) {
      TokenStore.lock();
      toast('Токен автоматически заблокирован из-за неактивности', 'info');
    }
  }
}, 15000);

/* ==================== STATE ==================== */
const state = {
  view: 'overview',
  apiBase: (localStorage.getItem(LS_KEYS.apiBase) || DEFAULT_API_BASE).replace(/\/+$/, ''),
  demo: localStorage.getItem(LS_KEYS.demoMode) === '1',
  self: null,
  servers: [],
  serverId: localStorage.getItem(LS_KEYS.lastServerId) || '',
  details: null,
  detailsError: null,
  rateLimit: null,
  reqLog: [],
  // View sub-state
  snapTab: 'snapshots',
  filePath: '/',
  fileItems: [],
  fileSelected: new Set(),
  fileMulti: false,
  backupSelected: new Set(),
  schedTab: 'schedules',
  logFilters: { stream: 'all', q: '', process: '', since: '', until: '', limit: 150 },
  logLines: [],
  logNext: null,
  logInfo: null,
  logPollTimer: null,
  auditPage: 1,
  auditView: 'all',
  auditActor: '',
  tokenChecked: false,
  // Panel SSH state
  panelTab: 'monitor',
  panelReady: false,
  panelConnected: false,
  panelConnecting: false,
  panelSessionToken: '',
  panelBootstrap: null,
  panelError: ''
};

function currentServer() {
  return state.servers.find(s => s.id === state.serverId) || state.servers[0] || null;
}

/* ==================== DEMO MOCK DATA ==================== */
function makeDemoStore() {
  const now = new Date();
  const iso = (minAgo) => new Date(now.getTime() - minAgo * 60000).toISOString();
  return {
    self: {
      id: 'tok_demo_01', name: 'Mobile Manager (Demo)', prefix: 'alt_DemoX9qK',
      team: { id: 'team_demo_01', name: 'Altare Demo Team' },
      scopes: Object.keys(SCOPE_LABELS), serverIds: null, expiresAt: new Date(now.getTime() + 90 * 86400000).toISOString()
    },
    servers: [
      { id: 'srv_sbx_01', name: 'ubuntu-dev-sandbox', shortId: 'a1b2c3d4', memoryMb: 4096, diskMb: 15360, cpuPercent: 125, locationId: 1, createdAt: iso(43200), lastActivity: { action: 'server:power', createdAt: iso(45), actor: { username: 'alex' } } },
      { id: 'srv_web_02', name: 'my-api-service', shortId: 'e5f6g7h8', memoryMb: 1024, diskMb: 5120, cpuPercent: 100, locationId: 2, createdAt: iso(21600), lastActivity: { action: 'git:deploy', createdAt: iso(180), actor: { username: 'alex' } } }
    ],
    details: {
      srv_sbx_01: {
        id: 'srv_sbx_01', name: 'ubuntu-dev-sandbox', description: 'Песочница Ubuntu 24.04 для разработки и тестов',
        ip: '185.199.108.42:25506',
        network: { primary: { id: 812, host: '185.199.108.42', port: 25506, isDefault: true }, count: 2 },
        node: { id: 4, name: 'de-fra-04', fqdn: 'de-fra-04.altare.node', scheme: 'https', public: true },
        location: { id: 1, slug: 'de-fra', name: 'Frankfurt, DE' },
        sftp: { host: 'de-fra-04.altare.node', port: 2022, username: 'team_demo.a1b2c3d4', url: 'sftp://de-fra-04.altare.node:2022' },
        sandbox: true, git: null, imageApp: false, _power: 'running'
      },
      srv_web_02: {
        id: 'srv_web_02', name: 'my-api-service', description: 'Node.js API из GitHub',
        ip: '185.199.109.10:25610',
        network: { primary: { id: 901, host: '185.199.109.10', port: 25610, isDefault: true }, count: 1 },
        node: { id: 7, name: 'eu-ams-02', fqdn: 'eu-ams-02.altare.node', scheme: 'https', public: true },
        location: { id: 2, slug: 'nl-ams', name: 'Amsterdam, NL' },
        sftp: { host: 'eu-ams-02.altare.node', port: 2022, username: 'team_demo.e5f6g7h8', url: 'sftp://eu-ams-02.altare.node:2022' },
        sandbox: false, git: { repo: 'demo/my-api-service', branch: 'main' }, imageApp: false, _power: 'running'
      }
    },
    snapshots: {
      configured: true, enabled: true, hourUtc: 3, lastRunAt: iso(600), pausedReason: null, limit: 20, used: 3,
      items: [
        { id: 'snap_1', name: 'Before apt upgrade', status: 'completed', sizeBytes: 1480000000, createdAt: iso(90), completedAt: iso(88), serverId: 'srv_sbx_01', serverName: 'ubuntu-dev-sandbox' },
        { id: 'snap_2', name: 'Snapshot · Auto daily', status: 'completed', sizeBytes: 1420000000, createdAt: iso(600), completedAt: iso(598), serverId: 'srv_sbx_01', serverName: 'ubuntu-dev-sandbox' },
        { id: 'snap_3', name: 'Clean Ubuntu base', status: 'completed', sizeBytes: 890000000, createdAt: iso(14400), completedAt: iso(14397), serverId: 'srv_sbx_01', serverName: 'ubuntu-dev-sandbox' }
      ]
    },
    backups: [
      { id: 'bkp_1', name: 'Before 1.2 release', status: 'completed', sizeBytes: 312000000, checksumSha256: '9f86d081884c7d659a2feaa0c55ad015', createdAt: iso(1500), completedAt: iso(1498), isLocked: false },
      { id: 'bkp_2', name: 'Golden backup', status: 'completed', sizeBytes: 280000000, checksumSha256: '4b227777d4dd1fc61c6f884f48641d02', createdAt: iso(7200), completedAt: iso(7197), isLocked: true }
    ],
    files: {
      '/': [
        { name: 'root', mode: 'drwx------', size: 4096, isFile: false, isSymlink: false, mime: 'inode/directory', modifiedAt: iso(30) },
        { name: 'etc', mode: 'drwxr-xr-x', size: 4096, isFile: false, isSymlink: false, mime: 'inode/directory', modifiedAt: iso(1200) },
        { name: 'app.env', mode: '-rw-r--r--', size: 128, isFile: true, isSymlink: false, mime: 'text/plain', modifiedAt: iso(55) },
        { name: 'README.md', mode: '-rw-r--r--', size: 245, isFile: true, isSymlink: false, mime: 'text/markdown', modifiedAt: iso(400) },
        { name: 'archive.tar.gz', mode: '-rw-r--r--', size: 184320, isFile: true, isSymlink: false, mime: 'application/gzip', modifiedAt: iso(250) }
      ],
      '/root': [
        { name: 'start.sh', mode: '-rwxr-xr-x', size: 112, isFile: true, isSymlink: false, mime: 'text/x-shellscript', modifiedAt: iso(40) },
        { name: 'notes.txt', mode: '-rw-r--r--', size: 74, isFile: true, isSymlink: false, mime: 'text/plain', modifiedAt: iso(15) }
      ],
      '/etc': [
        { name: 'hosts', mode: '-rw-r--r--', size: 96, isFile: true, isSymlink: false, mime: 'text/plain', modifiedAt: iso(43200) }
      ]
    },
    fileContents: {
      '/app.env': 'PORT=8080\nNODE_ENV=production\nLOG_LEVEL=info\n',
      '/README.md': '# Ubuntu Dev Sandbox\n\nУправляйте песочницей через Altare Manager!\n',
      '/root/start.sh': '#!/bin/sh\necho "Starting workspace..."\nexec tmux new-session -d -s app "python3 -m http.server 8080"\n',
      '/root/notes.txt': 'Не забыть сделать снепшот перед обновлением пакетов.\n',
      '/etc/hosts': '127.0.0.1 localhost\n::1 localhost\n'
    },
    startup: {
      server: { id: 'srv_sbx_01', name: 'ubuntu-dev-sandbox' },
      startup: '/bin/bash /root/start.sh',
      dockerImage: 'ghcr.io/altare/sandbox-ubuntu:24.04',
      dockerImages: { 'Ubuntu 24.04': 'ghcr.io/altare/sandbox-ubuntu:24.04', 'Ubuntu 26.04': 'ghcr.io/altare/sandbox-ubuntu:26.04', 'Debian 13': 'ghcr.io/altare/sandbox-debian:13' },
      environment: { TZ: 'Europe/Moscow', LANG: 'C.UTF-8' },
      variables: [
        { key: 'TZ', name: 'Timezone', description: 'Часовой пояс внутри контейнера.', value: 'Europe/Moscow', defaultValue: 'UTC', isEditable: true, rules: 'nullable|string|max:64' },
        { key: 'LANG', name: 'Locale', description: 'Системная локаль.', value: 'C.UTF-8', defaultValue: 'C.UTF-8', isEditable: true, rules: 'required|string|max:32' }
      ]
    },
    schedules: [
      {
        id: 12, name: 'Ежедневный перезапуск', cron: { minute: '0', hour: '4', dayOfMonth: '*', month: '*', dayOfWeek: '*' },
        isActive: true, isProcessing: false, lastRunAt: iso(1140), nextRunAt: iso(-300),
        tasks: [
          { id: 31, sequenceId: 1, action: 'command', payload: 'echo "Restarting in 1m"', timeOffset: 0, isQueued: false },
          { id: 32, sequenceId: 2, action: 'power', payload: 'restart', timeOffset: 60, isQueued: false }
        ]
      }
    ],
    jobs: [
      {
        id: 'job_1', name: 'nightly-report', schedule: '0 2 * * *', command: 'node scripts/report.js',
        timeoutSeconds: 3600, allowOverlap: false, enabled: true, nextRunAt: iso(-180), createdAt: iso(5000),
        running: [], lastRun: { id: 'run_1', startedAt: iso(1260), finishedAt: iso(1259), durationMs: 4120, exitCode: 0, status: 'ok', trigger: 'schedule' }
      }
    ],
    domains: {
      server: 'ubuntu-dev-sandbox', enabled: true, baseDomain: 'go.altare.global', edge: 'edge.go.altare.global', limit: 5, suggestion: 'ubuntu-dev',
      items: [
        { id: 'dom_1', hostname: 'ubuntu-dev.go.altare.global', label: 'ubuntu-dev', kind: 'https', app: 'web', allocationId: 813, port: 8080, target: '185.199.108.42:8080', url: 'https://ubuntu-dev.go.altare.global', connect: 'ubuntu-dev.go.altare.global', status: 'active', error: null, automatic: false, custom: false, verification: null, createdAt: iso(3000) }
      ],
      allocations: [
        { id: 812, ip: '185.199.108.42', port: 25506, notes: 'SSH', isPrimary: true, displayHost: '185.199.108.42', displayAddress: '185.199.108.42:25506' },
        { id: 813, ip: '185.199.108.42', port: 8080, notes: 'Web preview', isPrimary: false, displayHost: '185.199.108.42', displayAddress: '185.199.108.42:8080' }
      ]
    },
    env: [
      { id: 'env_1', name: 'SENTRY_DSN', value: 'https://example.invalid/123', production: true, preview: false, updatedAt: iso(2000) },
      { id: 'env_2', name: 'LOG_FORMAT', value: 'json', production: true, preview: true, updatedAt: iso(1500) }
    ],
    notifications: [
      { id: 'ntf_1', name: '#ops-alerts', kind: 'discord', events: ['deploy.failed', 'app.down', 'cron.failed'], lastError: null, lastSentAt: iso(600), createdAt: iso(8000), signed: false, functionId: null }
    ],
    activity: [
      { action: 'server:power (restart)', occurredAt: iso(45), actorUsername: 'alex', apiTokenName: 'Mobile Manager (Demo)' },
      { action: 'snapshot:create', occurredAt: iso(90), actorUsername: 'alex', apiTokenName: null },
      { action: 'file:write /app.env', occurredAt: iso(55), actorUsername: 'alex', apiTokenName: 'Mobile Manager (Demo)' }
    ],
    git: {
      repo: 'demo/my-api-service', repoUrl: 'https://github.com/demo/my-api-service', branch: 'main',
      runtime: 'node', runtimeName: 'Node.js',
      commit: { sha: '4f2a9c1e8b7d', short: '4f2a9c1', message: 'feat: add health endpoint', author: 'alex', at: iso(180), url: 'https://github.com/demo/my-api-service/commit/4f2a9c1' },
      settings: { branch: 'main', rootDir: '', runtime: 'node', version: '22', install: 'npm ci', build: 'npm run build', start: 'node dist/index.js', onPush: 'deploy', previews: 'pulls', healthPath: '/health', monitor: true, cacheStatic: true, env: { NODE_ENV: 'production' }, previewEnv: { NODE_ENV: 'staging' } },
      previews: { mode: 'pulls', limit: 5, items: [{ id: 'prv_1', branch: 'feat/ui', pr: { number: 12, title: 'Mobile tweaks' }, url: 'https://pr-12.go.altare.global', hostname: 'pr-12.go.altare.global', status: 'live', commit: { short: '9a1bc2d', message: 'Polish cards' }, lastDeployAt: iso(300) }] },
      uptime: { enabled: true, status: 'up' },
      deployments: [
        { id: 'dep_2', sha: '4f2a9c1e8b7d', short: '4f2a9c1', message: 'feat: add health endpoint', author: 'alex', branch: 'main', cause: 'manual', status: 'live', error: null, hot: false, createdAt: iso(180), finishedAt: iso(178) },
        { id: 'dep_1', sha: '9d0e7b2a1c3f', short: '9d0e7b2', message: 'fix: retry timeout', author: 'alex', branch: 'main', cause: 'push', status: 'superseded', error: null, hot: false, createdAt: iso(1900), finishedAt: iso(1898) }
      ]
    },
    logs: [
      { ts: iso(25), stream: 'system', text: 'App started on port 25610', process: 'altare' },
      { ts: iso(24), stream: 'stdout', text: 'Listening on http://0.0.0.0:25610', process: 'web' },
      { ts: iso(12), stream: 'stdout', text: 'GET /health 200 2ms', process: 'web' },
      { ts: iso(5), stream: 'stderr', text: 'WARN: slow query detected (142ms)', process: 'web' },
      { ts: iso(2), stream: 'stdout', text: 'POST /webhook 204 11ms', process: 'web' }
    ]
  };
}
let demoDb = makeDemoStore();

async function demoApi(path, method = 'GET', body = null) {
  await sleep(160);
  const url = new URL('https://demo.local' + path);
  const p = url.pathname;
  if (p === '/api-tokens/self') return demoDb.self;
  if (p.endsWith('/access')) return { role: 'api-token', roleName: 'API token', permissions: Object.keys(SCOPE_LABELS), serverIds: ['*'], dashboardSections: ['*'], appPermissions: {} };
  if (p.endsWith('/members')) return { items: [{ userId: 'u1', role: 'owner', roleName: 'Primary owner', username: 'alex', email: 'alex@example.com', isPrimaryOwner: true }] };
  if (p.endsWith('/audit')) return { items: [{ id: 'a1', action: 'server:power', actorUsername: 'alex', actorEmail: 'alex@example.com', ip: '198.51.100.7', createdAt: new Date().toISOString(), metadata: { via: 'api-token', apiTokenName: 'Mobile Manager (Demo)' } }], meta: { page: 1, pageSize: 20, total: 1, prevPage: null, nextPage: null } };
  if (p.endsWith('/servers') && method === 'GET') return { items: demoDb.servers };
  if (p.match(/\/tenants\/[^/]+\/snapshots$/) && method === 'GET') return { items: demoDb.snapshots.items };
  if (p.match(/\/tenants\/[^/]+\/env$/)) {
    if (method === 'GET') return { canManage: true, items: demoDb.env };
    if (method === 'PUT') {
      const idx = demoDb.env.findIndex(x => x.name === body.name);
      const item = { id: idx >= 0 ? demoDb.env[idx].id : 'env_' + Date.now(), name: body.name, value: body.value, production: body.production ?? true, preview: body.preview ?? true, updatedAt: new Date().toISOString() };
      if (idx >= 0) demoDb.env[idx] = item; else demoDb.env.push(item);
      return item;
    }
  }
  const envDel = p.match(/\/tenants\/[^/]+\/env\/([^/]+)$/);
  if (envDel && method === 'DELETE') { demoDb.env = demoDb.env.filter(x => x.id !== envDel[1]); return { ok: true }; }
  if (p.match(/\/tenants\/[^/]+\/notifications$/)) {
    if (method === 'GET') return { items: demoDb.notifications };
    if (method === 'POST') {
      const n = { id: 'ntf_' + Date.now(), name: body.name, kind: body.kind, events: body.events, lastError: null, lastSentAt: null, createdAt: new Date().toISOString(), signed: body.kind === 'webhook' };
      demoDb.notifications.push(n);
      return { notification: n, secret: body.kind === 'webhook' ? 'whsec_demo_' + Math.random().toString(36).slice(2, 12) : undefined };
    }
  }
  if (p.match(/\/notifications\/[^/]+\/test$/)) return { ok: true };
  if (p.match(/\/notifications\/[^/]+\/secret$/)) return { secret: 'whsec_rotated_' + Math.random().toString(36).slice(2, 12) };
  const ntfM = p.match(/\/notifications\/([^/]+)$/);
  if (ntfM) {
    if (method === 'DELETE') { demoDb.notifications = demoDb.notifications.filter(x => x.id !== ntfM[1]); return { ok: true }; }
    if (method === 'PATCH') {
      const item = demoDb.notifications.find(x => x.id === ntfM[1]);
      if (item) Object.assign(item, { name: body.name ?? item.name, events: body.events ?? item.events });
      return { notification: item };
    }
  }
  const sm = p.match(/\/servers\/([^/]+)(.*)$/);
  if (!sm) return { ok: true };
  const [, sid, rest] = sm;
  const det = demoDb.details[sid] || demoDb.details.srv_sbx_01;
  if (rest === '/details') return det;
  if (rest === '/power') {
    det._power = body.signal === 'stop' || body.signal === 'kill' ? 'stopped' : 'running';
    demoDb.activity.unshift({ action: `server:power (${body.signal})`, occurredAt: new Date().toISOString(), actorUsername: 'alex', apiTokenName: 'Mobile Manager (Demo)' });
    return { ok: true };
  }
  if (rest === '/settings') {
    if (method === 'PATCH') {
      if (body.name) { det.name = body.name; const s = demoDb.servers.find(x => x.id === sid); if (s) s.name = body.name; }
      if (body.description !== undefined) det.description = body.description;
    }
    return { id: det.id, name: det.name, description: det.description, sftp: det.sftp, node: det.node, createdAt: demoDb.servers.find(x => x.id === sid)?.createdAt };
  }
  if (rest === '/settings/reinstall') return { ok: true };
  if (rest === '/activity') return { items: demoDb.activity };
  if (rest === '/snapshots' && method === 'GET') return demoDb.snapshots;
  if (rest === '/snapshots' && method === 'POST') {
    const id = 'snap_' + Date.now();
    demoDb.snapshots.items.unshift({ id, name: body?.name || `Snapshot · ${new Date().toISOString().slice(0,19)}Z`, status: 'completed', sizeBytes: 1350000000, createdAt: new Date().toISOString(), completedAt: new Date().toISOString(), serverId: sid, serverName: det.name });
    demoDb.snapshots.used = demoDb.snapshots.items.length;
    return { id, ok: true };
  }
  const snM = rest.match(/^\/snapshots\/([^/]+)(\/.*)?$/);
  if (snM) {
    const [, snapId, sub] = snM;
    if (sub === '/restore') return { ok: true };
    if (sub === '/download') return { url: 'https://example.com/demo-snapshot.tar.gz' };
    if (method === 'DELETE') { demoDb.snapshots.items = demoDb.snapshots.items.filter(x => x.id !== snapId); demoDb.snapshots.used = demoDb.snapshots.items.length; return { ok: true }; }
  }
  if (rest === '/backups' && method === 'GET') return { items: demoDb.backups };
  if (rest === '/backups' && method === 'POST') {
    const b = { id: 'bkp_' + Date.now(), name: body?.name || 'Manual backup', status: 'completed', sizeBytes: 295000000, createdAt: new Date().toISOString(), completedAt: new Date().toISOString(), isLocked: false };
    demoDb.backups.unshift(b); return b;
  }
  if (rest === '/backups/delete' && method === 'POST') {
    const deleted = [], failed = [];
    for (const id of body.ids || []) {
      const b = demoDb.backups.find(x => x.id === id);
      if (!b) failed.push({ id, reason: 'not_found' });
      else if (b.isLocked) failed.push({ id, name: b.name, reason: 'locked' });
      else { demoDb.backups = demoDb.backups.filter(x => x.id !== id); deleted.push(id); }
    }
    return { deleted, failed };
  }
  const bkM = rest.match(/^\/backups\/([^/]+)(\/.*)?$/);
  if (bkM) {
    if (bkM[2] === '/download') return { url: 'https://example.com/demo-backup.tar.gz' };
    if (method === 'DELETE') { demoDb.backups = demoDb.backups.filter(x => x.id !== bkM[1]); return { ok: true }; }
  }
  if (rest === '/files') {
    const dir = url.searchParams.get('path') || '/';
    return { directory: dir, items: demoDb.files[dir] || [] };
  }
  if (rest === '/files/contents') {
    const fp = url.searchParams.get('path');
    return { path: fp, content: demoDb.fileContents[fp] ?? '' };
  }
  if (rest === '/files/write') {
    demoDb.fileContents[body.path] = body.content;
    const d = dirname(body.path), n = body.path.split('/').pop();
    demoDb.files[d] = demoDb.files[d] || [];
    const ex = demoDb.files[d].find(x => x.name === n);
    if (ex) { ex.size = body.content.length; ex.modifiedAt = new Date().toISOString(); }
    else demoDb.files[d].push({ name: n, mode: '-rw-r--r--', size: body.content.length, isFile: true, isSymlink: false, mime: 'text/plain', modifiedAt: new Date().toISOString() });
    return { ok: true };
  }
  if (rest === '/files/directories') {
    const d = body.path || '/';
    demoDb.files[d] = demoDb.files[d] || [];
    demoDb.files[d].unshift({ name: body.name, mode: 'drwxr-xr-x', size: 4096, isFile: false, isSymlink: false, mime: 'inode/directory', modifiedAt: new Date().toISOString() });
    demoDb.files[joinPath(d, body.name)] = [];
    return { ok: true };
  }
  if (rest === '/files/delete') {
    for (const fp of body.paths || []) {
      const d = dirname(fp), n = fp.split('/').pop();
      if (demoDb.files[d]) demoDb.files[d] = demoDb.files[d].filter(x => x.name !== n);
    }
    return { ok: true };
  }
  if (rest === '/files/rename') {
    const fd = dirname(body.from), fn = body.from.split('/').pop();
    const td = dirname(body.to), tn = body.to.split('/').pop();
    const item = (demoDb.files[fd] || []).find(x => x.name === fn);
    if (item) {
      demoDb.files[fd] = demoDb.files[fd].filter(x => x.name !== fn);
      demoDb.files[td] = demoDb.files[td] || [];
      demoDb.files[td].push({ ...item, name: tn });
      if (demoDb.fileContents[body.from] !== undefined) { demoDb.fileContents[body.to] = demoDb.fileContents[body.from]; delete demoDb.fileContents[body.from]; }
    }
    return { ok: true };
  }
  if (rest === '/files/copy') {
    const d = dirname(body.location), n = body.location.split('/').pop();
    const item = (demoDb.files[d] || []).find(x => x.name === n);
    if (item) demoDb.files[d].push({ ...item, name: n + '.copy' });
    return { ok: true };
  }
  if (rest === '/files/download') return { url: 'https://example.com/demo-file' };
  if (rest === '/files/archive') return { supported: true, url: 'https://example.com/archive.' + (body.format || 'zip'), name: 'archive.' + (body.format || 'zip') };
  if (rest === '/files/compress' || rest === '/files/decompress' || rest === '/files/pull') return { ok: true, directory: body.directory || body.root || '/', filename: body.filename || 'downloaded.bin' };
  if (rest === '/files/uploads/url') return { url: 'demo://upload' };
  if (rest === '/startup') {
    if (method === 'PATCH') {
      if (body.startup) demoDb.startup.startup = body.startup;
      if (body.dockerImage) demoDb.startup.dockerImage = body.dockerImage;
      if (body.environment) {
        Object.assign(demoDb.startup.environment, body.environment);
        demoDb.startup.variables.forEach(v => { if (body.environment[v.key] !== undefined) v.value = body.environment[v.key]; });
      }
    }
    return demoDb.startup;
  }
  if (rest === '/schedules' && method === 'GET') return { items: demoDb.schedules };
  if (rest === '/schedules' && method === 'POST') {
    const s = { id: Date.now(), name: body.name, cron: { minute: body.minute, hour: body.hour, dayOfMonth: body.day_of_month, month: body.month, dayOfWeek: body.day_of_week }, isActive: body.is_active ?? true, isProcessing: false, lastRunAt: null, nextRunAt: null, tasks: [] };
    demoDb.schedules.push(s); return s;
  }
  const schM = rest.match(/^\/schedules\/([^/]+)(\/.*)?$/);
  if (schM) {
    const s = demoDb.schedules.find(x => String(x.id) === schM[1]);
    if (!schM[2] && method === 'DELETE') { demoDb.schedules = demoDb.schedules.filter(x => String(x.id) !== schM[1]); return { ok: true }; }
    if (!schM[2] && method === 'PATCH' && s) {
      s.name = body.name; s.cron = { minute: body.minute, hour: body.hour, dayOfMonth: body.day_of_month, month: body.month, dayOfWeek: body.day_of_week }; s.isActive = body.is_active;
      return s;
    }
    if (schM[2] === '/run') return { ok: true };
    if (schM[2] === '/tasks' && method === 'POST' && s) {
      const t = { id: Date.now(), sequenceId: s.tasks.length + 1, action: body.action, payload: body.payload, timeOffset: body.time_offset || 0, isQueued: false };
      s.tasks.push(t); return t;
    }
    const tm = schM[2]?.match(/^\/tasks\/([^/]+)$/);
    if (tm && s && method === 'DELETE') { s.tasks = s.tasks.filter(x => String(x.id) !== tm[1]); return { ok: true }; }
  }
  if (rest === '/jobs' && method === 'GET') return { runner: 3, needsRestart: false, stale: false, max: 20, jobs: demoDb.jobs };
  if (rest === '/jobs' && method === 'POST') {
    const j = { id: 'job_' + Date.now(), ...body, enabled: true, running: [], lastRun: null, createdAt: new Date().toISOString() };
    demoDb.jobs.push(j); return j;
  }
  const jobM = rest.match(/^\/jobs\/([^/]+)(\/.*)?$/);
  if (jobM) {
    const j = demoDb.jobs.find(x => x.id === jobM[1]);
    if (!jobM[2] && method === 'DELETE') { demoDb.jobs = demoDb.jobs.filter(x => x.id !== jobM[1]); return { ok: true }; }
    if (!jobM[2] && method === 'PATCH' && j) { Object.assign(j, body); return j; }
    if (jobM[2] === '/run') return { ok: true };
    if (jobM[2] === '/runs') return { runs: j?.lastRun ? [j.lastRun] : [] };
    if (jobM[2]?.endsWith('/output')) return { output: 'Report generated: 142 events processed.\nExit code 0.\n' };
  }
  if (rest === '/logs') return { lines: demoDb.logs, next: null };
  if (rest === '/logs/info') return { retentionDays: 7, sizeBytes: 1245184 };
  if (rest === '/network/domains' && method === 'GET') return demoDb.domains;
  if (rest === '/network/domains/available') return { available: true, taken: false, reason: null, example: null };
  if (rest === '/network/domains' && method === 'POST') {
    const alloc = demoDb.domains.allocations.find(a => a.id === Number(body.allocationId)) || demoDb.domains.allocations[0];
    const d = { id: 'dom_' + Date.now(), hostname: body.custom ? body.label : `${body.label}.go.altare.global`, label: body.label, kind: body.kind || 'https', app: body.app || 'web', allocationId: alloc.id, port: alloc.port, target: alloc.displayAddress, url: `https://${body.custom ? body.label : body.label + '.go.altare.global'}`, connect: body.custom ? body.label : `${body.label}.go.altare.global`, status: body.custom ? 'verifying' : 'active', custom: !!body.custom, verification: body.custom ? [{ type: 'CNAME', name: body.label, value: 'edge.go.altare.global' }] : null, createdAt: new Date().toISOString() };
    demoDb.domains.items.push(d); return { domain: d };
  }
  const dmM = rest.match(/^\/network\/domains\/([^/]+)(\/.*)?$/);
  if (dmM) {
    if (dmM[2] === '/check') { const d = demoDb.domains.items.find(x => x.id === dmM[1]); if (d) d.status = 'active'; return { domain: d }; }
    if (method === 'DELETE') { demoDb.domains.items = demoDb.domains.items.filter(x => x.id !== dmM[1]); return { ok: true }; }
    if (method === 'PATCH') { const d = demoDb.domains.items.find(x => x.id === dmM[1]); if (d) Object.assign(d, body); return { domain: d }; }
  }
  if (rest === '/network/allocations' && method === 'GET') return { items: demoDb.domains.allocations, slots: { limit: 10, used: demoDb.domains.allocations.length } };
  if (rest === '/network/allocations' && method === 'POST') {
    demoDb.domains.allocations.push({ id: Date.now(), ip: '185.199.108.42', port: 25500 + Math.floor(Math.random() * 500), notes: null, isPrimary: false, displayHost: '185.199.108.42', displayAddress: '185.199.108.42:25999' });
    return { items: demoDb.domains.allocations };
  }
  const alM = rest.match(/^\/network\/allocations\/([^/]+)(\/.*)?$/);
  if (alM) {
    if (alM[2] === '/primary') { demoDb.domains.allocations.forEach(a => a.isPrimary = String(a.id) === alM[1]); return { ok: true }; }
    if (method === 'DELETE') { demoDb.domains.allocations = demoDb.domains.allocations.filter(a => String(a.id) !== alM[1]); return { ok: true }; }
  }
  if (rest === '/git' && method === 'GET') return demoDb.git;
  if (rest === '/git' && method === 'PATCH') { Object.assign(demoDb.git.settings, body); return { settings: demoDb.git.settings, deployed: true }; }
  if (rest === '/git/deploy') {
    const dep = { id: 'dep_' + Date.now(), sha: body.sha || 'a1b2c3d4e5f6', short: (body.sha || 'a1b2c3d').slice(0, 7), message: body.sha ? 'Rollback deploy' : `Deploy ${body.ref || 'main'}`, author: 'alex', branch: body.ref || 'main', cause: body.sha ? 'rollback' : 'manual', status: 'waiting', error: null, createdAt: new Date().toISOString() };
    demoDb.git.deployments.unshift(dep); return { deployment: dep, git: demoDb.git };
  }
  if (rest.match(/^\/git\/deployments\/[^/]+$/)) return { deployment: { status: 'live', error: null }, phase: 'live', log: 'npm ci\nadded 142 packages in 4s\nnpm run build\nBuild completed.\nHealth check /health -> 200 OK', done: true };
  if (rest === '/git/previews' && method === 'POST') {
    const prv = { id: 'prv_' + Date.now(), branch: body.branch, url: `https://${body.branch.replace(/[^a-z0-9]/gi,'-')}.go.altare.global`, status: 'creating', commit: { short: 'new1234' } };
    demoDb.git.previews.items.push(prv); return { preview: prv };
  }
  const prvM = rest.match(/^\/git\/previews\/([^/]+)(\/.*)?$/);
  if (prvM) {
    if (method === 'DELETE') { demoDb.git.previews.items = demoDb.git.previews.items.filter(x => x.id !== prvM[1]); return { ok: true, pending: false }; }
    return { ok: true };
  }
  return { ok: true };
}

/* ==================== API CLIENT ==================== */
class ApiError extends Error {
  constructor(message, { status = 0, code = null, retryAfter = null, isCors = false } = {}) {
    super(message);
    this.status = status; this.code = code; this.retryAfter = retryAfter; this.isCors = isCors;
  }
}

async function api(path, { method = 'GET', body = undefined, query = null, silent = false } = {}) {
  let fullPath = path;
  if (query) {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') qs.set(k, String(v)); });
    const s = qs.toString();
    if (s) fullPath += (fullPath.includes('?') ? '&' : '?') + s;
  }

  const started = performance.now();
  if (state.demo) {
    const data = await demoApi(fullPath, method, body);
    recordReq(method, fullPath, 200, Math.round(performance.now() - started));
    return data;
  }

  const token = TokenStore.getToken();
  if (!token) throw new ApiError('ALTARE_TOKEN не указан. Откройте «Настройки» или включите демо-режим.', { status: 0, code: 'NO_TOKEN' });

  const headers = { 'Authorization': `Bearer ${token}` };
  const opts = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(state.apiBase + fullPath, opts);
  } catch (err) {
    recordReq(method, fullPath, 0, Math.round(performance.now() - started), 'CORS/Network');
    const isDirect = state.apiBase.includes('console.altare.gg');
    const msg = isDirect
      ? 'Браузер заблокировал запрос (CORS) или нет сети. console.altare.gg/api разрешает прямые запросы только с собственного домена. Включите прокси в «Настройках» (там есть готовый код).'
      : `Ошибка сети при обращении к ${state.apiBase}. Проверьте адрес прокси и CORS-заголовки.`;
    if (!silent) toast(msg, 'error', 6500);
    throw new ApiError(msg, { status: 0, isCors: isDirect });
  }

  const rlRem = res.headers.get('X-RateLimit-Remaining');
  const rlLim = res.headers.get('X-RateLimit-Limit');
  const rlRes = res.headers.get('X-RateLimit-Reset');
  if (rlRem != null && rlLim != null) {
    state.rateLimit = { remaining: Number(rlRem), limit: Number(rlLim), reset: Number(rlRes || 0) };
    renderRatePill();
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  recordReq(method, fullPath, res.status, Math.round(performance.now() - started));

  if (!res.ok) {
    const code = data?.code || null;
    const retryAfter = res.headers.get('Retry-After');
    const friendly = (code && ERROR_TEXTS[code]) || data?.error || `Ошибка HTTP ${res.status}`;
    const err = new ApiError(retryAfter ? `${friendly} (повтор через ${retryAfter} с)` : friendly, { status: res.status, code, retryAfter });
    if (!silent) toast(err.message, res.status === 409 ? 'warning' : 'error', 5000);
    throw err;
  }
  return data;
}

function recordReq(method, path, status, ms, note = '') {
  state.reqLog.unshift({ ts: new Date().toISOString(), method, path, status, ms, note });
  if (state.reqLog.length > 40) state.reqLog.pop();
}

function teamPath(sub = '') {
  const tid = state.self?.team?.id;
  if (!tid) throw new ApiError('Сначала проверьте токен (team.id неизвестен).');
  return `/tenants/${encodeURIComponent(tid)}${sub}`;
}
function srvPath(sub = '') {
  const srv = currentServer();
  if (!srv) throw new ApiError('Не выбрана песочница/приложение.');
  return teamPath(`/servers/${encodeURIComponent(srv.id)}${sub}`);
}

function renderRatePill() {
  const el = $('#ratePill');
  if (state.demo) { el.textContent = 'DEMO'; return; }
  if (!state.rateLimit) { el.textContent = 'API —'; return; }
  el.textContent = `API ${state.rateLimit.remaining}/${state.rateLimit.limit}`;
}

/* ==================== BOOTSTRAP / CONNECTION ==================== */
async function connectAndLoad({ navigateAfter = false } = {}) {
  try {
    state.self = await api('/api-tokens/self', { silent: !state.tokenChecked });
    state.tokenChecked = true;
    $('#sidebarTeam').textContent = state.self.team?.name || 'Команда';
    const list = await api(teamPath('/servers'), { silent: true });
    state.servers = list?.items || [];
    if (!state.servers.find(s => s.id === state.serverId)) {
      state.serverId = state.servers[0]?.id || '';
      if (state.serverId) localStorage.setItem(LS_KEYS.lastServerId, state.serverId);
    }
    renderServerSelect();
    await loadServerDetails();
    if (navigateAfter && state.view === 'settings') navigate('overview');
    else renderCurrentView();
  } catch (e) {
    state.tokenChecked = true;
    renderServerSelect();
    if (e.code === 'NO_TOKEN') {
      state.view = 'settings';
      renderNavState();
    }
    renderCurrentView();
  }
}

async function loadServerDetails() {
  state.details = null;
  state.detailsError = null;
  const srv = currentServer();
  if (!srv) return;
  try {
    state.details = await api(srvPath('/details'), { silent: true });
  } catch (e) {
    state.detailsError = e;
  }
}

function renderServerSelect() {
  const sel = $('#serverSelect');
  if (!state.servers.length) {
    sel.innerHTML = `<option value="">${state.demo ? 'Нет приложений' : 'Подключите токен'}</option>`;
    return;
  }
  sel.innerHTML = state.servers.map(s => `<option value="${esc(s.id)}" ${s.id === state.serverId ? 'selected' : ''}>${esc(s.name)}${s.shortId ? ` · ${esc(s.shortId)}` : ''}</option>`).join('');
}

/* ==================== NAVIGATION ==================== */
const NAV_ITEMS = {
  overview: { label: 'Altare', icon: 'home' },
  snapshots: { label: 'Снепшоты', icon: 'camera' },
  files: { label: 'Файлы', icon: 'folder' },
  more: { label: 'Ещё', icon: 'grid' },
  schedules: { label: 'Задачи', icon: 'clock' },
  logs: { label: 'Логи API', icon: 'terminal' },
  startup: { label: 'Запуск и ENV', icon: 'sliders' },
  network: { label: 'Сеть', icon: 'globe' },
  deploys: { label: 'Деплои', icon: 'git' },
  team: { label: 'Команда', icon: 'users' },
  panel_monitor: { label: 'Панель', icon: 'activity' },
  panel_terminal: { label: 'Терминал', icon: 'terminal' },
  panel_vnc: { label: 'noVNC', icon: 'globe' },
  panel_fm: { label: 'Файлы', icon: 'folder' },
  panel_snippets: { label: 'Сниппеты', icon: 'copy' },
  panel_bot: { label: 'Боты', icon: 'cpu' },
  settings: { label: 'Настройки', icon: 'settings' }
};

function initNavLabels() {
  $$('.nav-item[data-nav]').forEach(btn => {
    const k = btn.dataset.nav;
    const it = NAV_ITEMS[k];
    if (it) btn.innerHTML = `${ico(it.icon)}<span>${esc(it.label)}</span>`;
    btn.onclick = () => navigate(k);
  });
  $$('.bnav-btn[data-nav]').forEach(btn => {
    const k = btn.dataset.nav;
    const it = NAV_ITEMS[k];
    if (it) btn.innerHTML = `${ico(it.icon)}<span>${esc(it.label)}</span>`;
    btn.onclick = () => navigate(k);
  });
  $('#chevIcon').innerHTML = ico('chevDown');
  $('#refreshBtn').innerHTML = ico('refresh');
  $('#topSettingsBtn').innerHTML = ico('settings');
  $('#topLockBtn').innerHTML = ico('lock');
  $('#sideLockBtn').innerHTML = ico('lock');
  updateThemeUi();
  updateLockButtons();
}

function updateThemeUi() {
  const th = document.documentElement.dataset.theme;
  $('#sideThemeBtn').innerHTML = `${ico(th === 'dark' ? 'sun' : 'moon')} ${th === 'dark' ? 'Светлая' : 'Тёмная'}`;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = th === 'dark' ? '#0b0d12' : '#f3f5fa';
}

function updateLockButtons() {
  const canLock = TokenStore.getMode() === 'encrypted' && TokenStore.hasEncrypted() && !!TokenStore.memToken && !state.demo;
  $('#topLockBtn').classList.toggle('hidden', !canLock);
  $('#sideLockBtn').classList.toggle('hidden', !canLock);
}

function isPanelView(v) { return String(v || '').startsWith('panel_'); }

function renderNavState() {
  const panelSubViews = ['panel_monitor', 'panel_terminal', 'panel_vnc', 'panel_fm', 'panel_snippets', 'panel_bot'];
  const moreViews = ['more', 'schedules', 'logs', 'startup', 'network', 'deploys', 'team'];
  $$('.nav-item[data-nav]').forEach(btn => btn.classList.toggle('active', btn.dataset.nav === state.view));
  $$('.bnav-btn[data-nav]').forEach(btn => {
    const k = btn.dataset.nav;
    const active = k === state.view
      || (k === 'panel_monitor' && panelSubViews.includes(state.view))
      || (k === 'more' && moreViews.includes(state.view));
    btn.classList.toggle('active', active);
  });
  $$('#panelSubbar [data-ptab]').forEach(btn => btn.classList.toggle('active', btn.dataset.ptab === state.panelTab));
  const mainWrap = $('.main-wrap');
  const pHost = $('#panelHost');
  if (isPanelView(state.view)) {
    mainWrap.classList.add('panel-active');
    pHost.classList.remove('hidden');
  } else {
    document.body.classList.remove('panel-fullscreen');
    applyImmersiveFullscreen(false);
    try { screen.orientation?.unlock?.(); } catch {}
    mainWrap.classList.remove('panel-active');
    pHost.classList.add('hidden');
  }
  $('#demoBanner').classList.toggle('hidden', !state.demo);
  renderRatePill();
  updateLockButtons();
  updatePanelBadge();
}

function stopLogPolling() {
  if (state.logPollTimer) { clearInterval(state.logPollTimer); state.logPollTimer = null; }
}

function navigate(view) {
  stopLogPolling();
  state.view = view;
  if (isPanelView(view)) state.panelTab = view.replace('panel_', '');
  renderNavState();
  renderCurrentView();
  if (!isPanelView(view)) window.scrollTo({ top: 0, behavior: 'instant' });
}

function renderCurrentView() {
  if (isPanelView(state.view)) {
    renderPanelOfflineState();
    if (state.panelConnected) {
      postToPanel({ type: 'altare:tab', tab: state.panelTab });
    } else if (!state.panelConnecting && TokenStore.getSshKey()) {
      connectPanelViaSsh({ tryDiscover: true, silent: true });
    }
    return;
  }
  const root = $('#viewRoot');
  if (state.view === 'settings') return renderSettings(root);
  if (state.view === 'more') return renderMore(root);
  if (!state.demo && !TokenStore.getToken()) {
    return root.innerHTML = `
      <div class="card">
        <div class="empty">
          ${ico('shield')}
          <div class="empty-title">Подключите ALTARE_TOKEN</div>
          <div style="max-width:360px">Введите токен команды в настройках (он может храниться зашифрованным AES-256-GCM) или посмотрите интерфейс в демо-режиме.</div>
          <div class="flex gap-2 flex-wrap" style="justify-content:center;margin-top:6px">
            <button class="btn btn-primary" id="goSettingsBtn">${ico('settings')}Настройки токена</button>
            <button class="btn" id="startDemoBtn">${ico('play')}Демо-режим</button>
          </div>
        </div>
      </div>`;
  }
  if (state.view === 'overview') return renderOverview(root);
  if (state.view === 'snapshots') return renderSnapshots(root);
  if (state.view === 'files') return renderFiles(root);
  if (state.view === 'startup') return renderStartup(root);
  if (state.view === 'schedules') return renderSchedules(root);
  if (state.view === 'logs') return renderLogs(root);
  if (state.view === 'network') return renderNetwork(root);
  if (state.view === 'deploys') return renderDeploys(root);
  if (state.view === 'team') return renderTeam(root);
}

/* ==================== VIEW: OVERVIEW ==================== */
async function renderOverview(root) {
  const srv = currentServer();
  if (!srv) {
    root.innerHTML = `<div class="card"><div class="empty">${ico('cpu')}<div class="empty-title">Нет доступных песочниц</div><div>Проверьте права токена или ограничения <span class="mono">serverIds</span> в настройках.</div><button class="btn btn-primary" onclick="location.reload()">Повторить</button></div></div>`;
    return;
  }
  const det = state.details;
  const isSandbox = !!det?.sandbox;
  const isGit = !!det?.git;
  const sshHost = det?.network?.primary?.host || (det?.ip ? det.ip.split(':')[0] : '');
  const sshPort = det?.network?.primary?.port || (det?.ip ? det.ip.split(':')[1] : '');
  const sshCmd = (isSandbox && sshHost && sshPort) ? `ssh root@${sshHost} -p ${sshPort}` : '';
  const canPower = hasScope('servers:power');

  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">${esc(det?.name || srv.name)}</h1>
        <div class="chips mt-1">
          ${isSandbox ? `<span class="badge badge-primary">Sandbox</span>` : ''}
          ${det?.imageApp ? `<span class="badge badge-info">Docker App</span>` : ''}
          ${isGit ? `<span class="badge badge-success">Git · ${esc(det.git.branch || 'main')}</span>` : ''}
          ${det?.location?.name ? `<span class="badge">${esc(det.location.name)}</span>` : ''}
          ${state.demo && det?._power ? `<span class="badge ${det._power === 'running' ? 'badge-success' : 'badge-warning'}">${det._power === 'running' ? 'Запущено' : 'Остановлено'}</span>` : ''}
          ${srv.shortId ? `<span class="badge mono">${esc(srv.shortId)}</span>` : ''}
        </div>
      </div>
      <div class="flex gap-1">
        <button class="btn btn-sm" id="btnRenameSrv" ${hasScope('servers:settings') ? '' : 'disabled'}>${ico('edit')}Изменить</button>
        <button class="btn btn-sm btn-danger" id="btnReinstallSrv" ${hasScope('servers:settings') ? '' : 'disabled'}>${ico('refresh')}Reinstall</button>
      </div>
    </div>

    ${state.detailsError?.status === 409 ? `<div class="alert alert-warning">${ico('alert')}<div>Приложение ещё создаётся или подготавливается (409). Повторите обновление через минуту.</div></div>` : ''}
    ${det?.description ? `<div class="card card-muted" style="padding:11px 14px">${esc(det.description)}</div>` : ''}

    <div class="card">
      <div class="card-title">
        <span class="card-title-left">${ico('zap')} Управление питанием</span>
        <span class="text-xs text-muted">${canPower ? 'servers:power' : 'нет доступа'}</span>
      </div>
      <div class="grid-4">
        <button class="power-btn start" data-signal="start" ${canPower ? '' : 'disabled'}>${ico('play')}<span>Включить</span></button>
        <button class="power-btn restart" data-signal="restart" ${canPower ? '' : 'disabled'}>${ico('refresh')}<span>Перезапуск</span></button>
        <button class="power-btn stop" data-signal="stop" ${canPower ? '' : 'disabled'}>${ico('stop')}<span>Выключить</span></button>
        <button class="power-btn kill" data-signal="kill" ${canPower ? '' : 'disabled'}>${ico('zap')}<span>Kill</span></button>
      </div>
      <div id="powerStatusBox" class="mt-2 hidden"></div>
    </div>

    <div class="stats-3">
      <div class="stat">
        <div class="stat-label">Память</div>
        <div class="stat-val">${fmtMb(srv.memoryMb)}</div>
        <div class="stat-sub">RAM</div>
      </div>
      <div class="stat">
        <div class="stat-label">Диск</div>
        <div class="stat-val">${fmtMb(srv.diskMb)}</div>
        <div class="stat-sub">Квота</div>
      </div>
      <div class="stat">
        <div class="stat-label">CPU</div>
        <div class="stat-val">${srv.cpuPercent != null ? (srv.cpuPercent / 100).toFixed(2).replace(/\.00$/, '') + ' vCPU' : '—'}</div>
        <div class="stat-sub">${srv.cpuPercent != null ? srv.cpuPercent + '%' : ''}</div>
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span class="card-title-left">${ico('globe')} Подключение и детали</span></div>
      <div class="kv-list">
        <div class="kv">
          <span class="kv-k">Основной адрес</span>
          <span class="kv-v mono">${det?.ip ? `${esc(det.ip)} <button class="copy-chip" data-copy="${esc(det.ip)}">${ico('copy')}</button>` : '—'}</span>
        </div>
        ${sshCmd ? `<div class="kv">
          <span class="kv-k">SSH</span>
          <span class="kv-v mono" style="font-size:11.5px">${esc(sshCmd)} <button class="copy-chip" data-copy="${esc(sshCmd)}">${ico('copy')}</button></span>
        </div>` : ''}
        ${det?.sftp?.host ? `<div class="kv">
          <span class="kv-k">SFTP</span>
          <span class="kv-v mono" style="font-size:11.5px">${esc(det.sftp.username)}@${esc(det.sftp.host)}:${esc(det.sftp.port)} <button class="copy-chip" data-copy="${esc(det.sftp.url || `sftp://${det.sftp.username}@${det.sftp.host}:${det.sftp.port}`)}">${ico('copy')}</button></span>
        </div>` : ''}
        <div class="kv">
          <span class="kv-k">Нода</span>
          <span class="kv-v">${esc(det?.node?.name || det?.node?.fqdn || '—')}</span>
        </div>
        <div class="kv">
          <span class="kv-k">ID</span>
          <span class="kv-v mono" style="font-size:11.5px">${esc(srv.id)} <button class="copy-chip" data-copy="${esc(srv.id)}">${ico('copy')}</button></span>
        </div>
        <div class="kv">
          <span class="kv-k">Создано</span>
          <span class="kv-v">${fmtDate(srv.createdAt)}</span>
        </div>
        ${srv.lastActivity ? `<div class="kv">
          <span class="kv-k">Посл. действие</span>
          <span class="kv-v">${esc(srv.lastActivity.action)} · ${fmtRel(srv.lastActivity.createdAt)}</span>
        </div>` : ''}
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span class="card-title-left">${ico('grid')} Разделы Altare API и панели</span></div>
      <div class="grid-3">
        <button class="btn" data-jump="snapshots">${ico('camera')}Снепшоты</button>
        <button class="btn" data-jump="files">${ico('folder')}Файлы API</button>
        <button class="btn" data-jump="schedules">${ico('clock')}Задачи</button>
        <button class="btn" data-jump="startup">${ico('sliders')}Запуск</button>
        <button class="btn" data-jump="network">${ico('globe')}Сеть</button>
        <button class="btn" data-jump="logs">${ico('terminal')}Логи API</button>
        <button class="btn" data-jump="deploys">${ico('git')}Деплои</button>
        <button class="btn" data-jump="team">${ico('users')}Команда</button>
        <button class="btn btn-info" data-jump="panel_terminal">${ico('terminal')}PTY Терминал</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span class="card-title-left">${ico('activity')} Последняя активность</span>
        <button class="btn btn-sm btn-ghost" id="reloadActBtn">${ico('refresh')}</button>
      </div>
      <div id="activityBox"><div class="flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка…</div></div>
    </div>
  `;

  $$('[data-copy]', root).forEach(b => b.onclick = () => copyText(b.dataset.copy));
  $$('[data-jump]', root).forEach(b => b.onclick = () => navigate(b.dataset.jump));
  $$('[data-signal]', root).forEach(btn => btn.onclick = () => sendPower(btn.dataset.signal));
  $('#btnRenameSrv').onclick = () => openRenameModal(srv, det);
  $('#btnReinstallSrv').onclick = () => handleReinstall(srv);
  $('#reloadActBtn').onclick = () => loadActivity();
  loadActivity();
}

async function sendPower(signal) {
  const names = { start: 'Включить', stop: 'Выключить', restart: 'Перезапустить', kill: 'Принудительно убить (KILL)' };
  if (signal === 'kill' || signal === 'stop') {
    const ok = await confirmAction({
      title: names[signal] + '?',
      message: signal === 'kill'
        ? 'Сигнал <strong>kill</strong> мгновенно остановит процессы без корректного завершения. Возможна потеря несохранённых данных.'
        : 'Остановка завершит все процессы внутри песочницы/приложения.',
      confirmText: signal === 'kill' ? 'Убить (Kill)' : 'Остановить',
      danger: signal === 'kill'
    });
    if (!ok) return;
  }
  try {
    const r = await api(srvPath('/power'), { method: 'POST', body: { signal } });
    const box = $('#powerStatusBox');
    if (r?.queued) {
      box.classList.remove('hidden');
      box.innerHTML = `<div class="alert alert-warning">${ico('clock')}<div>Запуск в очереди (позиция ${esc(r.position ?? '?')}): ${esc(r.reason || 'Ожидание ресурсов на ноде.')}</div></div>`;
      toast(`Поставлено в очередь (#${r.position})`, 'warning');
    } else {
      box.classList.add('hidden');
      toast(`Сигнал «${signal}» отправлен`, 'success');
    }
    if (state.demo) { await loadServerDetails(); renderOverview($('#viewRoot')); }
  } catch {}
}

async function loadActivity() {
  const box = $('#activityBox');
  if (!box) return;
  if (!hasScope('servers:activity')) { box.innerHTML = scopeWarning('servers:activity'); return; }
  try {
    const data = await api(srvPath('/activity'), { silent: true });
    const items = (data?.items || []).slice(0, 12);
    if (!items.length) { box.innerHTML = '<div class="text-muted text-sm">Пока нет записей активности.</div>'; return; }
    box.innerHTML = `<div class="list">${items.map(it => `
      <div class="row-item" style="padding:9px 11px">
        <div class="row-main">
          <div class="row-title mono" style="font-size:12.5px">${esc(it.action)}</div>
          <div class="row-meta">
            <span>${esc(it.actorUsername || 'Система')}</span>
            ${it.apiTokenName ? `<span class="badge badge-info">API: ${esc(it.apiTokenName)}</span>` : ''}
            <span>${fmtDate(it.occurredAt)}</span>
          </div>
        </div>
      </div>`).join('')}</div>`;
  } catch (e) {
    box.innerHTML = `<div class="text-muted text-sm">${esc(e.message)}</div>`;
  }
}

async function openRenameModal(srv, det) {
  let current = det;
  try { current = await api(srvPath('/settings'), { silent: true }); } catch {}
  openSheet({
    title: 'Настройки приложения',
    body: `
      <div class="field"><label class="label">Название</label><input class="input" id="rnName" value="${esc(current?.name || srv.name)}"></div>
      <div class="field"><label class="label">Описание</label><textarea class="textarea" id="rnDesc" style="font-family:var(--sans);min-height:80px">${esc(current?.description || '')}</textarea></div>
    `,
    foot: `<button class="btn" id="rnCancel">Отмена</button><button class="btn btn-primary" id="rnSave">Сохранить</button>`
  });
  $('#rnCancel').onclick = closeSheet;
  $('#rnSave').onclick = async () => {
    try {
      await api(srvPath('/settings'), { method: 'PATCH', body: { name: $('#rnName').value.trim(), description: $('#rnDesc').value.trim() } });
      toast('Настройки обновлены', 'success');
      closeSheet();
      await connectAndLoad();
    } catch {}
  };
}

async function handleReinstall(srv) {
  const ok = await confirmAction({
    title: `Переустановить «${srv.name}»?`,
    message: 'Reinstall заново выполнит установку шаблона (для песочницы заменит системные файлы, сохраняя /root и /home). <strong>Рекомендуется сначала сделать снепшот!</strong>',
    confirmText: 'Переустановить',
    danger: true
  });
  if (!ok) return;
  try {
    await api(srvPath('/settings/reinstall'), { method: 'POST' });
    toast('Переустановка запущена', 'success');
  } catch {}
}

/* ==================== VIEW: SNAPSHOTS & BACKUPS ==================== */
async function renderSnapshots(root) {
  root.innerHTML = `
    <div class="page-head">
      <div>
        <h1 class="page-title">Снепшоты и бэкапы</h1>
        <div class="page-sub">Для песочниц используются снепшоты. Восстановление требует остановки.</div>
      </div>
    </div>
    <div class="tabs">
      <button class="tab-btn ${state.snapTab === 'snapshots' ? 'active' : ''}" data-st="snapshots">Снепшоты</button>
      <button class="tab-btn ${state.snapTab === 'backups' ? 'active' : ''}" data-st="backups">Бэкапы</button>
      <button class="tab-btn ${state.snapTab === 'team' ? 'active' : ''}" data-st="team">Все в команде</button>
    </div>
    <div id="snapContent"><div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка…</div></div>
  `;
  $$('[data-st]', root).forEach(b => b.onclick = () => { state.snapTab = b.dataset.st; renderSnapshots(root); });
  const box = $('#snapContent');
  if (state.snapTab === 'snapshots') await loadSnapshotsTab(box);
  else if (state.snapTab === 'backups') await loadBackupsTab(box);
  else await loadTeamSnapshotsTab(box);
}

async function loadSnapshotsTab(box) {
  if (!hasScope('servers:snapshots')) { box.innerHTML = scopeWarning('servers:snapshots'); return; }
  try {
    const data = await api(srvPath('/snapshots'));
    const items = data?.items || [];
    const used = data?.used ?? items.length;
    const limit = data?.limit ?? 0;
    const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    box.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('camera')} Хранилище снепшотов команды</span>
          <button class="btn btn-sm btn-primary" id="takeSnapBtn" ${limit > 0 && used >= limit ? 'disabled' : ''}>${ico('plus')}Создать снепшот</button>
        </div>
        <div class="flex justify-between text-sm mb-1">
          <span>Использовано: <strong>${used}</strong>${limit ? ` из <strong>${limit}</strong>` : ''}</span>
          <span class="text-muted">${limit ? pct + '%' : ''}</span>
        </div>
        ${limit ? `<div class="progress ${pct >= 90 ? 'danger' : pct >= 70 ? 'warning' : ''}"><span style="width:${pct}%"></span></div>` : ''}
        <div class="chips mt-2">
          ${data?.configured
            ? `<span class="badge ${data.enabled ? 'badge-success' : 'badge-warning'}">Авто-снепшот: ${data.enabled ? `вкл. (${String(data.hourUtc ?? 0).padStart(2,'0')}:00 UTC)` : 'выкл.'}</span>`
            : `<span class="badge">Авто-снепшот не настроен</span>`}
          ${data?.lastRunAt ? `<span class="badge">Посл. авто: ${fmtRel(data.lastRunAt)}</span>` : ''}
          ${data?.pausedReason ? `<span class="badge badge-danger">${esc(data.pausedReason)}</span>` : ''}
        </div>
      </div>

      ${!items.length ? `<div class="card"><div class="empty">${ico('camera')}<div class="empty-title">Снепшотов пока нет</div><div>Создайте первый снимок состояния перед изменениями.</div></div></div>`
      : `<div class="list">${items.map(sn => `
        <div class="card" style="padding:13px">
          <div class="flex justify-between items-center gap-2">
            <div style="min-width:0">
              <div class="row-title">${esc(sn.name || sn.id)}</div>
              <div class="row-meta">
                <span class="badge ${sn.status === 'completed' ? 'badge-success' : 'badge-warning'}">${esc(sn.status || 'completed')}</span>
                <span>${fmtBytes(sn.sizeBytes)}</span>
                <span>${fmtDate(sn.createdAt)}</span>
              </div>
            </div>
          </div>
          <div class="flex gap-1 flex-wrap mt-2">
            <button class="btn btn-sm btn-warning" data-restore="${esc(sn.id)}" data-name="${esc(sn.name || sn.id)}">${ico('restore')}Восстановить</button>
            <button class="btn btn-sm" data-sndl="${esc(sn.id)}">${ico('download')}Скачать</button>
            <button class="btn btn-sm btn-danger" data-sndel="${esc(sn.id)}" data-name="${esc(sn.name || sn.id)}">${ico('trash')}Удалить</button>
          </div>
        </div>`).join('')}</div>`}
    `;

    $('#takeSnapBtn').onclick = () => {
      openSheet({
        title: 'Создать снепшот',
        body: `<div class="field"><label class="label">Название (необязательно)</label><input class="input" id="snapNameInp" placeholder="Например: before-upgrade"></div><div class="hint">Снимок выполняется в фоне (ответ 202) и учитывается в лимите команды.</div>`,
        foot: `<button class="btn" id="snCancel">Отмена</button><button class="btn btn-primary" id="snOk">Создать</button>`
      });
      $('#snCancel').onclick = closeSheet;
      $('#snOk').onclick = async () => {
        const name = $('#snapNameInp').value.trim();
        try {
          await api(srvPath('/snapshots'), { method: 'POST', body: name ? { name } : {} });
          toast('Создание снепшота запущено', 'success');
          closeSheet();
          await loadSnapshotsTab(box);
        } catch {}
      };
    };

    $$('[data-restore]', box).forEach(b => b.onclick = () => openRestoreSheet(b.dataset.restore, b.dataset.name, box));
    $$('[data-sndl]', box).forEach(b => b.onclick = async () => {
      try {
        const r = await api(srvPath(`/snapshots/${encodeURIComponent(b.dataset.sndl)}/download`), { method: 'POST' });
        if (r?.url) { triggerDownload(r.url); toast('Ссылка на скачивание открыта', 'success'); }
      } catch {}
    });
    $$('[data-sndel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: 'Удалить снепшот?', message: `Снепшот <strong>${esc(b.dataset.name)}</strong> будет удалён безвозвратно.`, confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(srvPath(`/snapshots/${encodeURIComponent(b.dataset.sndel)}`), { method: 'DELETE' }); toast('Снепшот удалён', 'success'); await loadSnapshotsTab(box); } catch {}
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-danger">${ico('alert')}<div>${esc(e.message)}</div></div>`;
  }
}

function openRestoreSheet(snapId, name, box, targetServerId = null, targetServerName = '', onDone = null) {
  const sBase = (sub) => targetServerId
    ? teamPath(`/servers/${encodeURIComponent(targetServerId)}${sub}`)
    : srvPath(sub);
  const label = targetServerName ? ` на <strong>${esc(targetServerName)}</strong>` : '';
  openSheet({
    title: 'Восстановить из снепшота',
    body: `
      <div class="alert alert-warning mb-2">${ico('alert')}<div>Восстановление <strong>${esc(name)}</strong>${label} заменит файлы и <strong>удалит всё</strong>, чего нет в снимке. Перед восстановлением приложение должно быть остановлено.</div></div>
      <label class="check-row"><input type="checkbox" id="rsAutoStop" checked><span>Автоматически остановить песочницу и повторять попытку при ответе 409 (до 60 сек)</span></label>
      <div id="rsProgress" class="mt-2 hidden"></div>
    `,
    foot: `<button class="btn" id="rsCancel">Отмена</button><button class="btn btn-danger-solid" id="rsGo">Восстановить</button>`
  });
  $('#rsCancel').onclick = closeSheet;
  $('#rsGo').onclick = async () => {
    const autoStop = $('#rsAutoStop').checked;
    const prog = $('#rsProgress');
    $('#rsGo').disabled = true;
    prog.classList.remove('hidden');
    try {
      if (autoStop && hasScope('servers:power')) {
        prog.innerHTML = `<div class="flex items-center gap-2 text-sm"><span class="spinner spinner-sm"></span> Отправка сигнала stop…</div>`;
        await api(sBase('/power'), { method: 'POST', body: { signal: 'stop' }, silent: true });
        await sleep(state.demo ? 400 : 3000);
      }
      const maxAttempts = autoStop ? 12 : 1;
      for (let i = 1; i <= maxAttempts; i++) {
        prog.innerHTML = `<div class="flex items-center gap-2 text-sm"><span class="spinner spinner-sm"></span> Попытка восстановления (${i}/${maxAttempts})…</div>`;
        try {
          await api(sBase(`/snapshots/${encodeURIComponent(snapId)}/restore`), { method: 'POST', silent: true });
          toast('Восстановление из снепшота запущено (202)!', 'success');
          closeSheet();
          if (onDone) await onDone();
          else if (box) await loadSnapshotsTab(box);
          return;
        } catch (err) {
          if (err.status === 409 && i < maxAttempts) {
            prog.innerHTML = `<div class="flex items-center gap-2 text-sm text-muted"><span class="spinner spinner-sm"></span> Сервер ещё останавливается (409), повтор через 5 с (${i}/${maxAttempts})…</div>`;
            await sleep(5000);
            continue;
          }
          throw err;
        }
      }
    } catch (e) {
      prog.innerHTML = `<div class="alert alert-danger">${ico('alert')}<div>${esc(e.message)}</div></div>`;
      $('#rsGo').disabled = false;
    }
  };
}

async function loadBackupsTab(box) {
  if (!hasScope('servers:backups')) { box.innerHTML = scopeWarning('servers:backups'); return; }
  try {
    const data = await api(srvPath('/backups'));
    const items = data?.items || [];
    const sel = state.backupSelected;
    [...sel].forEach(id => { if (!items.find(x => x.id === id)) sel.delete(id); });
    box.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('archive')} Бэкапы (${items.length}/3)</span>
          <div class="flex gap-1">
            ${sel.size ? `<button class="btn btn-sm btn-danger" id="bkpBatchDel">${ico('trash')}Удалить (${sel.size})</button>` : ''}
            <button class="btn btn-sm btn-primary" id="bkpCreateBtn" ${items.filter(x => x.status === 'completed').length >= 3 ? 'disabled' : ''}>${ico('plus')}Создать</button>
          </div>
        </div>
        <div class="card-muted">Хранится до 3 завершённых бэкапов на приложение. Восстановление бэкапа выполняется в веб-консоли Altare (песочницы используют снепшоты).</div>
      </div>
      ${!items.length ? `<div class="card"><div class="empty">${ico('archive')}<div class="empty-title">Нет бэкапов</div></div></div>`
      : `<div class="list">${items.map(b => `
        <div class="card" style="padding:13px">
          <div class="flex items-center gap-2">
            <input type="checkbox" class="bkp-chk" data-id="${esc(b.id)}" ${sel.has(b.id) ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--primary)">
            <div style="flex:1;min-width:0">
              <div class="row-title">${esc(b.name || b.id)} ${b.isLocked ? `<span class="badge badge-warning">${ico('lock')} Защищён</span>` : ''}</div>
              <div class="row-meta">
                <span class="badge ${b.status === 'completed' ? 'badge-success' : 'badge-warning'}">${esc(b.status)}</span>
                <span>${fmtBytes(b.sizeBytes)}</span>
                <span>${fmtDate(b.createdAt)}</span>
              </div>
            </div>
          </div>
          <div class="flex gap-1 flex-wrap mt-2">
            <button class="btn btn-sm" data-bkdl="${esc(b.id)}" ${b.status !== 'completed' ? 'disabled' : ''}>${ico('download')}Скачать</button>
            <button class="btn btn-sm btn-danger" data-bkdel="${esc(b.id)}" data-name="${esc(b.name || b.id)}" ${b.isLocked ? 'disabled' : ''}>${ico('trash')}Удалить</button>
          </div>
        </div>`).join('')}</div>`}
    `;
    $$('.bkp-chk', box).forEach(c => c.onchange = () => { if (c.checked) sel.add(c.dataset.id); else sel.delete(c.dataset.id); loadBackupsTab(box); });
    $('#bkpCreateBtn').onclick = () => {
      openSheet({
        title: 'Создать бэкап',
        body: `<div class="field"><label class="label">Название (необязательно)</label><input class="input" id="bkpName" placeholder="Nightly backup"></div>`,
        foot: `<button class="btn" id="bkC">Отмена</button><button class="btn btn-primary" id="bkO">Запустить</button>`
      });
      $('#bkC').onclick = closeSheet;
      $('#bkO').onclick = async () => {
        const name = $('#bkpName').value.trim();
        try { await api(srvPath('/backups'), { method: 'POST', body: name ? { name } : {} }); toast('Бэкап запущен (202)', 'success'); closeSheet(); await loadBackupsTab(box); } catch {}
      };
    };
    const bd = $('#bkpBatchDel');
    if (bd) bd.onclick = async () => {
      const ok = await confirmAction({ title: `Удалить ${sel.size} бэкапов?`, message: 'Защищённые (locked) бэкапы будут пропущены.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try {
        const r = await api(srvPath('/backups/delete'), { method: 'POST', body: { ids: [...sel] } });
        sel.clear();
        const delN = r?.deleted?.length || 0;
        const failN = r?.failed?.length || 0;
        toast(`Удалено: ${delN}${failN ? `, пропущено: ${failN}` : ''}`, failN ? 'warning' : 'success');
        await loadBackupsTab(box);
      } catch {}
    };
    $$('[data-bkdl]', box).forEach(b => b.onclick = async () => {
      try { const r = await api(srvPath(`/backups/${encodeURIComponent(b.dataset.bkdl)}/download`), { method: 'POST' }); if (r?.url) { triggerDownload(r.url); toast('Ссылка открыта', 'success'); } } catch {}
    });
    $$('[data-bkdel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: 'Удалить бэкап?', message: `Удалить <strong>${esc(b.dataset.name)}</strong>?`, confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(srvPath(`/backups/${encodeURIComponent(b.dataset.bkdel)}`), { method: 'DELETE' }); toast('Бэкап удалён', 'success'); await loadBackupsTab(box); } catch {}
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-danger">${ico('alert')}<div>${esc(e.message)}</div></div>`;
  }
}

async function loadTeamSnapshotsTab(box) {
  if (!hasScope('servers:snapshots')) { box.innerHTML = scopeWarning('servers:snapshots'); return; }
  try {
    const data = await api(teamPath('/snapshots'));
    const items = data?.items || [];
    const liveIds = new Set(state.servers.map(s => s.id));
    const hasDeleted = items.some(sn => !sn.serverId || !liveIds.has(sn.serverId));
    box.innerHTML = `
      ${hasDeleted ? `<div class="alert alert-info mb-2">${ico('info')}<div>Снепшоты <strong>живых</strong> приложений можно восстанавливать, скачивать и удалять прямо отсюда (через <span class="mono">/servers/{id}/snapshots/*</span>). Для снепшотов <strong>удалённых</strong> приложений у Altare API нет отдельных team-эндпоинтов — управлять ими можно только в веб-консоли.</div></div>` : ''}
      ${items.length ? `<div class="list">${items.map(sn => {
        const isLive = !!(sn.serverId && liveIds.has(sn.serverId));
        const sName = sn.serverName || (state.servers.find(s => s.id === sn.serverId)?.name) || sn.serverId || 'Удалённое приложение';
        return `
        <div class="card" style="padding:13px">
          <div class="row-title">${esc(sn.name || sn.id)}</div>
          <div class="row-meta mt-1">
            <span class="badge ${isLive ? 'badge-info' : 'badge-warning'}">${esc(sName)}${isLive ? '' : ' (удалено)'}</span>
            ${sn.status ? `<span class="badge ${sn.status === 'completed' ? 'badge-success' : 'badge-warning'}">${esc(sn.status)}</span>` : ''}
            <span>${fmtBytes(sn.sizeBytes)}</span>
            <span>${fmtDate(sn.createdAt)}</span>
          </div>
          ${isLive ? `
          <div class="flex gap-1 flex-wrap mt-2">
            <button class="btn btn-sm btn-warning" data-tm-restore="${esc(sn.id)}" data-sid="${esc(sn.serverId)}" data-sname="${esc(sName)}" data-name="${esc(sn.name || sn.id)}">${ico('restore')}Восстановить</button>
            <button class="btn btn-sm" data-tm-dl="${esc(sn.id)}" data-sid="${esc(sn.serverId)}">${ico('download')}Скачать</button>
            <button class="btn btn-sm btn-danger" data-tm-del="${esc(sn.id)}" data-sid="${esc(sn.serverId)}" data-name="${esc(sn.name || sn.id)}">${ico('trash')}Удалить</button>
            ${sn.serverId !== state.serverId ? `<button class="btn btn-sm btn-ghost" data-tm-open="${esc(sn.serverId)}">Открыть</button>` : ''}
          </div>` : `<div class="hint mt-2">Только просмотр: приложение удалено, удаление/скачивание — через консоль Altare.</div>`}
        </div>`;
      }).join('')}</div>` : `<div class="card"><div class="empty">${ico('camera')}<div class="empty-title">В команде нет снепшотов</div></div></div>`}
    `;

    $$('[data-tm-restore]', box).forEach(b => b.onclick = () => {
      openRestoreSheet(b.dataset.tmRestore, b.dataset.name, box, b.dataset.sid, b.dataset.sname, () => loadTeamSnapshotsTab(box));
    });
    $$('[data-tm-dl]', box).forEach(b => b.onclick = async () => {
      try {
        const r = await api(teamPath(`/servers/${encodeURIComponent(b.dataset.sid)}/snapshots/${encodeURIComponent(b.dataset.tmDl)}/download`), { method: 'POST' });
        if (r?.url) { triggerDownload(r.url); toast('Ссылка на скачивание открыта', 'success'); }
      } catch {}
    });
    $$('[data-tm-del]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: 'Удалить снепшот?', message: `Снепшот <strong>${esc(b.dataset.name)}</strong> будет удалён безвозвратно.`, confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try {
        await api(teamPath(`/servers/${encodeURIComponent(b.dataset.sid)}/snapshots/${encodeURIComponent(b.dataset.tmDel)}`), { method: 'DELETE' });
        toast('Снепшот удалён', 'success');
        await loadTeamSnapshotsTab(box);
      } catch {}
    });
    $$('[data-tm-open]', box).forEach(b => b.onclick = async () => {
      state.serverId = b.dataset.tmOpen;
      localStorage.setItem(LS_KEYS.lastServerId, state.serverId);
      state.snapTab = 'snapshots';
      renderServerSelect();
      await loadServerDetails();
      renderSnapshots($('#viewRoot'));
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-warning">${ico('alert')}<div>${esc(e.message)} (Для этого эндпоинта нужен токен со всеми приложениями.)</div></div>`;
  }
}

/* ==================== VIEW: FILES ==================== */
async function renderFiles(root) {
  if (!hasScope('servers:files')) {
    root.innerHTML = `<div class="page-head"><h1 class="page-title">Файлы</h1></div>${scopeWarning('servers:files')}`;
    return;
  }
  const parts = state.filePath.split('/').filter(Boolean);
  root.innerHTML = `
    <div class="page-head">
      <div><h1 class="page-title">Файлы</h1><div class="page-sub">Корень <span class="mono">/</span> внутри песочницы</div></div>
      <div class="flex gap-1 flex-wrap">
        <button class="btn btn-sm" id="flNewDir">${ico('folderPlus')}Папка</button>
        <button class="btn btn-sm" id="flNewFile">${ico('plus')}Файл</button>
        <button class="btn btn-sm" id="flUpload">${ico('upload')}Загрузить</button>
        <button class="btn btn-sm" id="flPull">${ico('link')}По URL</button>
      </div>
    </div>
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <div class="breadcrumbs" style="flex:1;min-width:200px">
        <button class="crumb" data-cd="/">/</button>
        ${parts.map((p, idx) => `<span class="text-dim">/</span><button class="crumb" data-cd="/${esc(parts.slice(0, idx + 1).join('/'))}">${esc(p)}</button>`).join('')}
      </div>
      <div class="flex gap-1">
        <button class="btn btn-sm ${state.fileMulti ? 'btn-primary' : ''}" id="flToggleMulti">Выбор</button>
        <button class="btn btn-sm" id="flRefresh">${ico('refresh')}</button>
      </div>
    </div>
    <div id="flBatchBar" class="${state.fileMulti && state.fileSelected.size ? '' : 'hidden'} card" style="padding:10px 12px">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="text-sm">Выбрано: <strong>${state.fileSelected.size}</strong></span>
        <div class="flex gap-1 flex-wrap">
          <button class="btn btn-sm" id="flCompress">${ico('archive')}Сжать</button>
          <button class="btn btn-sm" id="flArchiveDl">${ico('download')}Скачать ZIP</button>
          <button class="btn btn-sm btn-danger" id="flDelMulti">${ico('trash')}Удалить</button>
        </div>
      </div>
    </div>
    <div id="flList"><div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка…</div></div>
    <input type="file" id="flFileInput" multiple class="hidden">
  `;

  $$('[data-cd]', root).forEach(b => b.onclick = () => { state.filePath = b.dataset.cd; state.fileSelected.clear(); renderFiles(root); });
  $('#flRefresh').onclick = () => renderFiles(root);
  $('#flToggleMulti').onclick = () => { state.fileMulti = !state.fileMulti; if (!state.fileMulti) state.fileSelected.clear(); renderFiles(root); };
  $('#flNewDir').onclick = () => openNewDirSheet(root);
  $('#flNewFile').onclick = () => openFileEditor(joinPath(state.filePath, 'new-file.txt'), '', true, root);
  $('#flPull').onclick = () => openPullSheet(root);
  $('#flUpload').onclick = () => $('#flFileInput').click();
  $('#flFileInput').onchange = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    await uploadFiles(files, state.filePath);
    e.target.value = '';
    renderFiles(root);
  };
  const bComp = $('#flCompress'), bArch = $('#flArchiveDl'), bDel = $('#flDelMulti');
  if (bComp) bComp.onclick = async () => {
    try { await api(srvPath('/files/compress'), { method: 'POST', body: { root: state.filePath, files: [...state.fileSelected] } }); toast('Архив создан', 'success'); state.fileSelected.clear(); state.fileMulti = false; renderFiles(root); } catch {}
  };
  if (bArch) bArch.onclick = async () => {
    const paths = [...state.fileSelected].map(n => joinPath(state.filePath, n));
    try {
      let r = await api(srvPath('/files/archive'), { method: 'POST', body: { root: state.filePath, paths, format: 'zip' } });
      if (r && r.supported === false) r = await api(srvPath('/files/archive'), { method: 'POST', body: { root: state.filePath, paths, format: 'tar.gz' } });
      if (r?.url) { triggerDownload(r.url); toast('Архив готов к скачиванию', 'success'); }
      else toast('Нода не поддерживает архивирование', 'warning');
    } catch {}
  };
  if (bDel) bDel.onclick = async () => {
    const paths = [...state.fileSelected].map(n => joinPath(state.filePath, n));
    const ok = await confirmAction({ title: `Удалить ${paths.length} элементов?`, message: 'Папки удаляются вместе со всем содержимым.', confirmText: 'Удалить', danger: true });
    if (!ok) return;
    try { await api(srvPath('/files/delete'), { method: 'POST', body: { paths } }); toast('Удалено', 'success'); state.fileSelected.clear(); state.fileMulti = false; renderFiles(root); } catch {}
  };

  try {
    const data = await api(srvPath('/files'), { query: { path: state.filePath } });
    const items = (data?.items || []).slice().sort((a, b) => (a.isFile === b.isFile ? a.name.localeCompare(b.name) : a.isFile ? 1 : -1));
    state.fileItems = items;
    const listBox = $('#flList');
    if (!listBox) return;
    const parentRow = state.filePath !== '/' ? `
      <div class="row-item clickable" id="flParent">
        <div class="file-ico dir">${ico('chevLeft')}</div>
        <div class="row-main"><div class="row-title">..</div><div class="row-meta">Наверх</div></div>
      </div>` : '';
    if (!items.length && !parentRow) { listBox.innerHTML = `<div class="card"><div class="empty">${ico('folder')}<div class="empty-title">Папка пуста</div></div></div>`; return; }
    listBox.innerHTML = `<div class="list">${parentRow}${items.map((f, i) => `
      <div class="row-item clickable" data-fidx="${i}">
        ${state.fileMulti ? `<input type="checkbox" class="fl-chk" data-fname="${esc(f.name)}" ${state.fileSelected.has(f.name) ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--primary)">` : ''}
        <div class="file-ico ${f.isFile ? 'file' : 'dir'}">${ico(f.isFile ? 'file' : 'folder')}</div>
        <div class="row-main">
          <div class="row-title">${esc(f.name)}${f.isSymlink ? ' ↗' : ''}</div>
          <div class="row-meta">
            <span class="mono">${esc(f.mode || '')}</span>
            ${f.isFile ? `<span>${fmtBytes(f.size)}</span>` : '<span>Папка</span>'}
            <span>${fmtDate(f.modifiedAt)}</span>
          </div>
        </div>
        <button class="btn btn-icon" data-fmenu="${i}" aria-label="Действия">${ico('grid')}</button>
      </div>`).join('')}</div>`;

    const par = $('#flParent');
    if (par) par.onclick = () => { state.filePath = dirname(state.filePath); state.fileSelected.clear(); renderFiles(root); };
    $$('.fl-chk', listBox).forEach(c => c.onclick = (ev) => { ev.stopPropagation(); if (c.checked) state.fileSelected.add(c.dataset.fname); else state.fileSelected.delete(c.dataset.fname); renderFiles(root); });
    $$('[data-fmenu]', listBox).forEach(b => b.onclick = (ev) => { ev.stopPropagation(); openFileActions(items[Number(b.dataset.fmenu)], root); });
    $$('[data-fidx]', listBox).forEach(row => row.onclick = () => {
      const f = items[Number(row.dataset.fidx)];
      if (state.fileMulti) { if (state.fileSelected.has(f.name)) state.fileSelected.delete(f.name); else state.fileSelected.add(f.name); renderFiles(root); return; }
      if (!f.isFile) { state.filePath = joinPath(state.filePath, f.name); renderFiles(root); }
      else openFileActions(f, root);
    });
  } catch (e) {
    $('#flList').innerHTML = `<div class="alert alert-danger">${ico('alert')}<div>${esc(e.message)}</div></div>`;
  }
}

async function openFileActions(f, root) {
  const full = joinPath(state.filePath, f.name);
  const isArch = /\.(zip|tar|tar\.gz|tgz|gz|rar|7z)$/i.test(f.name);
  openSheet({
    title: f.name,
    body: `
      <div class="text-xs mono text-muted mb-2">${esc(full)} · ${f.isFile ? fmtBytes(f.size) : 'Папка'}</div>
      <div class="list">
        ${f.isFile ? `<button class="btn btn-block" id="faEdit">${ico('edit')}Открыть / редактировать текст</button>` : ''}
        ${f.isFile ? `<button class="btn btn-block" id="faDl">${ico('download')}Скачать файл</button>` : ''}
        ${isArch ? `<button class="btn btn-block" id="faUnzip">${ico('archive')}Распаковать здесь</button>` : ''}
        <button class="btn btn-block" id="faRename">${ico('edit')}Переименовать / переместить</button>
        ${f.isFile ? `<button class="btn btn-block" id="faCopy">${ico('copy')}Дублировать</button>` : ''}
        <button class="btn btn-block btn-danger" id="faDel">${ico('trash')}Удалить</button>
      </div>
    `
  });
  const ed = $('#faEdit');
  if (ed) ed.onclick = async () => {
    try { const r = await api(srvPath('/files/contents'), { query: { path: full } }); openFileEditor(full, r?.content ?? '', false, root); } catch {}
  };
  const dl = $('#faDl');
  if (dl) dl.onclick = async () => {
    try { const r = await api(srvPath('/files/download'), { query: { path: full } }); if (r?.url) { triggerDownload(r.url); toast('Ссылка открыта', 'success'); } } catch {}
  };
  const uz = $('#faUnzip');
  if (uz) uz.onclick = async () => {
    try { await api(srvPath('/files/decompress'), { method: 'POST', body: { root: state.filePath, file: f.name } }); toast('Архив распакован', 'success'); closeSheet(); renderFiles(root); } catch {}
  };
  $('#faRename').onclick = () => {
    openSheet({
      title: 'Переименовать / переместить',
      body: `<div class="field"><label class="label">Новый путь</label><input class="input mono" id="rnFileTo" value="${esc(full)}"></div>`,
      foot: `<button class="btn" id="rfC">Отмена</button><button class="btn btn-primary" id="rfO">Переместить</button>`
    });
    $('#rfC').onclick = closeSheet;
    $('#rfO').onclick = async () => {
      try { await api(srvPath('/files/rename'), { method: 'POST', body: { from: full, to: $('#rnFileTo').value.trim() } }); toast('Готово', 'success'); closeSheet(); renderFiles(root); } catch {}
    };
  };
  const cp = $('#faCopy');
  if (cp) cp.onclick = async () => {
    try { await api(srvPath('/files/copy'), { method: 'POST', body: { location: full } }); toast('Копия создана', 'success'); closeSheet(); renderFiles(root); } catch {}
  };
  $('#faDel').onclick = async () => {
    const ok = await confirmAction({ title: `Удалить «${f.name}»?`, message: f.isFile ? 'Файл будет удалён безвозвратно.' : 'Папка и всё её содержимое будут удалены.', confirmText: 'Удалить', danger: true });
    if (!ok) return;
    try { await api(srvPath('/files/delete'), { method: 'POST', body: { paths: [full] } }); toast('Удалено', 'success'); renderFiles(root); } catch {}
  };
}

function openFileEditor(path, content, isNew, root) {
  openSheet({
    title: isNew ? 'Новый файл' : path.split('/').pop(),
    wide: true,
    body: `
      <div class="field"><label class="label">Путь</label><input class="input mono" id="fePath" value="${esc(path)}"></div>
      <div class="field"><label class="label">Содержимое</label><textarea class="textarea" id="feContent" style="min-height:46vh">${esc(content)}</textarea></div>
    `,
    foot: `<button class="btn" id="feCancel">Отмена</button><button class="btn btn-primary" id="feSave">Сохранить</button>`
  });
  $('#feCancel').onclick = closeSheet;
  $('#feSave').onclick = async () => {
    try { await api(srvPath('/files/write'), { method: 'POST', body: { path: $('#fePath').value.trim(), content: $('#feContent').value } }); toast('Файл сохранён', 'success'); closeSheet(); renderFiles(root); } catch {}
  };
}

function openNewDirSheet(root) {
  openSheet({
    title: 'Новая папка',
    body: `<div class="field"><label class="label">Имя папки в ${esc(state.filePath)}</label><input class="input mono" id="ndName" placeholder="my-folder"></div>`,
    foot: `<button class="btn" id="ndC">Отмена</button><button class="btn btn-primary" id="ndO">Создать</button>`
  });
  $('#ndC').onclick = closeSheet;
  $('#ndO').onclick = async () => {
    const name = $('#ndName').value.trim(); if (!name) return;
    try { await api(srvPath('/files/directories'), { method: 'POST', body: { path: state.filePath, name } }); toast('Папка создана', 'success'); closeSheet(); renderFiles(root); } catch {}
  };
}

function openPullSheet(root) {
  openSheet({
    title: 'Скачать файл по URL в песочницу',
    body: `
      <div class="field"><label class="label">HTTP/HTTPS URL</label><input class="input mono" id="plUrl" placeholder="https://example.com/file.tar.gz"></div>
      <div class="field"><label class="label">Имя файла (необязательно)</label><input class="input mono" id="plName" placeholder="file.tar.gz"></div>
      <label class="check-row"><input type="checkbox" id="plOw"><span>Перезаписать, если файл уже существует</span></label>
    `,
    foot: `<button class="btn" id="plC">Отмена</button><button class="btn btn-primary" id="plO">Скачать</button>`
  });
  $('#plC').onclick = closeSheet;
  $('#plO').onclick = async () => {
    const url = $('#plUrl').value.trim(); if (!url) return;
    const body = { url, directory: state.filePath, overwrite: $('#plOw').checked };
    const fn = $('#plName').value.trim(); if (fn) body.filename = fn;
    try { await api(srvPath('/files/pull'), { method: 'POST', body }); toast('Загрузка на ноде запущена', 'success'); closeSheet(); renderFiles(root); } catch {}
  };
}

async function uploadFiles(files, directory) {
  try {
    const r = await api(srvPath('/files/uploads/url'), { method: 'POST', body: { directory } });
    if (state.demo) { toast(`Демо: загружено файлов — ${files.length}`, 'success'); return; }
    if (!r?.url) throw new Error('Не получен URL загрузки');
    const fd = new FormData();
    files.forEach(f => fd.append('files', f, f.name));
    const up = await fetch(r.url, { method: 'POST', body: fd });
    if (!up.ok) throw new Error(`Ошибка загрузки (${up.status})`);
    toast(`Загружено файлов: ${files.length}`, 'success');
  } catch (e) {
    toast('Ошибка загрузки: ' + e.message, 'error');
  }
}

/* ==================== VIEW: MORE HUB (Mobile) ==================== */
function renderMore(root) {
  const cards = [
    { id: 'schedules', ico: 'clock', title: 'Задачи и расписания', desc: 'Cron, задачи, запуск команд в песочнице и Jobs' },
    { id: 'logs', ico: 'terminal', title: 'Логи', desc: 'Фильтры, поиск, stdout/stderr и автообновление' },
    { id: 'startup', ico: 'sliders', title: 'Запуск и ENV', desc: 'Команда старта, образ, переменные шаблона и команды' },
    { id: 'network', ico: 'globe', title: 'Домены и порты', desc: 'go.altare.global, свои домены, DNS и аллокации' },
    { id: 'deploys', ico: 'git', title: 'Git Деплои', desc: 'Ветки, откат, настройки сборки и превью' },
    { id: 'team', ico: 'users', title: 'Команда и аудит', desc: 'Участники, журнал аудита, доступ и уведомления' }
  ];
  root.innerHTML = `
    <div class="page-head"><div><h1 class="page-title">Все возможности API</h1><div class="page-sub">Полное управление песочницей и командой Altare</div></div></div>
    <div class="hub-grid">
      ${cards.map(c => `<button class="hub-card" data-nav-go="${c.id}"><div class="hub-icon">${ico(c.ico)}</div><div class="hub-label">${esc(c.title)}</div><div class="hub-desc">${esc(c.desc)}</div></button>`).join('')}
    </div>
  `;
  $$('[data-nav-go]', root).forEach(b => b.onclick = () => navigate(b.dataset.navGo));
}

/* ==================== VIEW: STARTUP & ENV ==================== */
async function renderStartup(root) {
  root.innerHTML = `
    <div class="page-head"><div><h1 class="page-title">Запуск и переменные</h1><div class="page-sub">Параметры запуска песочницы и общие переменные команды</div></div></div>
    <div id="startupSec"></div>
    <div id="teamEnvSec" class="mt-1"></div>
  `;
  loadStartupSection($('#startupSec'));
  loadTeamEnvSection($('#teamEnvSec'));
}

async function loadStartupSection(box) {
  if (!hasScope('servers:startup')) { box.innerHTML = scopeWarning('servers:startup'); return; }
  box.innerHTML = `<div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка startup…</div>`;
  try {
    const data = await api(srvPath('/startup'), { silent: true });
    const imgs = data?.dockerImages ? Object.entries(data.dockerImages) : [];
    const vars = data?.variables || [];
    box.innerHTML = `
      <div class="card">
        <div class="card-title"><span class="card-title-left">${ico('sliders')} Параметры запуска (Beta)</span></div>
        <div class="field"><label class="label">Команда запуска</label><input class="input mono" id="stCmd" value="${esc(data?.startup || '')}"></div>
        ${imgs.length ? `<div class="field"><label class="label">Docker-образ</label><select class="select" id="stImg">${imgs.map(([label, img]) => `<option value="${esc(img)}" ${img === data.dockerImage ? 'selected' : ''}>${esc(label)} — ${esc(img)}</option>`).join('')}</select></div>` : ''}
        ${vars.length ? `<div class="mt-2">${vars.map(v => `
          <div class="field">
            <label class="label"><span>${esc(v.name || v.key)} <span class="mono text-dim">(${esc(v.key)})</span></span>${v.isEditable === false ? '<span class="badge">read-only</span>' : ''}</label>
            <input class="input mono st-var" data-key="${esc(v.key)}" value="${esc(v.value ?? '')}" ${v.isEditable === false ? 'disabled' : ''}>
            <div class="hint">${esc(v.description || '')}${v.rules ? ` · <span class="mono">${esc(v.rules)}</span>` : ''}</div>
          </div>`).join('')}</div>` : ''}
        <div class="flex justify-between items-center gap-2 flex-wrap mt-2">
          <span class="hint">Изменения вступают в силу при следующем запуске.</span>
          <button class="btn btn-primary" id="stSaveBtn">Сохранить startup</button>
        </div>
      </div>`;
    $('#stSaveBtn').onclick = async () => {
      const env = {};
      $$('.st-var:not(:disabled)', box).forEach(inp => env[inp.dataset.key] = inp.value);
      const body = { startup: $('#stCmd').value, environment: env };
      if ($('#stImg')) body.dockerImage = $('#stImg').value;
      try { await api(srvPath('/startup'), { method: 'PATCH', body }); toast('Параметры запуска сохранены', 'success'); loadStartupSection(box); } catch {}
    };
  } catch (e) {
    box.innerHTML = `<div class="card"><div class="card-title"><span class="card-title-left">${ico('sliders')} Параметры запуска</span></div><div class="text-muted text-sm">${esc(e.message)} (Для Git-приложений используйте раздел «Деплои».)</div></div>`;
  }
}

async function loadTeamEnvSection(box) {
  if (!hasScope('team:settings:view')) { box.innerHTML = scopeWarning('team:settings:view'); return; }
  box.innerHTML = `<div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка переменных команды…</div>`;
  try {
    const data = await api(teamPath('/env'), { silent: true });
    const items = data?.items || [];
    const canEdit = !!data?.canManage || hasScope('team:settings:manage');
    box.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('lock')} Переменные команды (${items.length}/100)</span>
          ${canEdit ? `<button class="btn btn-sm btn-primary" id="teAddBtn">${ico('plus')}Добавить</button>` : ''}
        </div>
        ${!items.length ? '<div class="text-muted text-sm">Переменных команды нет.</div>' : `<div class="list">${items.map(it => `
          <div class="row-item">
            <div class="row-main">
              <div class="row-title mono">${esc(it.name)}</div>
              <div class="row-meta">
                <span class="mono">${it.value != null ? esc(it.value.length > 32 ? it.value.slice(0, 32) + '…' : it.value) : '••• (нужен team:settings:manage)'}</span>
                ${it.production ? '<span class="badge badge-success">prod</span>' : ''}
                ${it.preview ? '<span class="badge badge-info">preview</span>' : ''}
              </div>
            </div>
            ${canEdit ? `<div class="row-actions">
              <button class="btn btn-sm btn-ghost" data-te-edit="${esc(it.id)}">${ico('edit')}</button>
              <button class="btn btn-sm btn-danger" data-te-del="${esc(it.id)}" data-name="${esc(it.name)}">${ico('trash')}</button>
            </div>` : ''}
          </div>`).join('')}</div>`}
      </div>`;
    const addBtn = $('#teAddBtn');
    if (addBtn) addBtn.onclick = () => openTeamEnvModal(null, box);
    $$('[data-te-edit]', box).forEach(b => b.onclick = () => openTeamEnvModal(items.find(x => x.id === b.dataset.teEdit), box));
    $$('[data-te-del]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: `Удалить ${b.dataset.name}?`, message: 'Переменная будет удалена из команды.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(teamPath(`/env/${encodeURIComponent(b.dataset.teDel)}`), { method: 'DELETE' }); toast('Удалено', 'success'); loadTeamEnvSection(box); } catch {}
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-warning">${ico('alert')}<div>${esc(e.message)}</div></div>`;
  }
}

function openTeamEnvModal(item, box) {
  openSheet({
    title: item ? 'Изменить переменную' : 'Новая переменная команды',
    body: `
      <div class="field"><label class="label">Имя</label><input class="input mono" id="teName" value="${esc(item?.name || '')}" ${item ? 'disabled' : ''} placeholder="SENTRY_DSN"></div>
      <div class="field"><label class="label">Значение</label><textarea class="textarea" id="teVal" placeholder="value">${esc(item?.value || '')}</textarea></div>
      <label class="check-row"><input type="checkbox" id="teProd" ${item ? (item.production ? 'checked' : '') : 'checked'}><span>Production</span></label>
      <label class="check-row"><input type="checkbox" id="tePrev" ${item ? (item.preview ? 'checked' : '') : 'checked'}><span>Preview</span></label>
    `,
    foot: `<button class="btn" id="teC">Отмена</button><button class="btn btn-primary" id="teS">Сохранить</button>`
  });
  $('#teC').onclick = closeSheet;
  $('#teS').onclick = async () => {
    try {
      await api(teamPath('/env'), { method: 'PUT', body: { name: $('#teName').value.trim(), value: $('#teVal').value, production: $('#teProd').checked, preview: $('#tePrev').checked } });
      toast('Переменная сохранена', 'success'); closeSheet(); loadTeamEnvSection(box);
    } catch {}
  };
}

/* ==================== VIEW: SCHEDULES & JOBS ==================== */
async function renderSchedules(root) {
  root.innerHTML = `
    <div class="page-head"><div><h1 class="page-title">Задачи и расписания</h1><div class="page-sub">Время всех расписаний указано в UTC</div></div></div>
    <div class="tabs">
      <button class="tab-btn ${state.schedTab === 'schedules' ? 'active' : ''}" data-sc="schedules">Расписания (Sandbox)</button>
      <button class="tab-btn ${state.schedTab === 'jobs' ? 'active' : ''}" data-sc="jobs">Jobs (Git Apps)</button>
    </div>
    <div id="schedBox"></div>
  `;
  $$('[data-sc]', root).forEach(b => b.onclick = () => { state.schedTab = b.dataset.sc; renderSchedules(root); });
  const box = $('#schedBox');
  if (state.schedTab === 'schedules') await loadSchedulesTab(box);
  else await loadJobsTab(box);
}

async function loadSchedulesTab(box) {
  if (!hasScope('servers:schedules')) { box.innerHTML = scopeWarning('servers:schedules'); return; }
  box.innerHTML = `<div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка…</div>`;
  try {
    const data = await api(srvPath('/schedules'), { silent: true });
    const items = data?.items || [];
    box.innerHTML = `
      <div class="card">
        <div class="card-title"><span class="card-title-left">${ico('terminal')} Отправить команду сейчас</span></div>
        <div class="card-muted mb-2">Токены не открывают интерактивную консоль, но по документации можно создать одноразовое расписание (cron <span class="mono">31 2</span>) и запустить его.</div>
        <div class="input-group">
          <input class="input mono" id="oneShotCmd" placeholder="uptime && df -h">
          <button class="btn btn-primary" id="oneShotBtn">${ico('play')}Выполнить</button>
        </div>
      </div>

      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('clock')} Расписания (${items.length})</span>
          <button class="btn btn-sm btn-primary" id="addSchedBtn">${ico('plus')}Создать</button>
        </div>
        ${!items.length ? '<div class="text-muted text-sm">Расписаний пока нет.</div>' : `<div class="list">${items.map(s => `
          <div class="card" style="background:var(--bg-elev);padding:12px">
            <div class="flex justify-between items-center gap-2">
              <div style="min-width:0">
                <div class="row-title">${esc(s.name)} ${s.isActive ? '<span class="badge badge-success">активно</span>' : '<span class="badge badge-warning">пауза</span>'}</div>
                <div class="row-meta mono">${esc(`${s.cron?.minute} ${s.cron?.hour} ${s.cron?.dayOfMonth} ${s.cron?.month} ${s.cron?.dayOfWeek}`)} UTC ${s.nextRunAt ? `· след. ${fmtDate(s.nextRunAt)}` : ''}</div>
              </div>
            </div>
            <div class="mt-2 list">
              ${(s.tasks || []).map(t => `<div class="row-item" style="padding:7px 10px;background:var(--bg-card)">
                <div class="row-main"><div class="text-sm"><strong>${esc(t.action)}</strong>: <span class="mono">${esc(t.payload || '')}</span></div><div class="text-xs text-muted">Задержка: ${t.timeOffset || 0} с</div></div>
                <button class="btn btn-sm btn-ghost text-danger" data-tdel="${esc(s.id)}:${esc(t.id)}">${ico('trash')}</button>
              </div>`).join('')}
            </div>
            <div class="flex gap-1 flex-wrap mt-2">
              <button class="btn btn-sm btn-success" data-srun="${esc(s.id)}" ${!s.isActive ? 'disabled' : ''}>${ico('play')}Запустить</button>
              <button class="btn btn-sm" data-tadd="${esc(s.id)}">${ico('plus')}Задача</button>
              <button class="btn btn-sm" data-sedit="${esc(s.id)}">${ico('edit')}</button>
              <button class="btn btn-sm btn-danger" data-sdel="${esc(s.id)}" data-name="${esc(s.name)}">${ico('trash')}</button>
            </div>
          </div>`).join('')}</div>`}
      </div>`;

    $('#oneShotBtn').onclick = async () => {
      const cmd = $('#oneShotCmd').value.trim(); if (!cmd) return;
      try {
        const sch = await api(srvPath('/schedules'), { method: 'POST', body: { name: 'altare-mgr-cmd-' + Date.now().toString(36), minute: '0', hour: '0', day_of_month: '31', month: '2', day_of_week: '*', is_active: true } });
        await api(srvPath(`/schedules/${encodeURIComponent(sch.id)}/tasks`), { method: 'POST', body: { action: 'command', payload: cmd, time_offset: 0 } });
        await api(srvPath(`/schedules/${encodeURIComponent(sch.id)}/run`), { method: 'POST' });
        toast('Команда отправлена на выполнение!', 'success');
        $('#oneShotCmd').value = '';
        await loadSchedulesTab(box);
      } catch {}
    };
    $('#addSchedBtn').onclick = () => openScheduleModal(null, box);
    $$('[data-sedit]', box).forEach(b => b.onclick = () => openScheduleModal(items.find(x => String(x.id) === b.dataset.sedit), box));
    $$('[data-srun]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/schedules/${encodeURIComponent(b.dataset.srun)}/run`), { method: 'POST' }); toast('Расписание запущено', 'success'); } catch {} });
    $$('[data-sdel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: `Удалить «${b.dataset.name}»?`, message: 'Расписание и все его задачи будут удалены.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(srvPath(`/schedules/${encodeURIComponent(b.dataset.sdel)}`), { method: 'DELETE' }); toast('Удалено', 'success'); await loadSchedulesTab(box); } catch {}
    });
    $$('[data-tadd]', box).forEach(b => b.onclick = () => openTaskModal(b.dataset.tadd, box));
    $$('[data-tdel]', box).forEach(b => b.onclick = async () => {
      const [sid, tid] = b.dataset.tdel.split(':');
      try { await api(srvPath(`/schedules/${encodeURIComponent(sid)}/tasks/${encodeURIComponent(tid)}`), { method: 'DELETE' }); toast('Задача удалена', 'success'); await loadSchedulesTab(box); } catch {}
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-warning">${ico('alert')}<div>${esc(e.message)}</div></div>`;
  }
}

function openScheduleModal(sch, box) {
  openSheet({
    title: sch ? 'Изменить расписание' : 'Новое расписание',
    body: `
      <div class="field"><label class="label">Название</label><input class="input" id="scName" value="${esc(sch?.name || '')}" placeholder="Nightly restart"></div>
      <div class="grid-3">
        <div class="field"><label class="label">Минута</label><input class="input mono" id="scMin" value="${esc(sch?.cron?.minute ?? '0')}"></div>
        <div class="field"><label class="label">Час (UTC)</label><input class="input mono" id="scHr" value="${esc(sch?.cron?.hour ?? '4')}"></div>
        <div class="field"><label class="label">День мес.</label><input class="input mono" id="scDom" value="${esc(sch?.cron?.dayOfMonth ?? '*')}"></div>
        <div class="field"><label class="label">Месяц</label><input class="input mono" id="scMon" value="${esc(sch?.cron?.month ?? '*')}"></div>
        <div class="field"><label class="label">День нед.</label><input class="input mono" id="scDow" value="${esc(sch?.cron?.dayOfWeek ?? '*')}"></div>
      </div>
      <label class="check-row"><input type="checkbox" id="scAct" ${sch ? (sch.isActive ? 'checked' : '') : 'checked'}><span>Активно</span></label>
    `,
    foot: `<button class="btn" id="scC">Отмена</button><button class="btn btn-primary" id="scS">Сохранить</button>`
  });
  $('#scC').onclick = closeSheet;
  $('#scS').onclick = async () => {
    const body = { name: $('#scName').value.trim(), minute: $('#scMin').value.trim(), hour: $('#scHr').value.trim(), day_of_month: $('#scDom').value.trim(), month: $('#scMon').value.trim(), day_of_week: $('#scDow').value.trim(), is_active: $('#scAct').checked };
    try {
      await api(sch ? srvPath(`/schedules/${encodeURIComponent(sch.id)}`) : srvPath('/schedules'), { method: sch ? 'PATCH' : 'POST', body });
      toast('Сохранено', 'success'); closeSheet(); await loadSchedulesTab(box);
    } catch {}
  };
}

function openTaskModal(schedId, box) {
  openSheet({
    title: 'Добавить задачу',
    body: `
      <div class="field"><label class="label">Действие</label><select class="select" id="tkAct"><option value="command">command — команда</option><option value="power">power — сигнал питания</option><option value="backup">backup — бэкап</option></select></div>
      <div class="field"><label class="label">Payload</label><input class="input mono" id="tkPay" placeholder="echo hello или restart"></div>
      <div class="field"><label class="label">Задержка (сек)</label><input class="input" type="number" id="tkOff" value="0" min="0"></div>
    `,
    foot: `<button class="btn" id="tkC">Отмена</button><button class="btn btn-primary" id="tkS">Добавить</button>`
  });
  $('#tkC').onclick = closeSheet;
  $('#tkS').onclick = async () => {
    try {
      await api(srvPath(`/schedules/${encodeURIComponent(schedId)}/tasks`), { method: 'POST', body: { action: $('#tkAct').value, payload: $('#tkPay').value, time_offset: Number($('#tkOff').value || 0) } });
      toast('Задача добавлена', 'success'); closeSheet(); await loadSchedulesTab(box);
    } catch {}
  };
}

async function loadJobsTab(box) {
  if (!hasScope('servers:view')) { box.innerHTML = scopeWarning('servers:view'); return; }
  box.innerHTML = `<div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка Jobs…</div>`;
  try {
    const data = await api(srvPath('/jobs'), { silent: true });
    const jobs = data?.jobs || [];
    box.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('clock')} Jobs (${jobs.length}/${data?.max || 20})</span>
          <button class="btn btn-sm btn-primary" id="addJobBtn" ${hasScope('servers:schedules') ? '' : 'disabled'}>${ico('plus')}Создать Job</button>
        </div>
        ${data?.needsRestart ? `<div class="alert alert-warning mb-2">${ico('alert')}<div>Перезапустите приложение, чтобы обновить runner для поддержки Jobs.</div></div>` : ''}
        ${!jobs.length ? '<div class="text-muted text-sm">Нет задач Jobs.</div>' : `<div class="list">${jobs.map(j => `
          <div class="card" style="background:var(--bg-elev);padding:12px">
            <div class="row-title">${esc(j.name)} <span class="badge ${j.enabled ? 'badge-success' : 'badge-warning'}">${j.enabled ? 'вкл.' : 'выкл.'}</span></div>
            <div class="row-meta mono">${esc(j.schedule)} · ${esc(j.command)}</div>
            ${j.lastRun ? `<div class="row-meta mt-1">Посл.: <span class="badge ${j.lastRun.status === 'ok' ? 'badge-success' : 'badge-danger'}">${esc(j.lastRun.status)}</span> ${j.lastRun.durationMs ?? 0} мс · ${fmtDate(j.lastRun.startedAt)}</div>` : ''}
            <div class="flex gap-1 flex-wrap mt-2">
              <button class="btn btn-sm btn-success" data-jrun="${esc(j.id)}">${ico('play')}Запустить</button>
              <button class="btn btn-sm" data-jruns="${esc(j.id)}" data-name="${esc(j.name)}">${ico('terminal')}История / вывод</button>
              <button class="btn btn-sm" data-jtog="${esc(j.id)}" data-en="${j.enabled ? '1' : '0'}">${j.enabled ? 'Выкл.' : 'Вкл.'}</button>
              <button class="btn btn-sm btn-danger" data-jdel="${esc(j.id)}">${ico('trash')}</button>
            </div>
          </div>`).join('')}</div>`}
      </div>`;
    $('#addJobBtn').onclick = () => {
      openSheet({
        title: 'Новый Job',
        body: `
          <div class="field"><label class="label">Имя (a-z, 0-9, дефис)</label><input class="input mono" id="jbName" placeholder="nightly-report"></div>
          <div class="field"><label class="label">Cron (UTC)</label><input class="input mono" id="jbCron" value="0 2 * * *"></div>
          <div class="field"><label class="label">Команда</label><input class="input mono" id="jbCmd" placeholder="node scripts/report.js"></div>
          <div class="field"><label class="label">Таймаут (сек)</label><input class="input" type="number" id="jbTo" value="3600" min="10" max="21600"></div>
          <label class="check-row"><input type="checkbox" id="jbOv"><span>Разрешить наложение запусков (allowOverlap)</span></label>
        `,
        foot: `<button class="btn" id="jbC">Отмена</button><button class="btn btn-primary" id="jbS">Создать</button>`
      });
      $('#jbC').onclick = closeSheet;
      $('#jbS').onclick = async () => {
        try { await api(srvPath('/jobs'), { method: 'POST', body: { name: $('#jbName').value.trim(), schedule: $('#jbCron').value.trim(), command: $('#jbCmd').value.trim(), timeoutSeconds: Number($('#jbTo').value || 3600), allowOverlap: $('#jbOv').checked } }); toast('Job создан', 'success'); closeSheet(); loadJobsTab(box); } catch {}
      };
    };
    $$('[data-jrun]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/jobs/${encodeURIComponent(b.dataset.jrun)}/run`), { method: 'POST' }); toast('Job запущен', 'success'); } catch {} });
    $$('[data-jtog]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/jobs/${encodeURIComponent(b.dataset.jtog)}`), { method: 'PATCH', body: { enabled: b.dataset.en !== '1' } }); loadJobsTab(box); } catch {} });
    $$('[data-jdel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: 'Удалить Job?', message: 'Задача будет удалена безвозвратно.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(srvPath(`/jobs/${encodeURIComponent(b.dataset.jdel)}`), { method: 'DELETE' }); loadJobsTab(box); } catch {}
    });
    $$('[data-jruns]', box).forEach(b => b.onclick = async () => {
      try {
        const r = await api(srvPath(`/jobs/${encodeURIComponent(b.dataset.jruns)}/runs`));
        const runs = r?.runs || [];
        openSheet({
          title: `Запуски: ${b.dataset.name}`,
          wide: true,
          body: runs.length ? `<div class="list">${runs.map(rn => `
            <div class="row-item">
              <div class="row-main">
                <div class="row-title"><span class="badge ${rn.status === 'ok' ? 'badge-success' : 'badge-danger'}">${esc(rn.status)}</span> exit ${esc(rn.exitCode ?? '?')} · ${rn.durationMs ?? 0} мс</div>
                <div class="row-meta">${fmtDate(rn.startedAt)} · ${esc(rn.trigger)}</div>
              </div>
              <button class="btn btn-sm" data-out="${esc(rn.id)}">Вывод</button>
            </div>`).join('')}</div><div id="jobOutBox" class="mt-2"></div>` : '<div class="text-muted">Запусков ещё не было.</div>'
        });
        $$('[data-out]').forEach(ob => ob.onclick = async () => {
          try { const o = await api(srvPath(`/jobs/${encodeURIComponent(b.dataset.jruns)}/runs/${encodeURIComponent(ob.dataset.out)}/output`)); $('#jobOutBox').innerHTML = `<pre class="code-box">${esc(o?.output || '(пусто)')}</pre>`; } catch {}
        });
      } catch {}
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-info">${ico('info')}<div>${esc(e.message)} (Jobs доступны только для Git-приложений.)</div></div>`;
  }
}

/* ==================== VIEW: LOGS ==================== */
async function renderLogs(root) {
  if (!hasScope('servers:console')) {
    root.innerHTML = `<div class="page-head"><h1 class="page-title">Логи</h1></div>${scopeWarning('servers:console')}`;
    return;
  }
  const f = state.logFilters;
  root.innerHTML = `
    <div class="page-head">
      <div><h1 class="page-title">Логи</h1><div class="page-sub" id="logInfoSub">Загрузка сведений…</div></div>
      <div class="flex gap-1">
        <label class="btn btn-sm" style="gap:6px"><input type="checkbox" id="logPollChk" style="accent-color:var(--primary)">Авто 5с</label>
        <button class="btn btn-sm btn-primary" id="logLoadBtn">${ico('refresh')}Обновить</button>
      </div>
    </div>
    ${state.details?.sandbox ? `<div class="alert alert-info">${ico('info')}<div>Песочницы на шаблонах обычно не сохраняют журналы через Logs API — их файлы логов можно читать в разделе <button class="btn btn-sm" id="jumpFilesBtn" style="margin-left:4px">Файлы</button></div></div>` : ''}
    <div class="card" style="padding:12px">
      <div class="grid-3">
        <input class="input" id="logQ" placeholder="Поиск (q)..." value="${esc(f.q)}">
        <select class="select" id="logStream">
          <option value="all" ${f.stream === 'all' ? 'selected' : ''}>Все потоки</option>
          <option value="stdout" ${f.stream === 'stdout' ? 'selected' : ''}>stdout</option>
          <option value="stderr" ${f.stream === 'stderr' ? 'selected' : ''}>stderr</option>
        </select>
        <input class="input mono" id="logProc" placeholder="process (web, altare…)" value="${esc(f.process)}">
      </div>
    </div>
    <div class="log-box" id="logBox"><div class="text-muted">Загрузка…</div></div>
    <div class="flex justify-center">
      <button class="btn btn-sm hidden" id="logMoreBtn">Загрузить более старые</button>
    </div>
  `;
  const jf = $('#jumpFilesBtn'); if (jf) jf.onclick = () => navigate('files');
  const applyFilters = () => { f.q = $('#logQ').value.trim(); f.stream = $('#logStream').value; f.process = $('#logProc').value.trim(); };
  $('#logLoadBtn').onclick = () => { applyFilters(); fetchLogs(true); };
  $('#logMoreBtn').onclick = () => { applyFilters(); fetchLogs(false); };
  $('#logPollChk').onchange = (e) => {
    stopLogPolling();
    if (e.target.checked) state.logPollTimer = setInterval(() => pollNewLogs(), 5000);
  };
  api(srvPath('/logs/info'), { silent: true }).then(info => {
    const el = $('#logInfoSub');
    if (el) el.textContent = info?.retentionDays ? `Хранение: ${info.retentionDays} дн. · ${fmtBytes(info.sizeBytes)}` : 'Журнал приложения';
  }).catch(() => { const el = $('#logInfoSub'); if (el) el.textContent = 'Журнал приложения'; });
  await fetchLogs(true);
}

async function fetchLogs(reset) {
  const f = state.logFilters;
  const query = { stream: f.stream, q: f.q, process: f.process, limit: f.limit };
  if (!reset && state.logNext) query.before = state.logNext;
  try {
    const r = await api(srvPath('/logs'), { query, silent: true });
    const lines = r?.lines || [];
    state.logLines = reset ? lines : [...lines, ...state.logLines];
    state.logNext = r?.next || null;
    drawLogLines();
  } catch (e) {
    const b = $('#logBox'); if (b) b.innerHTML = `<div class="text-danger">${esc(e.message)}</div>`;
  }
}
async function pollNewLogs() {
  if (state.view !== 'logs') return stopLogPolling();
  const lastTs = state.logLines[state.logLines.length - 1]?.ts;
  const f = state.logFilters;
  try {
    const r = await api(srvPath('/logs'), { query: { stream: f.stream, q: f.q, process: f.process, since: lastTs, limit: 100 }, silent: true });
    const fresh = (r?.lines || []).filter(l => !lastTs || l.ts > lastTs);
    if (fresh.length) { state.logLines.push(...fresh); drawLogLines(); }
  } catch {}
}
function drawLogLines() {
  const b = $('#logBox'); if (!b) return;
  if (!state.logLines.length) b.innerHTML = '<div class="text-muted">Строк не найдено.</div>';
  else b.innerHTML = state.logLines.map(l => `<div class="log-line ${esc(l.stream || '')}"><span class="log-ts">${esc(fmtShortTime(l.ts))}</span><span class="log-text">${esc(l.text)}</span></div>`).join('');
  const mb = $('#logMoreBtn'); if (mb) mb.classList.toggle('hidden', !state.logNext);
}

/* ==================== VIEW: NETWORK (DOMAINS & PORTS) ==================== */
async function renderNetwork(root) {
  if (!hasScope('servers:network')) {
    root.innerHTML = `<div class="page-head"><h1 class="page-title">Домены и порты</h1></div>${scopeWarning('servers:network')}`;
    return;
  }
  root.innerHTML = `<div class="page-head"><h1 class="page-title">Домены и порты</h1></div><div id="netBox"><div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка…</div></div>`;
  const box = $('#netBox');
  try {
    const [domData, allocData] = await Promise.all([
      api(srvPath('/network/domains')),
      api(srvPath('/network/allocations'), { silent: true }).catch(() => null)
    ]);
    const domains = domData?.items || [];
    const allocs = allocData?.items || domData?.allocations || [];
    const slotsLimit = allocData?.slots?.limit;
    box.innerHTML = `
      <div class="card mb-2">
        <div class="card-title">
          <span class="card-title-left">${ico('globe')} Домены (${domains.length}/${domData?.limit || 5})</span>
          <button class="btn btn-sm btn-primary" id="addDomBtn">${ico('plus')}Добавить</button>
        </div>
        ${!domains.length ? '<div class="text-muted text-sm">Доменов пока нет.</div>' : `<div class="list">${domains.map(d => `
          <div class="card" style="background:var(--bg-elev);padding:12px">
            <div class="flex justify-between items-center gap-2">
              <div style="min-width:0">
                <div class="row-title mono">${esc(d.hostname)}</div>
                <div class="row-meta">
                  <span class="badge ${d.status === 'active' ? 'badge-success' : d.status === 'error' ? 'badge-danger' : 'badge-warning'}">${esc(d.status)}</span>
                  <span class="badge">${esc(d.kind)}</span>
                  <span>→ :${esc(d.port)}</span>
                  ${d.custom ? '<span class="badge badge-info">custom</span>' : ''}
                </div>
              </div>
              <button class="copy-chip" data-copy="${esc(d.connect || d.hostname)}">${ico('copy')}</button>
            </div>
            ${d.verification ? `<div class="code-box mt-2 text-xs">DNS проверка:\n${esc(JSON.stringify(d.verification, null, 2))}</div>` : ''}
            <div class="flex gap-1 flex-wrap mt-2">
              ${d.custom ? `<button class="btn btn-sm btn-info" data-dchk="${esc(d.id)}">Проверить DNS</button>` : ''}
              <button class="btn btn-sm" data-dedit="${esc(d.id)}">${ico('edit')}Изменить</button>
              <button class="btn btn-sm btn-danger" data-ddel="${esc(d.id)}" data-name="${esc(d.hostname)}">${ico('trash')}</button>
            </div>
          </div>`).join('')}</div>`}
      </div>

      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('link')} Порты / Allocations (${allocs.length}${slotsLimit ? '/' + slotsLimit : ''})</span>
          <button class="btn btn-sm btn-primary" id="addAllocBtn">${ico('plus')}Добавить порт</button>
        </div>
        ${!allocs.length ? '<div class="text-muted text-sm">Порты не найдены.</div>' : `<div class="list">${allocs.map(a => `
          <div class="row-item">
            <div class="row-main">
              <div class="row-title mono">${esc(a.displayAddress || `${a.ip}:${a.port}`)} ${a.isPrimary ? '<span class="badge badge-primary">Primary</span>' : ''}</div>
              <div class="row-meta">${a.notes ? esc(a.notes) : `ID: ${esc(a.id)}`}</div>
            </div>
            <div class="row-actions">
              <button class="copy-chip" data-copy="${esc(a.displayAddress || `${a.ip}:${a.port}`)}">${ico('copy')}</button>
              ${!a.isPrimary ? `<button class="btn btn-sm" data-aprim="${esc(a.id)}">Primary</button><button class="btn btn-sm btn-danger" data-adel="${esc(a.id)}">${ico('trash')}</button>` : ''}
            </div>
          </div>`).join('')}</div>`}
      </div>`;

    $$('[data-copy]', box).forEach(b => b.onclick = () => copyText(b.dataset.copy));
    $('#addDomBtn').onclick = () => openDomainModal(null, domData, allocs, root);
    $$('[data-dedit]', box).forEach(b => b.onclick = () => openDomainModal(domains.find(x => x.id === b.dataset.dedit), domData, allocs, root));
    $$('[data-dchk]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/network/domains/${encodeURIComponent(b.dataset.dchk)}/check`), { method: 'POST' }); toast('DNS проверен', 'success'); renderNetwork(root); } catch {} });
    $$('[data-ddel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: `Удалить ${b.dataset.name}?`, message: 'Домен перестанет указывать на приложение.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(srvPath(`/network/domains/${encodeURIComponent(b.dataset.ddel)}`), { method: 'DELETE' }); toast('Домен удалён', 'success'); renderNetwork(root); } catch {}
    });
    $('#addAllocBtn').onclick = async () => { try { await api(srvPath('/network/allocations'), { method: 'POST' }); toast('Порт добавлен', 'success'); renderNetwork(root); } catch {} };
    $$('[data-aprim]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/network/allocations/${encodeURIComponent(b.dataset.aprim)}/primary`), { method: 'POST' }); toast('Основной порт изменён', 'success'); renderNetwork(root); } catch {} });
    $$('[data-adel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: 'Удалить порт?', message: 'Порт будет освобождён.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(srvPath(`/network/allocations/${encodeURIComponent(b.dataset.adel)}`), { method: 'DELETE' }); toast('Порт удалён', 'success'); renderNetwork(root); } catch {}
    });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-danger">${ico('alert')}<div>${esc(e.message)}</div></div>`;
  }
}

function openDomainModal(dom, domData, allocs, root) {
  openSheet({
    title: dom ? 'Изменить домен' : 'Добавить домен',
    body: `
      ${!dom ? `
        <label class="check-row mb-2"><input type="checkbox" id="dmCustom"><span>Свой домен (custom hostname)</span></label>
        <div class="field"><label class="label">Имя (${esc(domData?.baseDomain || 'go.altare.global')}) или свой домен</label><div class="input-group"><input class="input mono" id="dmLabel" value="${esc(domData?.suggestion || '')}"><button class="btn btn-sm" id="dmAvailBtn">Проверить</button></div><div class="hint" id="dmAvailMsg"></div></div>
      ` : `<div class="text-sm mono mb-2">${esc(dom.hostname)}</div>`}
      <div class="field"><label class="label">Тип (kind)</label><select class="select" id="dmKind"><option value="https" ${(dom?.kind || 'https') === 'https' ? 'selected' : ''}>https</option><option value="a" ${dom?.kind === 'a' ? 'selected' : ''}>a</option><option value="srv" ${dom?.kind === 'srv' ? 'selected' : ''}>srv</option></select></div>
      <div class="field"><label class="label">Назначение (app)</label><select class="select" id="dmApp"><option value="web">web</option><option value="ssh">ssh</option><option value="minecraft-java">minecraft-java</option><option value="minecraft-bedrock">minecraft-bedrock</option><option value="other">other</option></select></div>
      <div class="field"><label class="label">Порт (allocationId)</label><select class="select" id="dmAlloc">${allocs.map(a => `<option value="${esc(a.id)}" ${a.id === dom?.allocationId ? 'selected' : ''}>:${esc(a.port)} (${esc(a.displayAddress || a.ip)})</option>`).join('')}</select></div>
    `,
    foot: `<button class="btn" id="dmC">Отмена</button><button class="btn btn-primary" id="dmS">Сохранить</button>`
  });
  const ab = $('#dmAvailBtn');
  if (ab) ab.onclick = async () => {
    try { const r = await api(srvPath('/network/domains/available'), { query: { label: $('#dmLabel').value.trim() } }); $('#dmAvailMsg').textContent = r?.available ? 'Имя свободно!' : `Занято. Пример: ${r?.example || '—'} ${r?.reason || ''}`; } catch {}
  };
  $('#dmC').onclick = closeSheet;
  $('#dmS').onclick = async () => {
    const body = { kind: $('#dmKind').value, app: $('#dmApp').value, allocationId: Number($('#dmAlloc').value) };
    if (!dom) { body.label = $('#dmLabel').value.trim(); body.custom = $('#dmCustom').checked; }
    try {
      await api(dom ? srvPath(`/network/domains/${encodeURIComponent(dom.id)}`) : srvPath('/network/domains'), { method: dom ? 'PATCH' : 'POST', body });
      toast(dom ? 'Домен обновлён' : 'Домен добавлен', 'success'); closeSheet(); renderNetwork(root);
    } catch {}
  };
}

/* ==================== VIEW: DEPLOYS (GIT) ==================== */
async function renderDeploys(root) {
  root.innerHTML = `<div class="page-head"><h1 class="page-title">Git Деплои и превью</h1></div><div id="depBox"><div class="card flex items-center gap-2 text-muted"><span class="spinner spinner-sm"></span> Загрузка…</div></div>`;
  const box = $('#depBox');
  try {
    const g = await api(srvPath('/git'), { silent: true });
    const deps = g?.deployments || [];
    const prevs = g?.previews?.items || [];
    box.innerHTML = `
      <div class="card mb-2">
        <div class="card-title"><span class="card-title-left">${ico('git')} ${esc(g.repo || 'Git Repository')}</span><span class="badge badge-info">${esc(g.runtimeName || g.runtime || '')}</span></div>
        <div class="text-sm text-muted mb-2">Ветка: <span class="mono">${esc(g.branch)}</span> · Коммит: <span class="mono">${esc(g.commit?.short || '—')}</span> ${esc(g.commit?.message || '')}</div>
        <div class="input-group">
          <input class="input mono" id="depRef" placeholder="ref (ветка, тег или commit)" value="${esc(g.branch || 'main')}">
          <button class="btn btn-primary" id="depGoBtn" ${hasScope('servers:power') ? '' : 'disabled'}>${ico('play')}Деплой</button>
        </div>
        <div class="flex gap-2 flex-wrap mt-2">
          <label class="check-row"><input type="checkbox" id="depRestart"><span>Принудительный перезапуск (restart)</span></label>
          <button class="btn btn-sm" id="depSettingsBtn" ${hasScope('servers:settings') ? '' : 'disabled'}>${ico('sliders')}Настройки сборки и ENV</button>
        </div>
      </div>

      <div class="card mb-2">
        <div class="card-title">
          <span class="card-title-left">${ico('globe')} Превью (${prevs.length}/${g.previews?.limit || 0})</span>
          <button class="btn btn-sm btn-primary" id="addPrevBtn" ${hasScope('servers:power') ? '' : 'disabled'}>${ico('plus')}Создать</button>
        </div>
        ${!prevs.length ? '<div class="text-muted text-sm">Превью не запущены.</div>' : `<div class="list">${prevs.map(p => `
          <div class="row-item">
            <div class="row-main">
              <div class="row-title mono">${esc(p.branch)} <span class="badge ${p.status === 'live' ? 'badge-success' : 'badge-warning'}">${esc(p.status)}</span></div>
              <div class="row-meta">${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.hostname || p.url)}</a>` : 'создаётся…'}</div>
            </div>
            <div class="row-actions">
              <button class="btn btn-sm" data-predep="${esc(p.id)}">${ico('refresh')}</button>
              <button class="btn btn-sm btn-danger" data-pdel="${esc(p.id)}">${ico('trash')}</button>
            </div>
          </div>`).join('')}</div>`}
      </div>

      <div class="card">
        <div class="card-title"><span class="card-title-left">${ico('clock')} История деплоев</span></div>
        <div class="list">${deps.map(d => `
          <div class="row-item">
            <div class="row-main">
              <div class="row-title"><span class="badge ${d.status === 'live' ? 'badge-success' : d.status === 'failed' ? 'badge-danger' : 'badge-info'}">${esc(d.status)}</span> <span class="mono">${esc(d.short)}</span> ${esc(d.message || '')}</div>
              <div class="row-meta">${esc(d.branch)} · ${esc(d.author || '')} · ${fmtDate(d.createdAt)}</div>
            </div>
            <div class="row-actions">
              <button class="btn btn-sm" data-dlog="${esc(d.id)}">Лог</button>
              <button class="btn btn-sm btn-warning" data-roll="${esc(d.sha)}" ${hasScope('servers:power') ? '' : 'disabled'}>Откат</button>
            </div>
          </div>`).join('')}</div>
      </div>`;

    $('#depGoBtn').onclick = () => startDeploy({ ref: $('#depRef').value.trim(), restart: $('#depRestart').checked }, root);
    $$('[data-roll]', box).forEach(b => b.onclick = () => startDeploy({ sha: b.dataset.roll }, root));
    $$('[data-dlog]', box).forEach(b => b.onclick = () => watchDeploy(b.dataset.dlog));
    $('#depSettingsBtn').onclick = () => openGitSettings(g, root);
    $('#addPrevBtn').onclick = () => {
      openSheet({
        title: 'Создать превью',
        body: `<div class="field"><label class="label">Ветка</label><input class="input mono" id="pvBr" placeholder="feature/login"></div>`,
        foot: `<button class="btn" id="pvC">Отмена</button><button class="btn btn-primary" id="pvS">Создать</button>`
      });
      $('#pvC').onclick = closeSheet;
      $('#pvS').onclick = async () => { try { await api(srvPath('/git/previews'), { method: 'POST', body: { branch: $('#pvBr').value.trim() } }); toast('Превью создаётся', 'success'); closeSheet(); renderDeploys(root); } catch {} };
    };
    $$('[data-predep]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/git/previews/${encodeURIComponent(b.dataset.predep)}/deploy`), { method: 'POST' }); toast('Превью пересобирается', 'success'); } catch {} });
    $$('[data-pdel]', box).forEach(b => b.onclick = async () => { try { await api(srvPath(`/git/previews/${encodeURIComponent(b.dataset.pdel)}`), { method: 'DELETE' }); toast('Превью удалено', 'success'); renderDeploys(root); } catch {} });
  } catch (e) {
    box.innerHTML = `<div class="alert alert-info">${ico('info')}<div>${esc(e.message)} (Эндпоинты <span class="mono">/git</span> работают только для приложений, развёрнутых из GitHub.)</div></div>`;
  }
}

async function startDeploy(body, root) {
  try {
    const r = await api(srvPath('/git/deploy'), { method: 'POST', body });
    const id = r?.deployment?.id;
    toast('Деплой запущен', 'success');
    if (id) await watchDeploy(id);
    renderDeploys(root);
  } catch {}
}
async function watchDeploy(deployId) {
  let stopped = false;
  openSheet({
    title: 'Сборка и деплой',
    wide: true,
    body: `<div id="wdStatus" class="flex items-center gap-2 mb-2"><span class="spinner spinner-sm"></span> Ожидание логов…</div><pre class="log-box" id="wdLog"></pre>`,
    onClose: () => { stopped = true; }
  });
  while (!stopped) {
    try {
      const r = await api(srvPath(`/git/deployments/${encodeURIComponent(deployId)}`), { silent: true });
      const st = $('#wdStatus'), lg = $('#wdLog');
      if (!st || !lg) break;
      const done = !!r?.done;
      const status = r?.deployment?.status || r?.phase || '';
      st.innerHTML = `${done ? '' : '<span class="spinner spinner-sm"></span>'}<span class="badge ${status === 'live' ? 'badge-success' : status === 'failed' ? 'badge-danger' : 'badge-info'}">${esc(status)}</span>${r?.deployment?.error ? `<span class="text-danger text-sm">${esc(r.deployment.error)}</span>` : ''}`;
      lg.textContent = r?.log || '(лог пуст)';
      lg.scrollTop = lg.scrollHeight;
      if (done) break;
    } catch (e) { break; }
    await sleep(3000);
  }
}
function openGitSettings(g, root) {
  const s = g.settings || {};
  const envToText = (o) => o ? Object.entries(o).map(([k, v]) => `${k}=${v}`).join('\n') : '';
  openSheet({
    title: 'Настройки сборки и ENV',
    wide: true,
    body: `
      <div class="grid-2">
        <div class="field"><label class="label">Ветка</label><input class="input mono" id="gsBr" value="${esc(s.branch || '')}"></div>
        <div class="field"><label class="label">Root dir</label><input class="input mono" id="gsDir" value="${esc(s.rootDir || '')}"></div>
        <div class="field"><label class="label">Версия runtime</label><input class="input mono" id="gsVer" value="${esc(s.version || '')}"></div>
        <div class="field"><label class="label">Health path</label><input class="input mono" id="gsHp" value="${esc(s.healthPath || '')}"></div>
      </div>
      <div class="field"><label class="label">Install command</label><input class="input mono" id="gsIns" value="${esc(s.install || '')}"></div>
      <div class="field"><label class="label">Build command</label><input class="input mono" id="gsBld" value="${esc(s.build || '')}"></div>
      <div class="field"><label class="label">Start command</label><input class="input mono" id="gsStr" value="${esc(s.start || '')}"></div>
      <div class="grid-2">
        <div class="field"><label class="label">onPush</label><select class="select" id="gsPush"><option value="deploy" ${s.onPush === 'deploy' ? 'selected' : ''}>deploy</option><option value="notify" ${s.onPush === 'notify' ? 'selected' : ''}>notify</option><option value="ignore" ${s.onPush === 'ignore' ? 'selected' : ''}>ignore</option></select></div>
        <div class="field"><label class="label">previews</label><select class="select" id="gsPrev"><option value="off" ${s.previews === 'off' ? 'selected' : ''}>off</option><option value="pulls" ${s.previews === 'pulls' ? 'selected' : ''}>pulls</option><option value="branches" ${s.previews === 'branches' ? 'selected' : ''}>branches</option></select></div>
      </div>
      <div class="flex gap-2 flex-wrap mb-2">
        <label class="check-row"><input type="checkbox" id="gsMon" ${s.monitor ? 'checked' : ''}><span>Uptime monitor</span></label>
        <label class="check-row"><input type="checkbox" id="gsCache" ${s.cacheStatic ? 'checked' : ''}><span>cacheStatic</span></label>
      </div>
      <div class="field"><label class="label">envText (добавить/изменить переменные, KEY=VAL)</label><textarea class="textarea" id="gsEnv" placeholder="API_KEY=value">${esc(envToText(s.env))}</textarea><div class="hint">Пустое поле не удаляет переменные; отправляется как envText.</div></div>
    `,
    foot: `<button class="btn" id="gsC">Отмена</button><button class="btn btn-primary" id="gsS">Сохранить</button>`
  });
  $('#gsC').onclick = closeSheet;
  $('#gsS').onclick = async () => {
    const body = { branch: $('#gsBr').value.trim(), rootDir: $('#gsDir').value.trim(), version: $('#gsVer').value.trim(), healthPath: $('#gsHp').value.trim(), install: $('#gsIns').value.trim(), build: $('#gsBld').value.trim(), start: $('#gsStr').value.trim(), onPush: $('#gsPush').value, previews: $('#gsPrev').value, monitor: $('#gsMon').checked, cacheStatic: $('#gsCache').checked };
    const envTxt = $('#gsEnv').value.trim(); if (envTxt) body.envText = envTxt;
    try { const r = await api(srvPath('/git'), { method: 'PATCH', body }); toast(r?.deployed ? 'Сохранено, запущен деплой' : 'Настройки сохранены', 'success'); closeSheet(); renderDeploys(root); } catch {}
  };
}

/* ==================== VIEW: TEAM & AUDIT ==================== */
async function renderTeam(root) {
  root.innerHTML = `
    <div class="page-head"><div><h1 class="page-title">Команда и аудит</h1><div class="page-sub">${esc(state.self?.team?.name || '')}</div></div></div>
    <div id="tmAccess"></div>
    <div id="tmMembers"></div>
    <div id="tmNotifs"></div>
    <div id="tmAudit"></div>
  `;
  loadTeamAccess($('#tmAccess'));
  loadTeamMembers($('#tmMembers'));
  loadTeamNotifs($('#tmNotifs'));
  loadTeamAudit($('#tmAudit'));
}

async function loadTeamAccess(box) {
  try {
    const a = await api(teamPath('/access'), { silent: true });
    box.innerHTML = `<div class="card"><div class="card-title"><span class="card-title-left">${ico('shield')} Доступ токена</span><span class="badge badge-primary">${esc(a.roleName || a.role)}</span></div><div class="text-sm text-muted">Приложения: <span class="mono">${esc((a.serverIds || []).join(', ') || '—')}</span></div><div class="chips mt-2">${(a.permissions || []).map(p => `<span class="badge mono">${esc(p)}</span>`).join('') || '<span class="text-xs text-muted">Нет team-прав</span>'}</div></div>`;
  } catch (e) { box.innerHTML = ''; }
}
async function loadTeamMembers(box) {
  if (!hasScope('team:members:view')) { box.innerHTML = scopeWarning('team:members:view'); return; }
  try {
    const d = await api(teamPath('/members'), { silent: true });
    const items = d?.items || [];
    box.innerHTML = `<div class="card"><div class="card-title"><span class="card-title-left">${ico('users')} Участники (${items.length})</span></div><div class="list">${items.map(m => `<div class="row-item"><div class="row-main"><div class="row-title">${esc(m.username || m.email)}</div><div class="row-meta">${esc(m.email || '')}</div></div><span class="badge">${esc(m.roleName || m.role)}</span></div>`).join('')}</div></div>`;
  } catch (e) { box.innerHTML = `<div class="alert alert-warning">${ico('alert')}<div>${esc(e.message)}</div></div>`; }
}
async function loadTeamNotifs(box) {
  if (!hasScope('team:settings:view')) { box.innerHTML = scopeWarning('team:settings:view'); return; }
  try {
    const d = await api(teamPath('/notifications'), { silent: true });
    const items = d?.items || [];
    const canM = hasScope('team:settings:manage');
    box.innerHTML = `
      <div class="card">
        <div class="card-title"><span class="card-title-left">${ico('bell')} Уведомления (${items.length}/10)</span>${canM ? `<button class="btn btn-sm btn-primary" id="ntfAddBtn">${ico('plus')}Канал</button>` : ''}</div>
        ${!items.length ? '<div class="text-muted text-sm">Каналы не настроены.</div>' : `<div class="list">${items.map(n => `
          <div class="card" style="background:var(--bg-elev);padding:11px">
            <div class="row-title">${esc(n.name)} <span class="badge">${esc(n.kind)}</span></div>
            <div class="chips mt-1">${(n.events || []).map(ev => `<span class="badge mono">${esc(ev)}</span>`).join('')}</div>
            ${n.lastError ? `<div class="text-xs text-danger mt-1">${esc(n.lastError)}</div>` : ''}
            ${canM ? `<div class="flex gap-1 flex-wrap mt-2">
              <button class="btn btn-sm" data-ntest="${esc(n.id)}">Тест</button>
              ${n.kind === 'webhook' ? `<button class="btn btn-sm" data-nsec="${esc(n.id)}">Новый secret</button>` : ''}
              <button class="btn btn-sm btn-danger" data-ndel="${esc(n.id)}">${ico('trash')}</button>
            </div>` : ''}
          </div>`).join('')}</div>`}
      </div>`;
    const ab = $('#ntfAddBtn'); if (ab) ab.onclick = () => openNotifModal(box);
    $$('[data-ntest]', box).forEach(b => b.onclick = async () => { try { await api(teamPath(`/notifications/${encodeURIComponent(b.dataset.ntest)}/test`), { method: 'POST' }); toast('Тестовое уведомление отправлено', 'success'); } catch {} });
    $$('[data-nsec]', box).forEach(b => b.onclick = async () => {
      try { const r = await api(teamPath(`/notifications/${encodeURIComponent(b.dataset.nsec)}/secret`), { method: 'POST' }); openSheet({ title: 'Новый signing secret', body: `<div class="alert alert-warning mb-2">${ico('alert')}<div>Секрет показывается один раз. Сохраните его сейчас!</div></div><div class="code-box">${esc(r?.secret || '')}</div>`, foot: `<button class="btn btn-primary" id="cpSec">Скопировать</button>` }); $('#cpSec').onclick = () => copyText(r?.secret || ''); } catch {}
    });
    $$('[data-ndel]', box).forEach(b => b.onclick = async () => {
      const ok = await confirmAction({ title: 'Удалить канал уведомлений?', message: 'Уведомления перестанут приходить.', confirmText: 'Удалить', danger: true });
      if (!ok) return;
      try { await api(teamPath(`/notifications/${encodeURIComponent(b.dataset.ndel)}`), { method: 'DELETE' }); loadTeamNotifs(box); } catch {}
    });
  } catch (e) { box.innerHTML = `<div class="alert alert-warning">${ico('alert')}<div>${esc(e.message)}</div></div>`; }
}
function openNotifModal(box) {
  openSheet({
    title: 'Новый канал уведомлений',
    body: `
      <div class="field"><label class="label">Имя</label><input class="input" id="nfName" placeholder="#deploys"></div>
      <div class="field"><label class="label">Тип</label><select class="select" id="nfKind"><option value="discord">discord</option><option value="slack">slack</option><option value="webhook">webhook</option><option value="function">function</option></select></div>
      <div class="field"><label class="label">Webhook URL (или functionId)</label><input class="input mono" id="nfUrl" placeholder="https://discord.com/api/webhooks/..."></div>
      <div class="field"><label class="label">События</label><div class="chips">${NOTIF_EVENTS.map(ev => `<label class="badge" style="cursor:pointer;padding:4px 8px"><input type="checkbox" class="nf-ev" value="${ev}" ${ev === 'deploy.failed' || ev === 'app.down' ? 'checked' : ''} style="accent-color:var(--primary)"> ${ev}</label>`).join('')}</div></div>
    `,
    foot: `<button class="btn" id="nfC">Отмена</button><button class="btn btn-primary" id="nfS">Создать</button>`
  });
  $('#nfC').onclick = closeSheet;
  $('#nfS').onclick = async () => {
    const kind = $('#nfKind').value;
    const val = $('#nfUrl').value.trim();
    const events = $$('.nf-ev:checked').map(c => c.value);
    const body = { name: $('#nfName').value.trim(), kind, events };
    if (kind === 'function') body.functionId = val; else body.url = val;
    try {
      const r = await api(teamPath('/notifications'), { method: 'POST', body });
      toast('Канал создан', 'success');
      if (r?.secret) openSheet({ title: 'Webhook Secret', body: `<div class="alert alert-warning mb-2">${ico('alert')}<div>Скопируйте секрет подписи (показывается один раз):</div></div><div class="code-box">${esc(r.secret)}</div>`, foot: `<button class="btn btn-primary" onclick="closeSheet()">Готово</button>` });
      else closeSheet();
      loadTeamNotifs(box);
    } catch {}
  };
}
async function loadTeamAudit(box) {
  if (!hasScope('team:logs:view')) { box.innerHTML = scopeWarning('team:logs:view'); return; }
  try {
    const d = await api(teamPath('/audit'), { query: { page: state.auditPage, pageSize: 20, view: state.auditView === 'access' ? 'access' : '' }, silent: true });
    const items = d?.items || [];
    const meta = d?.meta || {};
    box.innerHTML = `
      <div class="card">
        <div class="card-title">
          <span class="card-title-left">${ico('activity')} Журнал аудита (${meta.total ?? items.length})</span>
          <label class="text-xs flex items-center gap-1" style="cursor:pointer"><input type="checkbox" id="audAccChk" ${state.auditView === 'access' ? 'checked' : ''} style="accent-color:var(--primary)">Только доступ</label>
        </div>
        <div class="list">${items.map(it => `<div class="row-item" style="padding:9px 11px"><div class="row-main"><div class="row-title mono" style="font-size:12px">${esc(it.action)}</div><div class="row-meta"><span>${esc(it.actorUsername || it.actorEmail || 'system')}</span>${it.metadata?.apiTokenName ? `<span class="badge badge-info">API: ${esc(it.metadata.apiTokenName)}</span>` : ''}<span>${esc(it.ip || '')}</span><span>${fmtDate(it.createdAt)}</span></div></div></div>`).join('') || '<div class="text-muted text-sm">Пусто</div>'}</div>
        <div class="flex justify-between items-center mt-2">
          <button class="btn btn-sm" id="audPrev" ${meta.prevPage ? '' : 'disabled'}>← Назад</button>
          <span class="text-xs text-muted">Стр. ${meta.page || 1}</span>
          <button class="btn btn-sm" id="audNext" ${meta.nextPage ? '' : 'disabled'}>Вперёд →</button>
        </div>
      </div>`;
    $('#audAccChk').onchange = (e) => { state.auditView = e.target.checked ? 'access' : 'all'; state.auditPage = 1; loadTeamAudit(box); };
    $('#audPrev').onclick = () => { if (meta.prevPage) { state.auditPage = meta.prevPage; loadTeamAudit(box); } };
    $('#audNext').onclick = () => { if (meta.nextPage) { state.auditPage = meta.nextPage; loadTeamAudit(box); } };
  } catch (e) { box.innerHTML = `<div class="alert alert-warning">${ico('alert')}<div>${esc(e.message)}</div></div>`; }
}

/* ==================== VIEW: SETTINGS & SECURITY ==================== */
const PY_PROXY_SNIPPET = `#!/usr/bin/env python3
# Локальный сервер для altare-manager.html + CORS-прокси на http://127.0.0.1:8787
import http.server, urllib.request, urllib.error, os

UPSTREAM = "https://console.altare.gg"
PORT = 8787

class H(http.server.SimpleHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
        self.send_header("Access-Control-Expose-Headers", "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After")
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def _proxy(self):
        length = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(length) if length else None
        req = urllib.request.Request(UPSTREAM + self.path, data=body, method=self.command)
        for k in ("Authorization", "Content-Type"):
            if self.headers.get(k): req.add_header(k, self.headers[k])
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                data, code, hdrs = r.read(), r.status, r.headers
        except urllib.error.HTTPError as e:
            data, code, hdrs = e.read(), e.code, e.headers
        self.send_response(code); self._cors()
        self.send_header("Content-Type", hdrs.get("Content-Type", "application/json"))
        for hk in ("X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset", "Retry-After"):
            if hdrs.get(hk): self.send_header(hk, hdrs[hk])
        self.end_headers(); self.wfile.write(data)
    def do_GET(self): self._proxy() if self.path.startswith("/api/") else super().do_GET()
    def do_POST(self): self._proxy()
    def do_PUT(self): self._proxy()
    def do_PATCH(self): self._proxy()
    def do_DELETE(self): self._proxy()

os.chdir(os.path.dirname(os.path.abspath(__file__)) or ".")
print(f"Open http://127.0.0.1:{PORT}/altare-manager.html (API Base: http://127.0.0.1:{PORT}/api)")
http.server.ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()`;

const CF_WORKER_SNIPPET = `// Cloudflare Worker CORS-прокси (удобно для доступа со смартфона по HTTPS)
const UPSTREAM = "https://console.altare.gg";
const CORS = {
  "Access-Control-Allow-Origin": "*", // можно указать ваш домен вместо *
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Expose-Headers": "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After"
};
export default {
  async fetch(req) {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return new Response("Only /api/* allowed", { status: 403 });
    const headers = new Headers();
    for (const k of ["authorization", "content-type"]) {
      const v = req.headers.get(k); if (v) headers.set(k, v);
    }
    const resp = await fetch(UPSTREAM + url.pathname + url.search, {
      method: req.method, headers,
      body: ["GET", "HEAD"].includes(req.method) ? undefined : req.body
    });
    const out = new Response(resp.body, { status: resp.status, headers: resp.headers });
    Object.entries(CORS).forEach(([k, v]) => out.headers.set(k, v));
    return out;
  }
};`;

function renderSettings(root) {
  const curMode = TokenStore.getMode();
  const hasTok = !!TokenStore.getToken();
  const hasEnc = TokenStore.hasEncrypted();
  const autoLockMin = localStorage.getItem(LS_KEYS.autoLockMin) || '15';
  const curlExample = currentServer() && state.self?.team?.id
    ? `curl -s "${state.apiBase}/tenants/${state.self.team.id}/servers/${currentServer().id}/power" \\\n  -H "Authorization: Bearer $ALTARE_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"signal":"restart"}'`
    : `curl -s "${state.apiBase}/api-tokens/self" \\\n  -H "Authorization: Bearer $ALTARE_TOKEN"`;

  root.innerHTML = `
    <div class="page-head">
      <div><h1 class="page-title">Настройки и безопасность</h1><div class="page-sub">Безопасное хранение <span class="mono">ALTARE_TOKEN</span> и подключение к API</div></div>
    </div>

    <!-- Token Card -->
    <div class="card">
      <div class="card-title">
        <span class="card-title-left">${ico('shield')} ALTARE_TOKEN</span>
        ${hasTok ? `<span class="badge badge-success">Введён</span>` : hasEnc ? `<span class="badge badge-warning">Зашифрован (заблокирован)</span>` : `<span class="badge">Не задан</span>`}
      </div>

      <div class="field">
        <label class="label" for="tokInp">Токен команды Altare (начинается с <span class="mono">alt_</span>)</label>
        <div class="input-group">
          <input class="input mono" type="password" id="tokInp" autocomplete="off" spellcheck="false" placeholder="alt_…" value="${hasTok && !state.demo ? esc(TokenStore.getToken()) : ''}">
          <button class="btn btn-icon" id="tokEyeBtn" type="button" title="Показать/скрыть">${ico('eye')}</button>
        </div>
        <div class="hint">Создаётся в <a href="https://console.altare.gg" target="_blank" rel="noopener noreferrer">console.altare.gg</a> → Team → Settings → API tokens.</div>
      </div>

      <div class="field">
        <label class="label" for="storeModeSel">Способ хранения токена</label>
        <select class="select" id="storeModeSel">
          <option value="encrypted" ${curMode === 'encrypted' ? 'selected' : ''} ${cryptoAvailable() ? '' : 'disabled'}>Зашифрованно в браузере (AES-256-GCM + мастер-пароль) ★</option>
          <option value="session" ${curMode === 'session' ? 'selected' : ''}>Только на время вкладки (sessionStorage)</option>
          <option value="memory" ${curMode === 'memory' ? 'selected' : ''}>Только в памяти RAM (сброс при обновлении)</option>
          <option value="plain" ${curMode === 'plain' ? 'selected' : ''}>Открытый localStorage (не рекомендуется!)</option>
        </select>
        ${!cryptoAvailable() ? `<div class="hint text-danger">Web Crypto недоступен на этом адресе (нужен HTTPS или localhost). Выберите sessionStorage или память.</div>` : ''}
      </div>

      <div id="encFields" class="${curMode === 'encrypted' ? '' : 'hidden'}">
        <div class="field">
          <label class="label" for="tokPass">Мастер-пароль для шифрования</label>
          <input class="input" type="password" id="tokPass" autocomplete="new-password" placeholder="Минимум 4 символа (PBKDF2 200k + AES-256-GCM)">
          <div class="hint">Пароль нигде не сохраняется. При следующем открытии страницы потребуется его ввести.</div>
        </div>
        <div class="field">
          <label class="label" for="autoLockSel">Автоблокировка при неактивности</label>
          <select class="select" id="autoLockSel">
            <option value="5" ${autoLockMin === '5' ? 'selected' : ''}>Через 5 минут</option>
            <option value="15" ${autoLockMin === '15' ? 'selected' : ''}>Через 15 минут</option>
            <option value="30" ${autoLockMin === '30' ? 'selected' : ''}>Через 30 минут</option>
            <option value="0" ${autoLockMin === '0' ? 'selected' : ''}>Не блокировать автоматически</option>
          </select>
        </div>
        <div id="patternSettingsCard" class="mt-2" style="padding:12px;border-radius:12px;background:var(--bg-elev);border:1px solid var(--border)">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <span style="color:var(--primary);display:flex">${ico('grid')}</span>
              <div>
                <div style="font-weight:600;font-size:13px">Графический ключ (3×3)</div>
                <div class="text-xs text-muted">Быстрая разблокировка поверх AES-256-GCM. Работает в APK (WebToApp), на localhost и file://. Мастер-пароль остаётся как резерв.</div>
              </div>
            </div>
            ${TokenStore.hasPattern()
              ? `<span class="badge badge-success">Включён</span>`
              : `<span class="badge">Выкл.</span>`}
          </div>
          <div class="flex gap-1 flex-wrap mt-2">
            ${hasEnc ? `
              <button class="btn btn-sm btn-primary" type="button" id="patSetupBtn">${ico('grid')}${TokenStore.hasPattern() ? 'Изменить ключ' : 'Установить ключ'}</button>
              ${TokenStore.hasPattern() ? `<button class="btn btn-sm btn-danger" type="button" id="patDisableBtn">${ico('trash')}Отключить ключ</button>` : ''}
            ` : `<span class="hint">Сначала сохраните токен с мастер-паролем ниже, затем задайте графический ключ.</span>`}
          </div>
        </div>
      </div>

      <div id="plainWarn" class="alert alert-danger mb-2 ${curMode === 'plain' ? '' : 'hidden'}">
        ${ico('alert')}
        <div>Внимание: в открытом <span class="mono">localStorage</span> токен доступен любому скрипту на этом домене. Используйте режим AES-256-GCM или sessionStorage.</div>
      </div>

      <div class="flex gap-2 flex-wrap mt-2">
        <button class="btn btn-primary" id="saveTokBtn">${ico('check')}Сохранить и подключиться</button>
        <button class="btn" id="verifyTokBtn">${ico('refresh')}Проверить токен</button>
        ${hasEnc && hasTok ? `<button class="btn" id="lockNowBtn">${ico('lock')}Заблокировать</button>` : ''}
        <button class="btn btn-danger" id="wipeTokBtn">${ico('trash')}Очистить токен</button>
      </div>
    </div>

    <!-- Token Info -->
    ${state.self ? `
    <div class="card">
      <div class="card-title"><span class="card-title-left">${ico('info')} Информация о токене</span><span class="badge badge-primary">${esc(state.self.prefix || '')}…</span></div>
      <div class="kv-list">
        <div class="kv"><span class="kv-k">Имя токена</span><span class="kv-v">${esc(state.self.name)}</span></div>
        <div class="kv"><span class="kv-k">Команда</span><span class="kv-v">${esc(state.self.team?.name)} <span class="mono text-xs text-dim">(${esc(state.self.team?.id)})</span></span></div>
        <div class="kv"><span class="kv-k">Доступ к приложениям</span><span class="kv-v">${state.self.serverIds ? esc(state.self.serverIds.join(', ')) : 'Все приложения команды'}</span></div>
        <div class="kv"><span class="kv-k">Истекает</span><span class="kv-v">${state.self.expiresAt ? fmtDate(state.self.expiresAt) : 'Никогда'}</span></div>
      </div>
      <div class="chips mt-2">
        ${(state.self.scopes || []).map(sc => `<span class="badge badge-success mono" title="${esc(SCOPE_LABELS[sc] || '')}">${esc(sc)}</span>`).join('')}
      </div>
    </div>` : ''}

    <!-- SSH Ed25519 & Internal Panel -->
    <div class="card">
      <div class="card-title">
        <span class="card-title-left">${ico('terminal')} Внутренняя панель (SSH Ed25519)</span>
        ${state.panelConnected ? `<span class="badge badge-success">Подключено</span>` : TokenStore.getSshKey() ? `<span class="badge badge-info">Ключ готов</span>` : `<span class="badge">Не настроен</span>`}
      </div>
      <div class="field">
        <label class="label" for="panelUrlInp">URL панели (<span class="mono">trycloudflare.com/p_...</span>)</label>
        <div class="input-group">
          <input class="input mono" id="panelUrlInp" value="${esc(TokenStore.getPanelUrl())}" placeholder="https://xxx.trycloudflare.com/p_...">
          <button class="btn btn-sm" id="savePanelUrlBtn">Сохранить</button>
        </div>
        <div class="flex gap-1 flex-wrap mt-1">
          <button class="btn btn-sm" id="autoDiscoverUrlBtn">${ico('refresh')}Найти через Altare API</button>
          <button class="btn btn-sm btn-primary" id="testSshPanelBtn" ${TokenStore.getSshKey() ? '' : 'disabled'}>${ico('zap')}Войти по SSH-ключу</button>
        </div>
      </div>
      <div style="padding:11px;border-radius:12px;background:var(--bg-elev);border:1px solid var(--border)" class="mt-2">
        ${TokenStore.getSshKey() ? `
          <div class="row-title">Приватный ключ Ed25519: ${esc(TokenStore.getSshKey().comment || 'altare-app')}</div>
          <div class="row-meta mono mt-1">${esc(TokenStore.getSshKey().fingerprint || '')}</div>
          <div class="flex gap-1 flex-wrap mt-2">
            <button class="btn btn-sm" id="copySshPubBtn">${ico('copy')}Публичный ключ</button>
            <button class="btn btn-sm" id="impSshKeyBtn">${ico('upload')}Заменить ключ</button>
            <button class="btn btn-sm btn-danger" id="delSshKeyBtn">${ico('trash')}Удалить</button>
          </div>
        ` : `
          <div class="card-muted mb-2">Добавьте свой приватный ключ OpenSSH <strong>Ed25519</strong> или сгенерируйте новую пару прямо здесь. Приватный ключ шифруется тем же AES-256-GCM (мастер-пароль + графический ключ) и <strong>никогда не покидает устройство</strong>.</div>
          <div class="flex gap-2 flex-wrap">
            <button class="btn btn-sm btn-primary" id="genSshKeyBtn">${ico('plus')}Сгенерировать пару Ed25519</button>
            <button class="btn btn-sm" id="impSshKeyBtn">${ico('upload')}Импортировать OpenSSH</button>
          </div>
        `}
        <div class="hint mt-2">Публичную строку <span class="mono">ssh-ed25519 ...</span> добавьте на сервере в <span class="mono">/root/python-docker-test/panel_authorized_keys</span>.</div>
      </div>
    </div>

    <!-- API Base & CORS -->
    <div class="card">
      <div class="card-title"><span class="card-title-left">${ico('globe')} Адрес API и CORS-прокси</span></div>
      <div class="field">
        <label class="label" for="apiBaseInp">Base URL</label>
        <div class="input-group">
          <input class="input mono" id="apiBaseInp" value="${esc(state.apiBase)}" placeholder="https://console.altare.gg/api">
          <button class="btn btn-sm" id="saveBaseBtn">Сохранить</button>
        </div>
      </div>
      <div class="alert alert-warning mb-2">
        ${ico('alert')}
        <div><strong>Важно про CORS:</strong> сервер <span class="mono">console.altare.gg/api</span> разрешает прямые браузерные запросы только со своего origin. В <strong>WebToApp APK</strong> включите встроенный <em>CORS bypass</em> — тогда можно оставить <span class="mono">https://console.altare.gg/api</span> напрямую. Для обычного браузера используйте прокси ниже.</div>
      </div>
      <details>
        <summary>${ico('terminal')} Локальный Python CORS-прокси (без pip-зависимостей)</summary>
        <div class="flex justify-between items-center mb-1"><span class="hint">Сохраните как <span class="mono">proxy.py</span> рядом с HTML и запустите <span class="mono">python3 proxy.py</span></span><button class="copy-chip" id="cpPyProxy">${ico('copy')} Копировать</button></div>
        <pre class="code-box">${esc(PY_PROXY_SNIPPET)}</pre>
      </details>
      <details class="mt-1">
        <summary>${ico('globe')} Cloudflare Worker прокси (для смартфона по HTTPS)</summary>
        <div class="flex justify-between items-center mb-1"><span class="hint">Укажите URL воркера в Base URL как <span class="mono">https://your-worker.workers.dev/api</span></span><button class="copy-chip" id="cpCfProxy">${ico('copy')} Копировать</button></div>
        <pre class="code-box">${esc(CF_WORKER_SNIPPET)}</pre>
      </details>
    </div>

    <!-- Appearance, Scale & Demo -->
    <div class="card">
      <div class="card-title">
        <span class="card-title-left">${ico('sliders')} Интерфейс, масштаб и шрифт</span>
        <button class="btn btn-sm btn-ghost" id="resetScaleBtn" type="button">Сбросить (100%)</button>
      </div>
      <div class="field">
        <label class="label label-row" for="uiScaleRng"><span>Масштаб интерфейса (кнопки, отступы, иконки)</span><span class="mono" id="uiScaleVal">${getScales().ui}%</span></label>
        <input class="range-inp" type="range" id="uiScaleRng" min="70" max="125" step="5" value="${getScales().ui}">
        <div class="chips mt-1">
          ${[75, 85, 95, 100, 110].map(v => `<button class="btn btn-sm" type="button" data-ui-preset="${v}">${v}%</button>`).join('')}
        </div>
      </div>
      <div class="field mt-2">
        <label class="label label-row" for="fontScaleRng"><span>Размер шрифтов</span><span class="mono" id="fontScaleVal">${getScales().font}%</span></label>
        <input class="range-inp" type="range" id="fontScaleRng" min="70" max="130" step="5" value="${getScales().font}">
        <div class="chips mt-1">
          ${[75, 85, 95, 100, 115].map(v => `<button class="btn btn-sm" type="button" data-font-preset="${v}">${v}%</button>`).join('')}
        </div>
      </div>
      <div class="flex justify-between items-center gap-2 flex-wrap mt-3" style="padding-top:10px;border-top:1px solid var(--border)">
        <div class="flex gap-1">
          <button class="btn btn-sm" id="thDark">${ico('moon')}Тёмная</button>
          <button class="btn btn-sm" id="thLight">${ico('sun')}Светлая</button>
        </div>
        <button class="btn btn-sm ${state.demo ? 'btn-warning' : ''}" id="toggleDemoBtn">${ico('play')}${state.demo ? 'Выключить демо-режим' : 'Включить демо-режим'}</button>
      </div>
    </div>

    <!-- Curl & Request Inspector -->
    <div class="card">
      <div class="card-title"><span class="card-title-left">${ico('terminal')} Пример curl</span><button class="copy-chip" id="cpCurl">${ico('copy')} Копировать</button></div>
      <pre class="code-box">${esc(curlExample)}</pre>
      ${state.reqLog.length ? `
        <details class="mt-2">
          <summary>${ico('activity')} Журнал последних запросов (${state.reqLog.length}) — токен скрыт</summary>
          <div class="list mt-1">${state.reqLog.slice(0, 15).map(r => `<div class="row-item" style="padding:7px 10px"><div class="row-main mono text-xs"><strong>${esc(r.method)}</strong> ${esc(r.path)}</div><span class="badge ${r.status >= 200 && r.status < 300 ? 'badge-success' : 'badge-danger'}">${r.status || r.note || 'ERR'} · ${r.ms}мс</span></div>`).join('')}</div>
        </details>` : ''}
    </div>
  `;

  $('#tokEyeBtn').onclick = () => {
    const inp = $('#tokInp');
    const isPw = inp.type === 'password';
    inp.type = isPw ? 'text' : 'password';
    $('#tokEyeBtn').innerHTML = ico(isPw ? 'eyeOff' : 'eye');
  };
  $('#storeModeSel').onchange = (e) => {
    const m = e.target.value;
    $('#encFields').classList.toggle('hidden', m !== 'encrypted');
    $('#plainWarn').classList.toggle('hidden', m !== 'plain');
  };
  $('#saveTokBtn').onclick = async () => {
    const tok = $('#tokInp').value.trim();
    const mode = $('#storeModeSel').value;
    const pass = $('#tokPass').value;
    if (!tok) { toast('Введите ALTARE_TOKEN', 'warning'); return; }
    try {
      localStorage.setItem(LS_KEYS.autoLockMin, $('#autoLockSel')?.value || '15');
      await TokenStore.save(tok, mode, pass);
      if (state.demo) { state.demo = false; localStorage.removeItem(LS_KEYS.demoMode); }
      $('#tokPass').value = '';
      toast('Токен сохранён', 'success');
      renderNavState();
      await connectAndLoad({ navigateAfter: true });
    } catch (e) { toast(e.message, 'error'); }
  };
  $('#verifyTokBtn').onclick = async () => {
    await connectAndLoad();
    if (state.self && !state.demo) toast(`Подключено: ${state.self.team?.name}`, 'success');
  };
  const ln = $('#lockNowBtn'); if (ln) ln.onclick = () => TokenStore.lock();
  $('#wipeTokBtn').onclick = async () => {
    const ok = await confirmAction({ title: 'Удалить токен?', message: 'Токен будет удалён из памяти, sessionStorage и localStorage.', confirmText: 'Удалить', danger: true });
    if (!ok) return;
    TokenStore.clearAll(false);
    state.self = null; state.servers = []; state.details = null; state.serverId = '';
    localStorage.removeItem(LS_KEYS.lastServerId);
    renderServerSelect(); renderNavState();
    toast('Токен полностью очищен', 'success');
    renderSettings(root);
  };
  $('#saveBaseBtn').onclick = () => {
    const v = $('#apiBaseInp').value.trim().replace(/\/+$/, '');
    if (!v || !isSafeUrl(v)) { toast('Укажите корректный http/https URL', 'warning'); return; }
    state.apiBase = v;
    localStorage.setItem(LS_KEYS.apiBase, v);
    toast('Base URL сохранён', 'success');
  };

  // SSH Ed25519 & Panel URL actions
  $('#savePanelUrlBtn').onclick = async () => {
    const u = normalizePanelUrl($('#panelUrlInp').value);
    if (u && !isSafeUrl(u)) { toast('Укажите корректный http/https URL', 'warning'); return; }
    $('#panelUrlInp').value = u;
    await TokenStore.setPanelUrl(u);
    if (u && !/\/p_[a-z0-9]+/i.test(u)) {
      toast('URL сохранён, но не хватает префикса /p_... (иначе будет ошибка HTTP 405)', 'warning', 5500);
    } else {
      toast('URL панели сохранён', 'success');
    }
  };
  $('#autoDiscoverUrlBtn').onclick = async () => {
    const found = await discoverPanelUrlFromAltare();
    if (found) $('#panelUrlInp').value = found;
  };
  $('#testSshPanelBtn').onclick = async () => {
    const u = normalizePanelUrl($('#panelUrlInp').value);
    if (u) {
      $('#panelUrlInp').value = u;
      await TokenStore.setPanelUrl(u);
    }
    const ok = await connectPanelViaSsh();
    if (ok) renderSettings(root);
  };
  const cpPub = $('#copySshPubBtn');
  if (cpPub) cpPub.onclick = () => copyText(TokenStore.getSshKey()?.publicKeyOpenSsh || '', 'Публичный ключ скопирован');
  const delSsh = $('#delSshKeyBtn');
  if (delSsh) delSsh.onclick = async () => {
    const ok = await confirmAction({ title: 'Удалить SSH-ключ?', message: 'Ключ будет удалён из хранилища приложения.', confirmText: 'Удалить', danger: true });
    if (!ok) return;
    await TokenStore.setSshKey(null);
    state.panelConnected = false; state.panelSessionToken = '';
    postToPanel({ type: 'altare:logout' });
    updatePanelBadge(); renderSettings(root);
  };
  const genSsh = $('#genSshKeyBtn');
  if (genSsh) genSsh.onclick = async () => {
    try {
      const kp = await window.SshEd25519.generateKeyPair('altare-apk');
      await TokenStore.setSshKey({ secretKeyB64: kp.secretKeyB64, publicKeyOpenSsh: kp.publicKeyOpenSsh, fingerprint: kp.fingerprint, comment: kp.comment });
      openSheet({
        title: 'Ключ Ed25519 создан!',
        wide: true,
        body: `
          <div class="alert alert-success mb-2">${ico('check')}<div>Приватный ключ сохранён в сейфе приложения. Скопируйте публичный ключ ниже и добавьте его в <span class="mono">/root/python-docker-test/panel_authorized_keys</span> на сервере:</div></div>
          <div class="code-box">${esc(kp.publicKeyOpenSsh)}</div>
          <div class="hint mt-2">Fingerprint: <span class="mono">${esc(kp.fingerprint)}</span></div>
        `,
        foot: `<button class="btn" id="dlPrivPem">${ico('download')}Скачать приватный PEM</button><button class="btn btn-primary" id="cpNewPub">${ico('copy')}Копировать публичный</button>`
      });
      $('#cpNewPub').onclick = () => copyText(kp.publicKeyOpenSsh, 'Публичный ключ скопирован');
      $('#dlPrivPem').onclick = () => {
        const blob = new Blob([kp.privateKeyPem], { type: 'text/plain' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'altare_id_ed25519'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      };
      renderSettings(root);
    } catch (e) { toast(e.message, 'error'); }
  };
  const impSsh = $('#impSshKeyBtn');
  if (impSsh) impSsh.onclick = () => {
    openSheet({
      title: 'Импорт приватного ключа OpenSSH (Ed25519)',
      body: `
        <div class="field">
          <label class="label">Вставьте содержимое <span class="mono">id_ed25519</span></label>
          <textarea class="textarea" id="sshPemInp" placeholder="-----BEGIN OPENSSH PRIVATE KEY-----&#10;...&#10;-----END OPENSSH PRIVATE KEY-----" style="min-height:150px"></textarea>
        </div>
        <div class="field">
          <input type="file" id="sshPemFile" class="hidden">
          <button class="btn btn-sm" type="button" id="pickPemBtn">${ico('upload')}Выбрать файл с устройства</button>
        </div>
      `,
      foot: `<button class="btn" id="impCancel">Отмена</button><button class="btn btn-primary" id="impSave">Импортировать</button>`
    });
    $('#pickPemBtn').onclick = () => $('#sshPemFile').click();
    $('#sshPemFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      $('#sshPemInp').value = await f.text();
    };
    $('#impCancel').onclick = closeSheet;
    $('#impSave').onclick = async () => {
      try {
        const parsed = await window.SshEd25519.parseOpenSshPrivateKey($('#sshPemInp').value);
        await TokenStore.setSshKey({ secretKeyB64: parsed.secretKeyB64, publicKeyOpenSsh: parsed.publicKeyOpenSsh, fingerprint: parsed.fingerprint, comment: parsed.comment });
        toast(`Ключ импортирован (${parsed.fingerprint})`, 'success');
        closeSheet();
        renderSettings(root);
      } catch (e) { toast(e.message, 'error', 5500); }
    };
  };

  // Pattern Lock settings actions
  const patSetup = $('#patSetupBtn');
  if (patSetup) patSetup.onclick = () => openSetupPatternSheet(root);
  const patDis = $('#patDisableBtn');
  if (patDis) patDis.onclick = async () => {
    const ok = await confirmAction({ title: 'Отключить графический ключ?', message: 'Токен останется зашифрован вашим мастер-паролем.', confirmText: 'Отключить', danger: true });
    if (!ok) return;
    TokenStore.disablePattern();
    toast('Графический ключ отключён', 'success');
    renderSettings(root);
  };

  // UI Scale & Font Size sliders
  const uiRng = $('#uiScaleRng'), fnRng = $('#fontScaleRng');
  const syncScaleUi = () => {
    const u = Number(uiRng.value), f = Number(fnRng.value);
    $('#uiScaleVal').textContent = u + '%';
    $('#fontScaleVal').textContent = f + '%';
    applyScales(u, f);
  };
  uiRng.oninput = syncScaleUi;
  fnRng.oninput = syncScaleUi;
  $$('[data-ui-preset]', root).forEach(b => b.onclick = () => { uiRng.value = b.dataset.uiPreset; syncScaleUi(); });
  $$('[data-font-preset]', root).forEach(b => b.onclick = () => { fnRng.value = b.dataset.fontPreset; syncScaleUi(); });
  $('#resetScaleBtn').onclick = () => { uiRng.value = 100; fnRng.value = 100; syncScaleUi(); toast('Масштаб и шрифт сброшены (100%)', 'info'); };
  $('#cpPyProxy').onclick = () => copyText(PY_PROXY_SNIPPET, 'Python-прокси скопирован');
  $('#cpCfProxy').onclick = () => copyText(CF_WORKER_SNIPPET, 'Cloudflare Worker скопирован');
  $('#cpCurl').onclick = () => copyText(curlExample, 'curl скопирован');
  $('#thDark').onclick = () => setTheme('dark');
  $('#thLight').onclick = () => setTheme('light');
  $('#toggleDemoBtn').onclick = () => toggleDemo();
}

/* ==================== PATTERN LOCK SETUP SHEET & LOCK SCREEN ==================== */
function openSetupPatternSheet(root) {
  let verifiedPw = '';
  let firstSeq = '';
  let pad = null;

  openSheet({
    title: 'Настройка графического ключа',
    body: `
      <div id="patStep1">
        <div class="alert alert-info mb-2">${ico('grid')}<div>Ключ (минимум 4 точки) будет использован для шифрования резервной обёртки DEK через <strong>PBKDF2 + AES-256-GCM</strong>. Мастер-пароль сохранится для восстановления.</div></div>
        <div class="field">
          <label class="label" for="patPwConfirm">Сначала подтвердите мастер-пароль</label>
          <input class="input" type="password" id="patPwConfirm" autocomplete="current-password" placeholder="••••••••">
        </div>
        <div id="patStep1Err" class="alert alert-danger mt-2 hidden"></div>
      </div>
      <div id="patStep2" class="hidden">
        <div class="pattern-wrap">
          <div class="text-sm" id="patDrawMsg" style="font-weight:600">Нарисуйте новый графический ключ (мин. 4 точки)</div>
          <div id="setupPatternPad" class="pattern-pad"></div>
          <div id="patStep2Err" class="alert alert-danger hidden w-full"></div>
        </div>
      </div>
    `,
    foot: `<button class="btn" id="patSCancel">Отмена</button><button class="btn btn-primary" id="patSNext">Далее →</button>`
  });
  $('#patSCancel').onclick = closeSheet;
  $('#patSNext').onclick = async () => {
    const pw = $('#patPwConfirm').value;
    const errEl = $('#patStep1Err');
    errEl.classList.add('hidden');
    if (!pw) { errEl.textContent = 'Введите мастер-пароль.'; errEl.classList.remove('hidden'); return; }
    $('#patSNext').disabled = true;
    try {
      // Verify password before showing pad
      await decryptToken(localStorage.getItem(LS_KEYS.encToken), pw);
      verifiedPw = pw;
      $('#patStep1').classList.add('hidden');
      $('#patStep2').classList.remove('hidden');
      $('#patSNext').classList.add('hidden');
      pad = createPatternPad($('#setupPatternPad'), {
        minDots: 4,
        onComplete: async (seq, len) => {
          const e2 = $('#patStep2Err');
          e2.classList.add('hidden');
          if (!seq) {
            e2.textContent = `Соедините минимум 4 точки (сейчас ${len}).`;
            e2.classList.remove('hidden');
            return;
          }
          if (!firstSeq) {
            firstSeq = seq;
            pad.flash('success');
            $('#patDrawMsg').textContent = 'Повторите графический ключ для подтверждения';
            return;
          }
          if (seq !== firstSeq) {
            pad.flash('error');
            firstSeq = '';
            $('#patDrawMsg').textContent = 'Нарисуйте новый графический ключ (мин. 4 точки)';
            e2.textContent = 'Ключи не совпали. Попробуйте снова.';
            e2.classList.remove('hidden');
            return;
          }
          pad.flash('success');
          $('#patDrawMsg').textContent = 'Шифрование ключа…';
          try {
            await TokenStore.setPattern(verifiedPw, seq);
            toast('Графический ключ установлен!', 'success');
            closeSheet();
            if (root) renderSettings(root);
          } catch (err) {
            e2.textContent = err.message || 'Ошибка сохранения ключа.';
            e2.classList.remove('hidden');
          }
        }
      });
    } catch {
      errEl.textContent = 'Неверный мастер-пароль.';
      errEl.classList.remove('hidden');
      $('#patSNext').disabled = false;
    }
  };
}

let lockPad = null;
function showLockScreen() {
  $('#lockScreen').classList.remove('hidden');
  $('#unlockError').classList.add('hidden');
  $('#unlockPass').value = '';
  const patWrap = $('#patternUnlockWrap');
  const form = $('#unlockForm');
  const subTxt = $('#lockSubTxt');
  if (TokenStore.hasPattern()) {
    patWrap.classList.remove('hidden');
    form.classList.add('hidden');
    subTxt.innerHTML = 'Нарисуйте графический ключ для расшифровки <span class="mono">ALTARE_TOKEN</span>.';
    $('#lockPatternHint').textContent = 'Нарисуйте графический ключ';
    lockPad = createPatternPad($('#lockPatternPad'), {
      minDots: 4,
      onComplete: async (seq, len) => {
        if (!seq) {
          $('#lockPatternHint').textContent = `Минимум 4 точки (сейчас ${len})`;
          return;
        }
        $('#lockPatternHint').textContent = 'Проверка ключа…';
        try {
          await TokenStore.unlockWithPattern(seq);
          lockPad.flash('success');
          setTimeout(async () => {
            hideLockScreen();
            state.demo = false; localStorage.removeItem(LS_KEYS.demoMode);
            renderNavState();
            toast('Разблокировано графическим ключом', 'success');
            await connectAndLoad();
          }, 220);
        } catch {
          lockPad.flash('error');
          $('#lockPatternHint').textContent = 'Неверный графический ключ — попробуйте снова';
        }
      }
    });
  } else {
    patWrap.classList.add('hidden');
    form.classList.remove('hidden');
    subTxt.innerHTML = 'Введите мастер-пароль для расшифровки <span class="mono">ALTARE_TOKEN</span> из локального хранилища (AES-256-GCM).';
    setTimeout(() => $('#unlockPass').focus(), 50);
  }
}
function hideLockScreen() { $('#lockScreen').classList.add('hidden'); }

$('#togglePwFallbackBtn').onclick = () => {
  const form = $('#unlockForm');
  const show = form.classList.contains('hidden');
  form.classList.toggle('hidden', !show);
  $('#togglePwFallbackBtn').textContent = show ? 'скрыть мастер-пароль' : 'войти по мастер-паролю';
  if (show) setTimeout(() => $('#unlockPass').focus(), 50);
};

$('#unlockForm').onsubmit = async (e) => {
  e.preventDefault();
  const errEl = $('#unlockError');
  errEl.classList.add('hidden');
  try {
    await TokenStore.unlock($('#unlockPass').value);
    hideLockScreen();
    state.demo = false; localStorage.removeItem(LS_KEYS.demoMode);
    renderNavState();
    toast('Токен расшифрован', 'success');
    await connectAndLoad();
  } catch {
    errEl.textContent = 'Неверный мастер-пароль или повреждённые данные.';
    errEl.classList.remove('hidden');
  }
};
$('#unlockDemoBtn').onclick = () => { hideLockScreen(); toggleDemo(true); };
$('#unlockResetBtn').onclick = async () => {
  const ok = await confirmAction({ title: 'Сбросить зашифрованный токен?', message: 'Токен будет удалён из localStorage. Вы сможете ввести новый.', confirmText: 'Сбросить', danger: true });
  if (!ok) return;
  TokenStore.clearAll(false);
  hideLockScreen();
  navigate('settings');
};

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(LS_KEYS.theme, theme);
  updateThemeUi();
  postToPanel({ type: 'altare:appearance', theme });
}
function toggleDemo(force) {
  const next = force !== undefined ? force : !state.demo;
  state.demo = next;
  if (next) {
    localStorage.setItem(LS_KEYS.demoMode, '1');
    demoDb = makeDemoStore();
    state.serverId = 'srv_sbx_01';
    toast('Включён демо-режим', 'info');
    renderNavState();
    connectAndLoad({ navigateAfter: true });
  } else {
    localStorage.removeItem(LS_KEYS.demoMode);
    state.self = null; state.servers = []; state.details = null; state.serverId = '';
    renderServerSelect(); renderNavState();
    if (TokenStore.isLocked()) showLockScreen();
    else if (TokenStore.getToken()) connectAndLoad();
    else navigate('settings');
  }
}

$('#serverSelect').onchange = async (e) => {
  state.serverId = e.target.value;
  localStorage.setItem(LS_KEYS.lastServerId, state.serverId);
  state.filePath = '/'; state.fileSelected.clear(); state.backupSelected.clear(); state.logLines = []; state.logNext = null;
  await loadServerDetails();
  renderCurrentView();
};
$('#refreshBtn').onclick = async () => {
  if (isPanelView(state.view)) {
    if (state.panelConnected) postToPanel({ type: 'altare:refresh' });
    else await connectPanelViaSsh();
    return;
  }
  if (state.view === 'settings') return renderSettings($('#viewRoot'));
  await loadServerDetails();
  renderCurrentView();
  toast('Обновлено', 'success', 1600);
};
$$('#panelSubbar [data-ptab]').forEach(btn => btn.onclick = () => navigate('panel_' + btn.dataset.ptab));
$('#panelReconnectBtn').onclick = () => connectPanelViaSsh({ tryDiscover: true });
$('#topSettingsBtn').onclick = () => navigate('settings');
$('#topLockBtn').onclick = () => TokenStore.lock();
$('#sideLockBtn').onclick = () => TokenStore.lock();
$('#sideThemeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
$('#exitDemoBtn').onclick = () => toggleDemo(false);

document.addEventListener('click', (e) => {
  if (e.target.closest('#goSettingsBtn')) navigate('settings');
  if (e.target.closest('#startDemoBtn')) toggleDemo(true);
});

// Expose closeSheet for inline onclick in dynamic secret modal
window.closeSheet = closeSheet;

/* ==================== INIT ==================== */
(function init() {
  // Use env(safe-area-inset-*) ONLY on iOS Safari/PWA.
  // Android WebView / WebToApp has a Chromium bug where env(safe-area-inset-bottom)
  // jumps to a bogus ~29dp offset after IME close or CSS scale changes.
  if (/iPad|iPhone|iPod/.test(navigator.userAgent) && !window.__WTASafeArea) {
    document.documentElement.style.setProperty('--safe-b', 'env(safe-area-inset-bottom, 0px)');
    document.documentElement.style.setProperty('--safe-t', 'env(safe-area-inset-top, 0px)');
  }
  const { ui, font } = getScales();
  applyScales(ui, font);
  const savedTheme = localStorage.getItem(LS_KEYS.theme)
    || (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = savedTheme;
  initNavLabels();
  renderNavState();

  if (state.demo) {
    connectAndLoad();
  } else if (TokenStore.isLocked()) {
    showLockScreen();
    renderCurrentView();
  } else if (TokenStore.getToken()) {
    connectAndLoad();
  } else {
    state.view = 'settings';
    renderNavState();
    renderCurrentView();
  }
})();
})();
