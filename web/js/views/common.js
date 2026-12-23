// Pieces shared by several views.
import { esc, icon, mascot } from '../ui.js';
import { stk } from '../stickers.js';
import { isTimed, toMin } from '../recur.js';
import { ddayLabel, DAYS_S, DAY_COLORS, today, monthGrid, rowsNeeded, MONTHS } from '../dates.js';
import { colorOf } from '../themes.js';
import { holidaysOn, settings, dayDoc, byDay } from '../model.js';

export function timeText(it) {
  const ev = it.ev;
  if (it.len > 1) return `วันที่ ${it.idx + 1}/${it.len}`;
  if (!isTimed(ev)) return ev.kind === 'task' ? '' : 'ทั้งวัน';
  return ev.end ? `${ev.start}–${ev.end}` : ev.start;
}

export function itemRow(it, { date = false } = {}) {
  const ev = it.ev, c = colorOf(ev.color);
  const sub = [timeText(it), date ? date : ''].filter(Boolean).join(' · ');
  const flags = `${ev.rem && ev.rem.length ? icon('bell', 'tiny') : ''}${ev.repeat && ev.repeat.f !== 'none' ? icon('repeat', 'tiny') : ''}${ev.note ? icon('note', 'tiny') : ''}`;
  return `<div class="item ${it.done ? 'done' : ''} ${ev.kind}" data-ev="${ev.id}" data-date="${it.date}" style="--cb:${c.bg};--ci:${c.ink}">
    ${ev.kind === 'task' ? `<button class="chk" data-act="done" aria-label="ทำเสร็จแล้ว">${icon('check')}</button>` : '<span class="bar"></span>'}
    ${ev.sticker ? `<span class="it-stk">${stk(ev.sticker)}</span>` : ''}
    <span class="it-main"><b>${esc(ev.title)}</b>${sub || flags ? `<small>${esc(sub)} ${flags}</small>` : ''}</span>
    ${ev.dday && !it.idx ? `<span class="dd-badge">${ddayLabel(it.date)}</span>` : ''}
  </div>`;
}

export function emptyState(text, pose = 'happy') {
  return `<div class="empty">${mascot(pose, 'bob')}<p>${text}</p></div>`;
}

export function weekHead(ws, { short = true } = {}) {
  const dc = settings().dayColors;
  return Array.from({ length: 7 }, (_, i) => {
    const d = (ws + i) % 7;
    return `<span class="wh ${d === 0 ? 'sun' : ''}">${DAYS_S[d]}${dc ? `<i style="background:${DAY_COLORS[d]}"></i>` : ''}</span>`;
  }).join('');
}

// small month calendar used on the sidebar (desktop) and in the year view
export function miniMonth(y, m0, { sel = '', link = 'day', dots = null } = {}) {
  const s = settings(), ws = +s.weekStart;
  const rows = rowsNeeded(y, m0, ws);
  const days = monthGrid(y, m0, ws, rows);
  const td = today();
  const map = dots || byDay(days[0], days[days.length - 1]);
  return `<div class="mini-grid">${weekHead(ws)}${days.map(d => {
    const out = +d.slice(5, 7) - 1 !== m0;
    if (out) return '<span class="md out"></span>';
    const items = map.get(d) || [];
    const hol = holidaysOn(d).some(h => h[2]);
    const col = items.length ? colorOf(items[0].ev.color).bg : '';
    const stamp = dayDoc(d).stamps?.[0];
    return `<button class="md ${d === td ? 'today' : ''} ${d === sel ? 'sel' : ''} ${hol ? 'hol' : ''} ${items.length ? 'has' : ''}" data-go="${link}" data-date="${d}" style="${col ? `--dot:${col}` : ''}" aria-label="${d}">${+d.slice(8)}${stamp && !items.length ? '<i class="st-dot"></i>' : ''}</button>`;
  }).join('')}</div>`;
}

export const monthName = m0 => MONTHS[m0];
