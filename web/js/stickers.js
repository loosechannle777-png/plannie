// Sticker catalogue, rendering and the picker sheet.
// refs:  f:<slug>  Fluent 3D image | l:<style>:<color>:<text> text label | w:<pattern>:<color> washi tape | m:<pose> mascot
import { FLUENT } from './sticker-data.js';
import { COLORS } from './themes.js';
import { esc, mascot, sheet, icon, sound } from './ui.js';

export const LABEL_STYLES = ['pill', 'tag', 'burst', 'bubble', 'ribbon', 'tape'];
export const WASHI = ['stripes', 'dots', 'grid', 'gingham', 'hearts', 'stars', 'zigzag', 'solid'];
export const POSES = ['happy', 'smile', 'wow', 'love', 'sleep'];
const PRESETS = [
  ['burst', 'rose', 'สอบ!'], ['pill', 'sky', 'ส่งงาน'], ['tag', 'lemon', 'ประชุม'], ['ribbon', 'lilac', 'วันเกิด'],
  ['bubble', 'mint', 'เที่ยวกัน'], ['burst', 'coral', 'ด่วน!'], ['pill', 'peach', 'อย่าลืม!'], ['tape', 'lavender', 'สู้ๆ นะ'],
  ['bubble', 'rose', 'เย้!'], ['tag', 'matcha', 'ออกกำลังกาย'], ['pill', 'teal', 'พักผ่อน'], ['ribbon', 'sky', 'Deadline'],
  ['tape', 'lemon', 'TODO'], ['burst', 'mint', 'DONE'], ['pill', 'lilac', 'Love'], ['tag', 'rose', 'ไปหาหมอ'],
  ['tape', 'sand', 'จ่ายบิล'], ['bubble', 'peach', 'ซื้อของ'], ['ribbon', 'coral', 'วันหยุด'], ['burst', 'lemon', 'GOOD JOB'],
  ['pill', 'lavender', 'Exam'], ['tag', 'sky', 'Meeting'], ['bubble', 'lilac', 'Party'], ['tape', 'mint', 'Self-care'],
];
export const MOODS = [
  ['smiling_face_with_hearts', 'ปลื้ม'], ['grinning_face_with_big_eyes', 'แฮปปี้'], ['smiling_face_with_smiling_eyes', 'ดีจัง'],
  ['relieved_face', 'ชิลๆ'], ['partying_face', 'ฉลอง'], ['thinking_face', 'งงๆ'], ['yawning_face', 'ง่วง'],
  ['woozy_face', 'เหนื่อย'], ['crying_face', 'เศร้า'], ['pouting_face', 'หงุดหงิด'],
];

const split = ref => {
  const i = ref.indexOf(':');
  return [ref.slice(0, i), ref.slice(i + 1)];
};
export const stickerUrl = ref => ref && ref.startsWith('f:') ? `stickers/f/${ref.slice(2)}.webp` : '';

// HTML for a sticker. Text labels and washi tapes scale with font-size, images with width/height.
export function stk(ref, cls = '') {
  if (!ref) return '';
  const [t, rest] = split(ref);
  if (t === 'f') return `<img class="stk ${cls}" src="stickers/f/${esc(rest)}.webp" alt="" draggable="false" loading="lazy">`;
  if (t === 'm') return `<span class="stk stk-m ${cls}">${mascot(rest)}</span>`;
  if (t === 'w') {
    const [pat, col] = rest.split(':');
    return `<span class="stk washi w-${esc(pat)} ${cls}" style="--wc:${colorBg(col)}"></span>`;
  }
  if (t === 'l') {
    const a = rest.indexOf(':'), b = rest.indexOf(':', a + 1);
    const style = rest.slice(0, a), col = rest.slice(a + 1, b), text = rest.slice(b + 1);
    const c = COLORS.find(x => x.id === col) || COLORS[0];
    return `<span class="stk tl tl-${esc(style)} ${cls}" style="--lb:${c.bg};--li:${c.ink}"><span>${esc(text)}</span></span>`;
  }
  return '';
}
const colorBg = id => (COLORS.find(x => x.id === id) || COLORS[0]).bg;
export const isImage = ref => ref && (ref.startsWith('f:') || ref.startsWith('m:'));

function recent() { try { return JSON.parse(localStorage.getItem('plannie.recent') || '[]'); } catch { return []; } }
export function addRecent(ref) {
  const r = [ref, ...recent().filter(x => x !== ref)].slice(0, 30);
  localStorage.setItem('plannie.recent', JSON.stringify(r));
}

