// Small UI toolkit: icons, mascot, bottom sheets, toasts, confirm, confetti, sounds.

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
export const buzz = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };

const P = {
  day: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  week: '<rect x="3" y="4.5" width="18" height="16" rx="4"/><path d="M3 9.5h18M9 9.5v11M15 9.5v11M8 2.8v3.4M16 2.8v3.4"/>',
  month: '<rect x="3" y="4.5" width="18" height="16" rx="4"/><path d="M3 9.5h18M8 2.8v3.4M16 2.8v3.4"/><circle cx="8" cy="13.6" r=".6"/><circle cx="12" cy="13.6" r=".6"/><circle cx="16" cy="13.6" r=".6"/><circle cx="8" cy="17" r=".6"/><circle cx="12" cy="17" r=".6"/>',
  year: '<path d="M12 3.2l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.1l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',
  gear: '<path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/><path d="M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7.6 7.6 0 0 1-1.9 1.1l-.3 2h-3.6l-.3-2a7.6 7.6 0 0 1-1.9-1.1l-1.9.7-1.8-3.1 1.6-1.2a7.6 7.6 0 0 1 0-2.9L3.6 9.3l1.8-3.1 1.9.7a7.6 7.6 0 0 1 1.9-1.1l.3-2h3.6l.3 2a7.6 7.6 0 0 1 1.9 1.1l1.9-.7 1.8 3.1-1.6 1.3a7.6 7.6 0 0 1 0 2.9z"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 2-2 0-1.4-1.2-1.6-1.2-2.8 0-1 .8-1.7 1.8-1.7H17a4 4 0 0 0 4-4c0-4.2-4-7.5-9-7.5z"/><circle cx="7.6" cy="11.6" r="1.2"/><circle cx="10.4" cy="7.6" r="1.2"/><circle cx="15.2" cy="7.8" r="1.2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="M14.5 6l-6 6 6 6"/>',
  right: '<path d="M9.5 6l6 6-6 6"/>',
  down: '<path d="M6 9.5l6 6 6-6"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  check: '<path d="M5 12.5l4.4 4.4L19 7.2"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.6 1.8H4.4z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  clock: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3 2"/>',
  repeat: '<path d="M4.5 10.5A6.5 6.5 0 0 1 16 7l2.5 2.5M19.5 13.5A6.5 6.5 0 0 1 8 17l-2.5-2.5"/><path d="M18.5 4.5v5h-5M5.5 19.5v-5h5"/>',
  note: '<path d="M6 3.5h9l4 4v13H6z"/><path d="M14.5 3.5v4.5H19M9 12h6.5M9 15.5h6.5"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  edit: '<path d="M4.5 19.5l.8-4L15.6 5.2a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.5 18.7z"/><path d="M13.6 7.2l3.2 3.2"/>',
  sticker: '<path d="M15 20.5H8a4.5 4.5 0 0 1-4.5-4.5V8A4.5 4.5 0 0 1 8 3.5h8A4.5 4.5 0 0 1 20.5 8v7z"/><path d="M15 20.5V17a2 2 0 0 1 2-2h3.5"/><circle cx="9" cy="10" r=".7"/><circle cx="15" cy="10" r=".7"/><path d="M9 13.6q3 2.4 6 0"/>',
  user: '<circle cx="12" cy="8.4" r="4"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6-1.4A4.8 4.8 0 0 0 7 18.5z"/>',
  sync: '<path d="M4.5 12a7.5 7.5 0 0 1 13-5.1L19.5 9M19.5 12a7.5 7.5 0 0 1-13 5.1L4.5 15"/><path d="M19.5 4.5V9H15M4.5 19.5V15H9"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"/>',
  heart: '<path d="M12 19.5s-7.5-4.4-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.6-7.5 10-7.5 10z"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  today: '<rect x="3.5" y="4.5" width="17" height="16" rx="4"/><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4"/><circle cx="12" cy="15" r="2.2"/>',
  smile: '<circle cx="12" cy="12" r="8.6"/><path d="M8.6 14q3.4 3.4 6.8 0"/><circle cx="9" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/>',
  more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
  front: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 5.5v-1a1 1 0 0 0-1-1h-10a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1"/>',
  rotate: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19.2 3.8v4.4h-4.4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l8.5-8.5M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  logout: '<path d="M14 4.5H7.5a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3H14M10.5 12h9.5M16.5 8.5L20 12l-3.5 3.5"/>',
  flag: '<path d="M6 20.5V4.5M6 5h10.5l-2 3.8 2 3.7H6"/>',
};
export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

