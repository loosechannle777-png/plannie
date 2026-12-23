// Month view: calendar grid with stickers + agenda of the selected day + monthly note.
import { esc, icon, debounce } from '../ui.js';
import { stk, pickSticker } from '../stickers.js';
import { MONTHS, monthGrid, rowsNeeded, today, yearLabel, addMonths, mOf, yOf, ym, longDate, relDay, ddayLabel, shortDate, wday } from '../dates.js';
import { byDay, settings, dayDoc, saveDay, monthDoc, saveMonth, holidaysOn, ddays } from '../model.js';
import { colorOf } from '../themes.js';
import { itemRow, emptyState, weekHead } from './common.js';
import { MOODS } from '../stickers.js';

export const title = d => ({ main: MONTHS[mOf(d)], sub: String(yearLabel(yOf(d))) });
export const step = (d, dir) => addMonths(d, dir);

export function render(el, d, app) {
  const s = settings(), ws = +s.weekStart;
  const y = yOf(d), m0 = mOf(d);
  const rows = rowsNeeded(y, m0, ws);
  const days = monthGrid(y, m0, ws, rows);
  const map = byDay(days[0], days[days.length - 1]);
  const td = today();
  const wide = matchMedia('(min-width: 900px)').matches;
  const maxPills = wide ? 3 : 2;
  const mdoc = monthDoc(ym(d));
  const dd = ddays(td, 8);

  const cells = days.map(day => {
    const out = mOf(day) !== m0;
    const items = map.get(day) || [];
    const hol = holidaysOn(day);
    const pub = hol.some(h => h[2]);
    const ddoc = dayDoc(day);
    const stamps = wide ? (ddoc.stamps || []).slice(0, 2) : (ddoc.stamps || []).filter(r => r.startsWith('f:') || r.startsWith('m:')).slice(0, 1);
    const mood = (wide || !stamps.length) && MOODS.some(m => m[0] === ddoc.mood) ? ddoc.mood : '';
    const pills = items.slice(0, maxPills).map(it => {
      const c = colorOf(it.ev.color);
      return `<span class="pill ${it.done ? 'done' : ''} ${it.len > 1 ? 'span' + (it.idx === 0 ? ' first' : '') + (it.idx === it.len - 1 ? ' last' : '') : ''}" style="--cb:${c.bg};--ci:${c.ink}">${it.ev.sticker && it.ev.sticker.startsWith('f:') ? stk(it.ev.sticker) : ''}<span>${it.idx > 0 && !wide ? '' : esc(it.ev.title)}</span></span>`;
    }).join('');
    return `<button class="cell ${out ? 'out' : ''} ${day === td ? 'today' : ''} ${day === d ? 'sel' : ''} ${pub ? 'hol' : ''} ${(+day.slice(8) === 1) ? 'first' : ''} ${wday(day) === 0 ? 'sunday' : ''}" data-date="${day}">
      <span class="num">${+day.slice(8)}</span>
      ${mood ? `<span class="mood">${stk('f:' + mood)}</span>` : ''}
      ${stamps.length ? `<span class="stamps n${stamps.length}">${stamps.map(r => stk(r)).join('')}</span>` : ''}
      <span class="pills">${pills}${items.length > maxPills ? `<span class="more">+${items.length - maxPills}</span>` : ''}</span>
      ${hol.length && wide ? `<span class="hol-name ${pub ? '' : 'obs'}">${esc(hol[0][1])}</span>` : ''}
    </button>`;
  }).join('');

  const sel = map.get(d) || [];
  const selHol = holidaysOn(d);
  const sd = dayDoc(d);
  el.innerHTML = `<section class="month-view ${wide ? 'wide' : ''}">
    ${dd.length ? `<div class="dd-strip">${dd.map(x => `<button class="dd-chip" data-ev="${x.ev.id}" data-date="${x.date}" style="--cb:${colorOf(x.ev.color).bg};--ci:${colorOf(x.ev.color).ink}">${x.ev.sticker ? stk(x.ev.sticker) : ''}<b>${ddayLabel(x.date)}</b><span>${esc(x.ev.title)}</span></button>`).join('')}</div>` : ''}
    <div class="cal card">
      <div class="cal-head">
        <button class="cover-btn" data-act="cover" aria-label="สติกเกอร์ประจำเดือน">${mdoc.cover ? stk(mdoc.cover) : icon('sticker')}</button>
        <div class="wk-head">${weekHead(ws)}</div>
      </div>
      <div class="grid rows-${rows}">${cells}</div>
    </div>
    <div class="side-col">
      <div class="agenda card">
        <div class="ag-head">
          <div><h3>${relDay(d) ? `<span class="rel">${relDay(d)}</span>` : ''}${esc(longDate(d))}</h3>
          ${selHol.length ? `<p class="hol-line">${selHol.map(h => `${stk(h[2] ? 'f:party_popper' : 'f:star')}<span>${esc(h[0])}</span>`).join('<br>')}</p>` : ''}</div>
          ${sd.mood ? `<span class="ag-mood" title="${esc((MOODS.find(m => m[0] === sd.mood) || [])[1] || '')}">${stk('f:' + sd.mood)}</span>` : ''}
        </div>
        <div class="ag-stamps">
          ${(sd.stamps || []).map((r, i) => `<button class="stamp" data-act="stamp" data-i="${i}">${stk(r)}</button>`).join('')}
          ${(sd.stamps || []).length < 3 ? `<button class="stamp add" data-act="stamp" data-i="${(sd.stamps || []).length}">${icon('plus')}<small>แปะสติกเกอร์</small></button>` : ''}
        </div>
        <div class="list">${sel.length ? sel.map(it => itemRow(it)).join('') : emptyState('วันนี้ยังว่างอยู่เลย~<br>แตะ + เพื่อเพิ่มได้เลยน้า', 'smile')}</div>
        <div class="row gap">
          <button class="btn sm" data-act="add" data-date="${d}">${icon('plus')} เพิ่ม</button>
          <button class="btn sm ghost" data-go="day" data-date="${d}">เปิดหน้าวัน ${icon('right')}</button>
        </div>
      </div>
      <div class="mnote card">
        <h3>${stk('f:memo')} โน้ต & เป้าหมายเดือน${MONTHS[m0]}</h3>
        <textarea class="inp lined" rows="4" placeholder="เดือนนี้อยากทำอะไรบ้าง…">${esc(mdoc.note || '')}</textarea>
      </div>
    </div>
  </section>`;

  const ta = el.querySelector('.mnote textarea');
  const save = debounce(() => saveMonth(ym(d), { note: ta.value }), 600);
  ta.addEventListener('input', save);
  ta.addEventListener('blur', () => saveMonth(ym(d), { note: ta.value }));

  el.querySelector('.grid').addEventListener('click', e => {
    const c = e.target.closest('.cell'); if (!c) return;
    const day = c.dataset.date;
    if (day === d && !wide) { app.go('day', day); return; }
    app.go('month', day, { keepScroll: true });
  });
  el.querySelector('.grid').addEventListener('dblclick', e => {
    const c = e.target.closest('.cell'); if (c) app.go('day', c.dataset.date);
  });
  el.firstElementChild.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'cover') {
      const r = await pickSticker({ title: `สติกเกอร์ประจำเดือน${MONTHS[m0]}`, none: !!mdoc.cover });
      if (r !== null) saveMonth(ym(d), { cover: r });
    } else if (b.dataset.act === 'stamp') {
      const i = +b.dataset.i, stamps = [...(sd.stamps || [])];
      const r = await pickSticker({ title: `สติกเกอร์วันที่ ${shortDate(d)}`, none: i < stamps.length });
      if (r === null) return;
      if (r === '') stamps.splice(i, 1); else stamps[i] = r;
      saveDay(d, { stamps });
    }
  });
}
