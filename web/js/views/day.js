// Day page: header with mood, day stickers, to-do list, timeline, journal, free sticker decorations.
import { esc, icon, debounce, sheet, sound } from '../ui.js';
import { stk, pickSticker, MOODS } from '../stickers.js';
import { DAYS, MONTHS, MONTHS_S, DAY_COLORS, yearLabel, yOf, mOf, dOf, wday, addD, today, relDay, nowMin, shortDate } from '../dates.js';
import { itemsOn, settings, dayDoc, saveDay, holidaysOn, newEvent, saveEvent } from '../model.js';
import { isTimed, toMin, fromMin } from '../recur.js';
import { itemRow, emptyState } from './common.js';
import { layout, block } from './week.js';
import { mountDeco } from '../deco.js';

const HOUR = 56;
export const title = d => ({ main: `${dOf(d)} ${MONTHS[mOf(d)]}`, sub: `วัน${DAYS[wday(d)]} · ${yearLabel(yOf(d))}` });
export const step = (d, dir) => addD(d, dir);

let deco = null;
export function cleanup() { deco?.destroy(); deco = null; }

export function render(el, d, app) {
  cleanup();
  const s = settings();
  const items = itemsOn(d);
  const doc = dayDoc(d);
  const hol = holidaysOn(d);
  const w = wday(d);
  const todos = items.filter(it => !isTimed(it.ev) || it.idx > 0);
  const timed = items.filter(it => isTimed(it.ev) && !it.idx);
  const done = todos.filter(t => t.ev.kind === 'task' && t.done).length, tasks = todos.filter(t => t.ev.kind === 'task').length;
  const minH = Math.min(7, ...timed.map(it => Math.floor(toMin(it.ev.start) / 60)));
  const maxH = Math.max(22, ...timed.map(it => Math.ceil((it.ev.end ? toMin(it.ev.end) : toMin(it.ev.start) + 60) / 60)));
  const hours = Array.from({ length: maxH - minH }, (_, i) => minH + i);
  const isToday = d === today();
  const mood = MOODS.find(m => m[0] === doc.mood);

  el.innerHTML = `<section class="day-view paper">
    <div class="day-head card" style="--dc:${DAY_COLORS[w]}">
      <div class="big-date"><b>${dOf(d)}</b><small>${MONTHS_S[mOf(d)]}</small></div>
      <div class="dh-text">
        <h2>วัน${DAYS[w]} ${relDay(d) ? `<span class="rel">${relDay(d)}</span>` : ''}</h2>
        <p>${dOf(d)} ${MONTHS[mOf(d)]} ${yearLabel(yOf(d))}</p>
        ${hol.map(h => `<p class="hol-line">${stk(h[2] ? 'f:party_popper' : 'f:star')}<span>${esc(h[0])}</span></p>`).join('')}
      </div>
      <button class="mood-btn" data-act="mood">${mood ? stk('f:' + mood[0]) : icon('smile')}<small>${mood ? mood[1] : 'อารมณ์วันนี้'}</small></button>
    </div>
    <div class="stamp-row card">
      <span class="row-lbl">${icon('sticker')} สติกเกอร์ประจำวัน</span>
      <div class="stamps">${(doc.stamps || []).map((r, i) => `<button class="stamp" data-act="stamp" data-i="${i}">${stk(r)}</button>`).join('')}
      ${(doc.stamps || []).length < 3 ? `<button class="stamp add" data-act="stamp" data-i="${(doc.stamps || []).length}">${icon('plus')}</button>` : ''}</div>
      <button class="btn sm deco-btn" data-act="decorate">${icon('sparkle')} ตกแต่งหน้านี้</button>
    </div>
    <div class="todo card">
      <h3>${stk('f:check_mark_button')} สิ่งที่ต้องทำ & ทั้งวัน ${tasks ? `<span class="prog">${done}/${tasks}</span>` : ''}</h3>
      ${tasks ? `<div class="progress"><i style="width:${done / tasks * 100}%"></i></div>` : ''}
      <form class="quick" data-quick><input class="inp" name="t" maxlength="80" placeholder="+ พิมพ์สิ่งที่ต้องทำ แล้วกด Enter" enterkeyhint="done"><button class="btn sm pri" aria-label="เพิ่ม">${icon('plus')}</button></form>
      <div class="list">${todos.length ? todos.map(it => itemRow(it)).join('') : '<p class="muted center small">ยังไม่มีสิ่งที่ต้องทำ — พิมพ์ด้านบนได้เลย</p>'}</div>
    </div>
    <div class="timeline card">
      <h3>${stk('f:alarm_clock')} ตารางเวลา <button class="btn sm ghost" data-act="add" data-date="${d}">${icon('plus')} เพิ่มนัด</button></h3>
      <div class="tline" style="height:${hours.length * HOUR}px">
        ${hours.map((h, i) => `<div class="tline-h" data-h="${h}" style="top:${i * HOUR}px"><span>${fromMin(h * 60)}</span></div>`).join('')}
        <div class="tline-col">${layout(timed).map(x => block({ ...x, s: x.s - minH * 60, e: x.e - minH * 60 }, false, HOUR)).join('')}
        ${isToday && nowMin() >= minH * 60 && nowMin() <= maxH * 60 ? `<div class="now" style="top:${(nowMin() - minH * 60) / 60 * HOUR}px"><i></i></div>` : ''}</div>
      </div>
      ${!timed.length ? '<p class="muted center small">แตะช่องเวลาเพื่อเพิ่มนัดได้เลย</p>' : ''}
    </div>
    <div class="journal card">
      <h3>${stk('f:notebook_with_decorative_cover')} บันทึกวันนี้</h3>
      <textarea class="inp lined" rows="5" placeholder="วันนี้เป็นยังไงบ้าง… เล่าให้แพลนนี่ฟังหน่อย">${esc(doc.note || '')}</textarea>
    </div>
  </section>`;

  const page = el.querySelector('.day-view');
  deco = mountDeco(page, d);

  const ta = el.querySelector('.journal textarea');
  const saveNote = debounce(() => saveDay(d, { note: ta.value }), 700);
  ta.addEventListener('input', saveNote);
  ta.addEventListener('blur', () => { if ((dayDoc(d).note || '') !== ta.value) saveDay(d, { note: ta.value }); });

  el.querySelector('[data-quick]').addEventListener('submit', e => {
    e.preventDefault();
    const t = e.target.t.value.trim(); if (!t) return;
    saveEvent(newEvent({ date: d, kind: 'task', title: t, allDay: true, rem: [] }));
    sound('pop');
    app.refocusQuick = true;
  });
  if (app.refocusQuick) { app.refocusQuick = false; el.querySelector('[data-quick] input').focus(); }

  el.querySelector('.tline').addEventListener('click', e => {
    if (e.target.closest('.blk')) return;
    const r = el.querySelector('.tline').getBoundingClientRect();
    const min = minH * 60 + Math.floor((e.clientY - r.top) / HOUR * 2) * 30;
    app.add({ date: d, start: fromMin(Math.max(0, Math.min(min, 23 * 60 + 30))) });
  });

  page.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const act = b.dataset.act;
    if (act === 'decorate') deco.edit();
    else if (act === 'mood') {
      const v = await pickMood(doc.mood);
      if (v !== null) saveDay(d, { mood: v });
    } else if (act === 'stamp') {
      const i = +b.dataset.i, stamps = [...(doc.stamps || [])];
      const r = await pickSticker({ title: `สติกเกอร์วันที่ ${shortDate(d)}`, none: i < stamps.length });
      if (r === null) return;
      if (r === '') stamps.splice(i, 1); else stamps[i] = r;
      saveDay(d, { stamps });
    }
  });
}

function pickMood(cur) {
  return new Promise(res => {
    const s = sheet(`<div class="dlg"><h3>วันนี้รู้สึกยังไงบ้าง?</h3>
      <div class="mood-grid">${MOODS.map(([m, n]) => `<button class="mood ${m === cur ? 'on' : ''}" data-m="${m}">${stk('f:' + m)}<small>${n}</small></button>`).join('')}</div>
      ${cur ? '<button class="btn ghost block" data-m="">ล้างอารมณ์</button>' : ''}</div>`, { cls: 'small', onClose: v => res(v ?? null) });
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { sound('pop'); s.close(b.dataset.m); } });
  });
}