// Plannie the mochi bunny (original character). Inside ears use the theme colour.
export function mascot(pose = 'happy', cls = '') {
  const ink = '#4a3445';
  const eyes = {
    happy: `<ellipse cx="47" cy="70" rx="4.4" ry="5.4" fill="${ink}"/><ellipse cx="73" cy="70" rx="4.4" ry="5.4" fill="${ink}"/><circle cx="48.6" cy="68" r="1.7" fill="#fff"/><circle cx="74.6" cy="68" r="1.7" fill="#fff"/>`,
    smile: `<path d="M42 71q5-6 10 0M68 71q5-6 10 0" stroke="${ink}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`,
    sleep: `<path d="M42 70q5 4.5 10 0M68 70q5 4.5 10 0" stroke="${ink}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    wow: `<circle cx="47" cy="70" r="5.8" fill="${ink}"/><circle cx="73" cy="70" r="5.8" fill="${ink}"/><circle cx="49" cy="67.6" r="2.2" fill="#fff"/><circle cx="75" cy="67.6" r="2.2" fill="#fff"/><circle cx="45.4" cy="72.4" r="1" fill="#fff"/><circle cx="71.4" cy="72.4" r="1" fill="#fff"/>`,
    love: `<path d="M47 75c-3-2.6-6.5-4.2-6.5-7.4 0-2 1.4-3.4 3.2-3.4 1.4 0 2.6.8 3.3 2 .7-1.2 1.9-2 3.3-2 1.8 0 3.2 1.4 3.2 3.4 0 3.2-3.5 4.8-6.5 7.4z" fill="#ff5f8f"/><path d="M73 75c-3-2.6-6.5-4.2-6.5-7.4 0-2 1.4-3.4 3.2-3.4 1.4 0 2.6.8 3.3 2 .7-1.2 1.9-2 3.3-2 1.8 0 3.2 1.4 3.2 3.4 0 3.2-3.5 4.8-6.5 7.4z" fill="#ff5f8f"/>`,
  }[pose] || '';
  const mouth = pose === 'wow' ? `<ellipse cx="60" cy="81" rx="4" ry="4.6" fill="${ink}"/><ellipse cx="60" cy="82.6" rx="2.4" ry="2" fill="#ff8fa8"/>`
    : pose === 'sleep' ? `<path d="M56 80q4 2.6 8 0" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`
    : `<path d="M54 78.5q3 3.6 6 0q3 3.6 6 0" stroke="${ink}" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const extra = pose === 'sleep' ? `<text x="88" y="38" font-size="15" font-weight="700" fill="${ink}" opacity=".7" font-family="Mali, sans-serif">z</text><text x="98" y="26" font-size="11" font-weight="700" fill="${ink}" opacity=".5" font-family="Mali, sans-serif">z</text>`
    : pose === 'wow' || pose === 'love' ? `<path d="M96 30l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" fill="var(--acc,#ffc56e)"/><path d="M22 40l1.1 2.7 2.7 1.1-2.7 1.1L22 47.6l-1.1-2.7-2.7-1.1 2.7-1.1z" fill="var(--pri,#ff7fa8)"/>` : '';
  return `<svg class="mascot ${cls}" viewBox="0 0 120 120" aria-hidden="true">
    <g stroke="${ink}" stroke-width="3.2">
      <path d="M38 52C30 40 28 22 34 12c5-8 13-4 15 6 2 9 1 22-2 32z" fill="#fff"/>
      <path d="M82 52c8-12 10-30 4-40-5-8-13-4-15 6-2 9-1 22 2 32z" fill="#fff"/>
    </g>
    <path d="M39.5 45C35 36 34 24 37.5 17.5c2.6-4.6 6.6-2.6 7.6 3 1 5.6.2 15-1.6 22z" fill="var(--pri,#ff7fa8)" opacity=".55"/>
    <path d="M80.5 45c4.5-9 5.5-21 2-27.5-2.6-4.6-6.6-2.6-7.6 3-1 5.6-.2 15 1.6 22z" fill="var(--pri,#ff7fa8)" opacity=".55"/>
    <path d="M60 44c27 0 46 15 46 37 0 19-19 29-46 29S14 100 14 81c0-22 19-37 46-37z" fill="#fff" stroke="${ink}" stroke-width="3.2"/>
    <ellipse cx="60" cy="104" rx="30" ry="3.4" fill="${ink}" opacity=".06"/>
    <ellipse cx="35" cy="81" rx="7.5" ry="4.6" fill="#ff9eb8" opacity=".75"/><ellipse cx="85" cy="81" rx="7.5" ry="4.6" fill="#ff9eb8" opacity=".75"/>
    ${eyes}${mouth}${extra}
  </svg>`;
}

// ---------- bottom sheet / dialog ----------
let sheetStack = [];
export function sheet(html, { cls = '', onClose, dismiss = true } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-bg"></div><div class="sheet ${cls}" role="dialog" aria-modal="true"><div class="sheet-grip"></div>${html}</div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  const el = wrap.querySelector('.sheet');
  let closed = false;
  const close = (val) => {
    if (closed) return; closed = true;
    sheetStack = sheetStack.filter(s => s !== api);
    wrap.classList.remove('open');
    wrap.classList.add('closing');
    setTimeout(() => wrap.remove(), 260);
    onClose && onClose(val);
  };
  const api = { el, close };
  sheetStack.push(api);
  if (dismiss) wrap.querySelector('.sheet-bg').addEventListener('click', () => close());
  el.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
  // drag the grip down to close (phones)
  const grip = wrap.querySelector('.sheet-grip');
  let y0 = null;
  grip.addEventListener('pointerdown', e => { y0 = e.clientY; grip.setPointerCapture(e.pointerId); });
  grip.addEventListener('pointermove', e => { if (y0 != null) el.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; });
  grip.addEventListener('pointerup', e => { if (y0 != null && e.clientY - y0 > 80 && dismiss) close(); el.style.transform = ''; y0 = null; });
  return api;
}
export const topSheet = () => sheetStack[sheetStack.length - 1];
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetStack.length) topSheet().close(); });

