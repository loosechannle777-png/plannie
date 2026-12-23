// Free sticker layer on the day page: drag to move, corner handle (or two fingers) to rotate + resize.
// Positions are stored relative to the page width so they look the same on phone and computer.
import { stk, pickSticker, isImage } from './stickers.js';
import { icon, uid, sound, buzz, toast } from './ui.js';
import { dayDoc, saveDay } from './model.js';

export function mountDeco(page, date) {
  const layer = document.createElement('div');
  layer.className = 'deco-layer';
  page.prepend(layer);
  let items = structuredClone(dayDoc(date).deco || []);
  let editing = false, selected = null;
  let W = page.clientWidth || 360;

  const place = (el, it) => {
    el.style.left = it.x * 100 + '%';
    el.style.top = it.y * W + 'px';
    el.style.zIndex = it.z || 1;
    el.style.setProperty('--w', it.w * W + 'px');
    el.style.transform = `translate(-50%,-50%) rotate(${it.r || 0}deg)`;
  };
  function draw() {
    layer.innerHTML = items.map(it => `<div class="dk ${isImage(it.s) ? 'img' : 'txt'} ${selected === it.k ? 'sel' : ''}" data-k="${it.k}">
      ${stk(it.s)}
      <button class="dh h-del" data-h="del" aria-label="ลบ">${icon('close')}</button>
      <button class="dh h-dup" data-h="dup" aria-label="ทำซ้ำ">${icon('copy')}</button>
      <span class="dh h-rot" data-h="rot" aria-label="หมุน/ย่อขยาย">${icon('rotate')}</span></div>`).join('');
    layer.querySelectorAll('.dk').forEach(el => place(el, items.find(i => i.k === el.dataset.k)));
  }
  const save = () => saveDay(date, { deco: items });
  const ro = new ResizeObserver(() => { const w = page.clientWidth; if (w && Math.abs(w - W) > 1) { W = w; draw(); } });
  ro.observe(page);
  draw();

  // --- gestures ---
  const ptrs = new Map();
  let g = null;
  layer.addEventListener('pointerdown', e => {
    if (!editing) return;
    const el = e.target.closest('.dk'); if (!el) return;
    const it = items.find(i => i.k === el.dataset.k); if (!it) return;
    const h = e.target.closest('[data-h]')?.dataset.h;
    if (h === 'del') { items = items.filter(i => i !== it); selected = null; draw(); save(); sound('tap'); return; }
    if (h === 'dup') {
      const c = { ...it, k: uid(), x: Math.min(.95, it.x + .06), y: it.y + .06, z: maxZ() + 1 };
      items.push(c); selected = c.k; draw(); save(); sound('pop'); return;
    }
    e.preventDefault();
    if (selected !== it.k) { selected = it.k; it.z = maxZ() + 1; draw(); }
    const node = layer.querySelector(`[data-k="${it.k}"]`);
    try { node.setPointerCapture(e.pointerId); } catch {}
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = page.getBoundingClientRect();
    const cx = r.left + it.x * W, cy = r.top + it.y * W;
    if (h === 'rot') g = { mode: 'rot', it, node, cx, cy, a0: Math.atan2(e.clientY - cy, e.clientX - cx), d0: Math.hypot(e.clientX - cx, e.clientY - cy), r0: it.r || 0, w0: it.w };
    else if (ptrs.size === 2) {
      const [p1, p2] = [...ptrs.values()];
      g = { mode: 'pinch', it, node, a0: Math.atan2(p2.y - p1.y, p2.x - p1.x), d0: Math.hypot(p2.x - p1.x, p2.y - p1.y), r0: it.r || 0, w0: it.w };
    } else g = { mode: 'move', it, node, sx: e.clientX, sy: e.clientY, x0: it.x, y0: it.y, moved: false };
  });
  layer.addEventListener('pointermove', e => {
    if (!g || !ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const it = g.it;
    if (g.mode === 'move') {
      it.x = clamp(g.x0 + (e.clientX - g.sx) / W, 0, 1);
      it.y = clamp(g.y0 + (e.clientY - g.sy) / W, 0, page.scrollHeight / W);
      g.moved = true;
    } else if (g.mode === 'rot') {
      const a = Math.atan2(e.clientY - g.cy, e.clientX - g.cx), d = Math.hypot(e.clientX - g.cx, e.clientY - g.cy);
      it.r = snap(g.r0 + (a - g.a0) * 180 / Math.PI);
      it.w = clamp(g.w0 * d / Math.max(g.d0, 1), .05, 1);
    } else if (g.mode === 'pinch' && ptrs.size >= 2) {
      const [p1, p2] = [...ptrs.values()];
      it.r = snap(g.r0 + (Math.atan2(p2.y - p1.y, p2.x - p1.x) - g.a0) * 180 / Math.PI);
      it.w = clamp(g.w0 * Math.hypot(p2.x - p1.x, p2.y - p1.y) / Math.max(g.d0, 1), .05, 1);
    }
    place(g.node, it);
  });
  const end = e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (g && ptrs.size === 0) { save(); g = null; }
    else if (g && g.mode === 'pinch' && ptrs.size === 1) g = null;
  };
  layer.addEventListener('pointerup', end);
  layer.addEventListener('pointercancel', end);
  const maxZ = () => items.reduce((m, i) => Math.max(m, i.z || 1), 1);

  // tap outside a sticker = deselect
  const outside = e => { if (editing && !e.target.closest('.dk') && !e.target.closest('.deco-bar') && selected) { selected = null; draw(); } };
  document.addEventListener('pointerdown', outside, true);

  async function add() {
    const r = await pickSticker({ title: 'แปะสติกเกอร์ตกแต่ง' });
    if (!r) return;
    const rect = page.getBoundingClientRect();
    const vis = (Math.min(innerHeight, rect.bottom) + Math.max(0, rect.top)) / 2 - rect.top;
    const it = { k: uid(), s: r, x: .5 + (Math.random() - .5) * .2, y: clamp(vis / W, .05, page.scrollHeight / W), w: (isImage(r) ? 110 : 150) / W, r: Math.round((Math.random() - .5) * 16), z: maxZ() + 1 };
    items.push(it); selected = it.k; draw(); save();
  }

  function setEditing(on) {
    editing = on;
    page.classList.toggle('decorating', on);
    page.querySelectorAll(':scope > .card, :scope > .day-head').forEach(c => { c.inert = on; });
    if (!on) { selected = null; draw(); }
    let bar = document.querySelector('.deco-bar');
    if (on && !bar) {
      bar = document.createElement('div');
      bar.className = 'deco-bar';
      bar.innerHTML = `<span>✨ <b>โหมดตกแต่ง</b> <small>ลากย้าย · ดึง ${icon('rotate', 'tiny')} หมุน/ย่อขยาย</small></span>
        <button class="btn sm" data-d="add">${icon('plus')} สติกเกอร์</button><button class="btn sm pri" data-d="done">${icon('check')} เสร็จ</button>`;
      document.body.appendChild(bar);
      bar.addEventListener('click', e => {
        const b = e.target.closest('[data-d]'); if (!b) return;
        if (b.dataset.d === 'add') add(); else { setEditing(false); toast('แต่งสวยมากเลย~', stk('f:sparkles')); }
      });
      requestAnimationFrame(() => bar.classList.add('open'));
      buzz();
    } else if (!on && bar) bar.remove();
  }

  return {
    edit: () => { setEditing(true); if (!items.length) add(); },
    destroy: () => { ro.disconnect(); document.removeEventListener('pointerdown', outside, true); document.querySelector('.deco-bar')?.remove(); },
    get editing() { return editing; },
  };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const snap = deg => { const r = ((deg % 360) + 540) % 360 - 180; return Math.abs(r) < 4 ? 0 : Math.round(r); };
