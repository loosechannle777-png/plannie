// Year view: yearly goals + 12 mini months.
import { esc, icon, uid, confetti, sound } from '../ui.js';
import { stk, pickSticker } from '../stickers.js';
import { MONTHS, yearLabel, yOf, today, addMonths } from '../dates.js';
import { byDay, yearDoc, saveYear, monthDoc } from '../model.js';
import { miniMonth } from './common.js';

export const title = d => ({ main: `ปี ${yearLabel(yOf(d))}`, sub: yOf(d) !== yOf(today()) ? '' : 'ปีนี้' });
export const step = (d, dir) => addMonths(d, dir * 12);

export function render(el, d, app) {
  const y = yOf(d);
  const map = byDay(`${y - 1}-12-20`, `${y + 1}-01-10`);
  const doc = yearDoc(y);
  const goals = doc.goals || [];
  const done = goals.filter(g => g.done).length;
  const curM = today().slice(0, 7);

  el.innerHTML = `<section class="year-view">
    <div class="goals card">
      <div class="goals-head">
        <button class="cover-btn big" data-act="ycover" aria-label="สติกเกอร์ประจำปี">${doc.cover ? stk(doc.cover) : stk('f:glowing_star')}</button>
        <div><h3>เป้าหมายปี ${yearLabel(y)}</h3><p class="muted small">${goals.length ? `สำเร็จแล้ว ${done} จาก ${goals.length} ข้อ` : 'ปีนี้อยากทำอะไรให้สำเร็จบ้าง?'}</p></div>
      </div>
      ${goals.length ? `<div class="progress"><i style="width:${done / goals.length * 100}%"></i></div>` : ''}
      <div class="glist">${goals.map(g => `<div class="goal ${g.done ? 'done' : ''}" data-g="${g.id}">
        <button class="chk" data-act="gdone" aria-label="สำเร็จ">${icon('check')}</button>
        <button class="g-stk" data-act="gstk">${g.s ? stk(g.s) : icon('sticker')}</button>
        <span class="g-text">${esc(g.text)}</span>
        <button class="icon-btn sm" data-act="gdel" aria-label="ลบ">${icon('close')}</button></div>`).join('')}</div>
      <form class="quick" data-goal><input class="inp" name="t" maxlength="80" placeholder="+ เพิ่มเป้าหมาย เช่น อ่านหนังสือ 12 เล่ม"><button class="btn sm pri" aria-label="เพิ่ม">${icon('plus')}</button></form>
    </div>
    <div class="months">${MONTHS.map((n, m0) => {
      const key = `${y}-${String(m0 + 1).padStart(2, '0')}`;
      const md = monthDoc(key);
      let count = 0;
      for (const [k, v] of map) if (k.startsWith(key)) count += v.length;
      return `<div class="mini card ${key === curM ? 'now' : ''}">
        <button class="mini-head" data-go="month" data-date="${key}-01"><b>${n}</b>${md.cover ? stk(md.cover) : ''}${count ? `<small>${count} รายการ</small>` : ''}</button>
        ${miniMonth(y, m0, { link: 'month', dots: map })}
      </div>`;
    }).join('')}</div>
  </section>`;

  const setGoals = list => saveYear(y, { goals: list });
  el.querySelector('[data-goal]').addEventListener('submit', e => {
    e.preventDefault();
    const t = e.target.t.value.trim(); if (!t) return;
    setGoals([...goals, { id: uid(), text: t, done: false, s: '' }]);
    sound('pop');
  });
  el.firstElementChild.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'ycover') { const r = await pickSticker({ title: 'สติกเกอร์ประจำปี', none: !!doc.cover }); if (r !== null) saveYear(y, { cover: r }); return; }
    const id = b.closest('[data-g]')?.dataset.g; if (!id) return;
    const list = goals.map(g => ({ ...g }));
    const g = list.find(x => x.id === id);
    if (act === 'gdone') { g.done = !g.done; if (g.done) { const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 20); sound('chime'); } setGoals(list); }
    else if (act === 'gdel') setGoals(list.filter(x => x.id !== id));
    else if (act === 'gstk') { const r = await pickSticker({ title: 'สติกเกอร์ของเป้าหมาย', none: !!g.s }); if (r !== null) { g.s = r; setGoals(list); } }
  });
}