export function confirmBox(text, { ok = 'ตกลง', cancel = 'ยกเลิก', danger = false, pose = 'wow' } = {}) {
  return new Promise(res => {
    const s = sheet(`<div class="dlg">${mascot(pose, 'dlg-m')}<p>${text}</p>
      <div class="row gap"><button class="btn" data-v="0">${cancel}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-v="1">${ok}</button></div></div>`,
      { cls: 'small', onClose: v => res(!!v) });
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) s.close(b.dataset.v === '1'); });
  });
}
export function promptBox(title, value = '', { placeholder = '', ok = 'บันทึก' } = {}) {
  return new Promise(res => {
    const s = sheet(`<div class="dlg"><h3>${title}</h3><input class="inp" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="60">
      <div class="row gap"><button class="btn" data-close>ยกเลิก</button><button class="btn pri" data-ok>${ok}</button></div></div>`,
      { cls: 'small', onClose: v => res(v ?? null) });
    const inp = s.el.querySelector('input');
    setTimeout(() => inp.focus(), 250);
    const done = () => s.close(inp.value.trim());
    s.el.querySelector('[data-ok]').onclick = done;
    inp.onkeydown = e => { if (e.key === 'Enter') done(); };
  });
}

let toastBox;
export function toast(text, st = '') {
  if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; document.body.appendChild(toastBox); }
  const t = document.createElement('div');
  t.className = 'toast';
  t.innerHTML = `${st}<span>${text}</span>`;
  toastBox.appendChild(t);
  setTimeout(() => t.classList.add('out'), 2300);
  setTimeout(() => t.remove(), 2700);
}

// little burst of hearts and stars
export function confetti(x, y, n = 14) {
  const colors = ['var(--pri)', 'var(--acc)', '#ff9eb8', '#ffd36e', '#9ad0ff', '#b5ead7'];
  const shapes = ['♥', '★', '✦', '●'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('span');
    p.className = 'confetti';
    p.textContent = shapes[i % shapes.length];
    const a = (Math.PI * 2 * i) / n + Math.random() * .5, d = 40 + Math.random() * 50;
    p.style.cssText = `left:${x}px;top:${y}px;color:${colors[i % colors.length]};--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 20}px;--r:${Math.random() * 360}deg;font-size:${10 + Math.random() * 9}px`;
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }
}

// ---------- tiny sounds (Web Audio, no files) ----------
let actx;
function tone(freq, t0, dur, vol = .12, type = 'sine') {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, actx.currentTime + t0);
  g.gain.linearRampToValueAtTime(vol, actx.currentTime + t0 + .02);
  g.gain.exponentialRampToValueAtTime(.0001, actx.currentTime + t0 + dur);
  o.connect(g).connect(actx.destination);
  o.start(actx.currentTime + t0); o.stop(actx.currentTime + t0 + dur + .05);
}
export function sound(kind) {
  if (document.documentElement.dataset.sound === 'off') return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    if (kind === 'pop') { tone(880, 0, .12, .08); tone(1320, .05, .14, .06); }
    else if (kind === 'chime') { [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * .14, .5, .11)); }
    else if (kind === 'tap') tone(660, 0, .06, .04, 'triangle');
  } catch {}
}
