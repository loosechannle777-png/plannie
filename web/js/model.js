// App data helpers on top of store.js
import * as store from './store.js';
import { occurrences, toMin, isTimed, addD } from './recur.js';
import { uid } from './ui.js';
import { HOLIDAYS } from './holidays.js';

export const DEFAULT_SETTINGS = {
  id: 'settings', type: 'set', theme: 'strawberry', pattern: '', font: 'Mali', weekStart: 0, era: 'be',
  holidays: true, dayColors: true, sound: true, defaultRem: [-15], name: '', avatar: '',
};
export const settings = () => ({ ...DEFAULT_SETTINGS, ...(store.get('settings') || {}) });
export const saveSettings = fields => store.patch('settings', 'set', { ...settings(), ...fields });

export const events = () => store.all('ev');
export const getEvent = id => store.get(id);

// all occurrences between from..to, grouped by the day they are shown on
export function byDay(from, to) {
  const map = new Map();
  for (const ev of events()) {
    for (const o of occurrences(ev, from, to)) {
      const item = { ev, date: o.date, day: o.day, idx: o.idx, len: o.len, done: !!(ev.done && ev.done[o.date]) };
      if (!map.has(o.day)) map.set(o.day, []);
      map.get(o.day).push(item);
    }
  }
  for (const list of map.values()) list.sort(sortItems);
  return map;
}
export const itemsOn = d => byDay(d, d).get(d) || [];
export function sortItems(a, b) {
  const ta = isTimed(a.ev) && !a.idx ? toMin(a.ev.start) : -1, tb = isTimed(b.ev) && !b.idx ? toMin(b.ev.start) : -1;
  if (ta !== tb) return ta - tb;
  if (a.done !== b.done) return a.done ? 1 : -1;
  return (a.ev.created || 0) - (b.ev.created || 0);
}

export function newEvent(fields = {}) {
  const s = settings();
  return {
    id: 'ev_' + uid(), type: 'ev', kind: 'event', title: '', date: fields.date, allDay: !fields.start, start: fields.start || '',
    end: fields.end || '', color: 'rose', sticker: '', note: '', rem: fields.start ? [...s.defaultRem] : [480],
    repeat: null, exDates: [], done: {}, dday: false, created: Date.now(), ...fields,
  };
}
export const saveEvent = ev => store.put(ev);

export function toggleDone(ev, date) {
  const done = { ...(ev.done || {}) };
  if (done[date]) delete done[date]; else done[date] = Date.now();
  store.put({ ...ev, done });
  return !!done[date];
}
// delete one occurrence of a repeating event, or the whole thing
export function deleteEvent(ev, date, all = true) {
  if (all || !ev.repeat || ev.repeat.f === 'none') return store.remove(ev.id);
  store.put({ ...ev, exDates: [...(ev.exDates || []), date] });
}

export const dayDoc = d => store.get('day:' + d) || { id: 'day:' + d, type: 'day', date: d, stamps: [], deco: [], mood: '', note: '' };
export const saveDay = (d, fields) => store.patch('day:' + d, 'day', { ...dayDoc(d), ...fields });
export const monthDoc = m => store.get('month:' + m) || { id: 'month:' + m, type: 'month', cover: '', note: '' };
export const saveMonth = (m, fields) => store.patch('month:' + m, 'month', { ...monthDoc(m), ...fields });
export const yearDoc = y => store.get('year:' + y) || { id: 'year:' + y, type: 'year', cover: '', goals: [] };
export const saveYear = (y, fields) => store.patch('year:' + y, 'year', { ...yearDoc(y), ...fields });

export function holidaysOn(d) {
  if (!settings().holidays) return [];
  return HOLIDAYS[d] || [];
}
export const isHoliday = d => holidaysOn(d).some(h => h[2] === 1);

// D-day items from today on (events marked dday), nearest first
export function ddays(fromDate, limit = 6) {
  const out = [];
  for (const ev of events()) {
    if (!ev.dday) continue;
    const occ = (occurrences(ev, fromDate, addD(fromDate, 62)).find(o => !o.idx))
      || occurrences(ev, fromDate, addYears(fromDate, 3)).find(o => !o.idx);
    if (occ) out.push({ ev, date: occ.date });
  }
  out.sort((a, b) => a.date < b.date ? -1 : 1);
  return out.slice(0, limit);
}
const addYears = (d, n) => `${+d.slice(0, 4) + n}${d.slice(4)}`;
