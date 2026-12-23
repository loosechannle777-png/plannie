// Week view: 7-day time grid (tap an empty slot to add at that time).
import { esc } from '../ui.js';
import { stk } from '../stickers.js';
import { weekDays, today, DAYS_S, DAY_COLORS, MONTHS_S, yearLabel, yOf, mOf, isoWeek, addD, nowMin, dOf } from '../dates.js';
import { byDay, settings, holidaysOn, dayDoc } from '../model.js';
import { colorOf } from '../themes.js';
import { isTimed, toMin, fromMin } from '../recur.js';

export const HOUR = 52;
export function title(d) {
  const w = weekDays(d, +settings().weekStart);
  const a = w[0], b = w[6];
  const main = mOf(a) === mOf(b) ? `${dOf(a)}–${dOf(b)} ${MONTHS_S[mOf(a)]}` : `${dOf(a)} ${MONTHS_S[mOf(a)]} – ${dOf(b)} ${MONTHS_S[mOf(b)]}`;
  return { main, sub: `สัปดาห์ที่ ${isoWeek(a)} · ${yearLabel(yOf(b))}` };
}
export const step = (d, dir) => addD(d, dir * 7);

// put overlapping timed items side by side
export function layout(items) {
  const evs = items.map(it => {
    const s = toMin(it.ev.start), e = Math.max(s + 30, it.ev.end ? toMin(it.ev.end) : s + 60);
    return { it, s, e, col: 0, cols: 1 };
  }).sort((a, b) => a.s - b.s || b.e - a.e);
  let group = [], end = -1;
  const flush = () => { const n = Math.max(...group.map(g => g.col)) + 1; group.forEach(g => { g.cols = n; }); group = []; };
  for (const x of evs) {
    if (x.s >= end && group.length) flush();
    const used = new Set(group.filter(g => g.e > x.s).map(g => g.col));
    let c = 0; while (used.has(c)) c++;
    x.col = c; group.push(x); end = Math.max(end, x.e);
  }
  if (group.length) flush();
  return evs;
}

export function block(x, compact, hour = HOUR) {
  const ev = x.it.ev, c = colorOf(ev.color);
  const h = Math.max((x.e - x.s) / 60 * hour - 3, 20);
  return `<div class="blk ${x.it.done ? 'done' : ''} ${h < 40 ? 'short' : ''}" data-ev="${ev.id}" data-date="${x.it.date}"
    style="top:${x.s / 60 * hour + 1}px;height:${h}px;left:calc(${x.col / x.cols * 100}% + 2px);width:calc(${100 / x.cols}% - 4px);--cb:${c.bg};--ci:${c.ink}">
    ${ev.sticker && ev.sticker.startsWith('f:') ? stk(ev.sticker) : ''}<b>${esc(ev.title)}</b>${!compact && h >= 40 ? `<small>${ev.start}${ev.end ? '–' + ev.end : ''}</small>` : ''}</div>`;
}

export function render(el, d, app) {
  const s = settings(), ws = +s.weekStart;
  const days = weekDays(d, ws);
  const map = byDay(days[0], days[6]);
  const td = today();
  const narrow = !matchMedia('(min-width: 700px)').matches;
  const hours = Array.from({ length: 24 }, (_, h) => h);
  const nm = nowMin();

  const head = days.map(day => {
    const w = (new Date(day + 'T00:00').getDay());
    const hol = holidaysOn(day).some(h => h[2]);
    const st = dayDoc(day).stamps?.[0];
    return `<button class="tg-day ${day === td ? 'today' : ''} ${day === d ? 'sel' : ''} ${hol || w === 0 ? 'hol' : ''}" data-go="day" data-date="${day}">
      <small>${DAYS_S[w]}${s.dayColors ? `<i style="background:${DAY_COLORS[w]}"></i>` : ''}</small><b>${+day.slice(8)}</b>${st ? `<span class="tg-st">${stk(st)}</span>` : ''}</button>`;
  }).join('');
  const allDay = days.map(day => {
    const items = (map.get(day) || []).filter(it => !isTimed(it.ev) || it.idx > 0);
    return `<div class="tg-ad" data-date="${day}">${items.map(it => {
      const c = colorOf(it.ev.color);
      return `<span class="pill ${it.done ? 'done' : ''}" data-ev="${it.ev.id}" data-date="${it.date}" style="--cb:${c.bg};--ci:${c.ink}">${it.ev.sticker && it.ev.sticker.startsWith('f:') ? stk(it.ev.sticker) : ''}<span>${esc(it.ev.title)}</span></span>`;
    }).join('')}</div>`;
  }).join('');
  const cols = days.map(day => {
    const items = (map.get(day) || []).filter(it => isTimed(it.ev) && !it.idx);
    return `<div class="tg-col ${day === td ? 'today' : ''}" data-date="${day}">${layout(items).map(x => block(x, narrow)).join('')}
      ${day === td ? `<div class="now" style="top:${nm / 60 * HOUR}px"><i></i></div>` : ''}</div>`;
  }).join('');

  el.innerHTML = `<section class="week-view">
    <div class="tg card">
      <div class="tg-headrow"><span class="tg-gut"></span>${head}</div>
      <div class="tg-adrow"><span class="tg-gut">ทั้งวัน</span>${allDay}</div>
      <div class="tg-scroll"><div class="tg-body" style="height:${24 * HOUR}px">
        <div class="tg-hours">${hours.map(h => `<span style="top:${h * HOUR}px">${h ? fromMin(h * 60) : ''}</span>`).join('')}</div>
        <div class="tg-lines">${hours.map(h => `<i style="top:${h * HOUR}px"></i>`).join('')}</div>
        <div class="tg-cols">${cols}</div>
      </div></div>
    </div>
  </section>`;

  const sc = el.querySelector('.tg-scroll');
  const items = [...map.values()].flat().filter(it => isTimed(it.ev));
  const first = items.length ? Math.min(...items.map(it => toMin(it.ev.start))) : 8 * 60;
  sc.scrollTop = Math.max(0, (Math.min(first, days.includes(td) ? nm : first, 8 * 60) / 60 - .5) * HOUR);

  el.querySelector('.tg-cols').addEventListener('click', e => {
    if (e.target.closest('.blk')) return;
    const col = e.target.closest('.tg-col'); if (!col) return;
    const r = col.getBoundingClientRect();
    const min = Math.floor((e.clientY - r.top) / HOUR * 2) * 30;
    app.add({ date: col.dataset.date, start: fromMin(Math.max(0, Math.min(min, 23 * 60 + 30))) });
  });
  el.querySelector('.tg-adrow').addEventListener('click', e => {
    if (e.target.closest('[data-ev]')) return;
    const c = e.target.closest('.tg-ad'); if (c) app.add({ date: c.dataset.date });
  });
}