// Opens the picker; resolves with a ref or null. opts.none = show "no sticker" button
export function pickSticker({ title = 'เลือกสติกเกอร์', none = false, tabs = 'all' } = {}) {
  return new Promise(resolve => {
    let picked = null;
    const cats = [
      ...(recent().length ? [{ id: 'recent', label: 'ล่าสุด', icon: icon('clock') }] : []),
      ...FLUENT.map(c => ({ id: c.id, label: c.label, icon: `<img src="stickers/f/${c.items[0]}.webp" alt="">` })),
      ...(tabs === 'all' ? [
        { id: 'text', label: 'ข้อความ', icon: '<b class="tab-aa">Aa</b>' },
        { id: 'washi', label: 'วาชิเทป', icon: '<span class="tab-washi"></span>' },
      ] : []),
      { id: 'mascot', label: 'แพลนนี่', icon: mascot('happy') },
    ];
    const s = sheet(`<div class="sp">
      <div class="sp-head"><h3>${title}</h3>${none ? '<button class="btn sm" data-none>ไม่ใช้สติกเกอร์</button>' : ''}<button class="icon-btn" data-close aria-label="ปิด">${icon('close')}</button></div>
      <div class="sp-tabs">${cats.map(c => `<button class="sp-tab" data-tab="${c.id}" title="${c.label}">${c.icon}<small>${c.label}</small></button>`).join('')}</div>
      <div class="sp-body"></div></div>`, { cls: 'tall', onClose: () => resolve(picked) });
    const body = s.el.querySelector('.sp-body');
    const choose = ref => { picked = ref; if (ref) addRecent(ref); sound('pop'); s.close(); };
    s.el.querySelector('[data-none]')?.addEventListener('click', () => { picked = ''; s.close(); });

    const grid = refs => `<div class="sp-grid">${refs.map(r => `<button class="sp-item" data-ref="${esc(r)}">${stk(r)}</button>`).join('')}</div>`;
    let lbl = { style: 'pill', col: 'rose', text: '' };
    const labelRef = () => `l:${lbl.style}:${lbl.col}:${lbl.text || 'ข้อความ'}`;
    function show(id) {
      s.el.querySelectorAll('.sp-tab').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
      body.scrollTop = 0;
      if (id === 'recent') body.innerHTML = grid(recent());
      else if (id === 'mascot') body.innerHTML = grid(POSES.map(p => 'm:' + p));
      else if (id === 'washi') body.innerHTML = `<div class="sp-grid washi-grid">${WASHI.flatMap(p => ['rose', 'peach', 'lemon', 'mint', 'sky', 'lavender'].map(c => `w:${p}:${c}`)).map(r => `<button class="sp-item wide" data-ref="${r}">${stk(r)}</button>`).join('')}</div>`;
      else if (id === 'text') {
        body.innerHTML = `<div class="lbl-maker">
          <input class="inp" maxlength="18" placeholder="พิมพ์ข้อความของเธอ…" value="${esc(lbl.text)}">
          <div class="chips">${LABEL_STYLES.map(st => `<button class="chip ${st === lbl.style ? 'on' : ''}" data-st="${st}">${stk(`l:${st}:${lbl.col}:Aa`)}</button>`).join('')}</div>
          <div class="dots">${COLORS.map(c => `<button class="dot ${c.id === lbl.col ? 'on' : ''}" data-col="${c.id}" style="background:${c.bg}" aria-label="${c.name}"></button>`).join('')}</div>
          <div class="lbl-preview">${stk(labelRef())}</div>
          <button class="btn pri" data-use>${icon('check')} ใช้สติกเกอร์นี้</button>
        </div><h4 class="sp-sub">สติกเกอร์ข้อความสำเร็จรูป</h4>
        <div class="sp-grid labels">${PRESETS.map(([st, c, t]) => `<button class="sp-item wide" data-ref="${esc(`l:${st}:${c}:${t}`)}">${stk(`l:${st}:${c}:${t}`)}</button>`).join('')}</div>`;
        const inp = body.querySelector('input');
        const refresh = () => { body.querySelector('.lbl-preview').innerHTML = stk(labelRef()); };
        inp.oninput = () => { lbl.text = inp.value.trim(); refresh(); };
        body.querySelector('.chips').onclick = e => { const b = e.target.closest('[data-st]'); if (!b) return; lbl.style = b.dataset.st; show('text'); };
        body.querySelector('.dots').onclick = e => { const b = e.target.closest('[data-col]'); if (!b) return; lbl.col = b.dataset.col; show('text'); };
        body.querySelector('[data-use]').onclick = () => { if (!lbl.text) { inp.focus(); return; } choose(labelRef()); };
      } else {
        const c = FLUENT.find(x => x.id === id);
        body.innerHTML = grid(c.items.map(x => 'f:' + x));
      }
    }
    s.el.querySelector('.sp-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) show(b.dataset.tab); });
    body.addEventListener('click', e => { const b = e.target.closest('[data-ref]'); if (b) choose(b.dataset.ref); });
    show(cats[0].id);
  });
}
