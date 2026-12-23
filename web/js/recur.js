// Pure date / repeat / reminder helpers. Shared by the app and the sync server (no DOM here).
// Dates are 'YYYY-MM-DD' strings in the user's local calendar, times are 'HH:MM'.

const DAY = 864e5;
export const dnum = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
export const dstr = n => new Date(n * DAY).toISOString().slice(0, 10);
export const addD = (s, n) => dstr(dnum(s) + n);
export const dayDiff = (a, b) => dnum(b) - dnum(a);
export const wday = s => (dnum(s) + 4) % 7; // 1970-01-01 was a Thursday
export const toMin = t => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
export const fromMin = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

const isRepeat = ev => !!(ev.repeat && ev.repeat.f && ev.repeat.f !== 'none');
export const spanDays = ev => (!isRepeat(ev) && ev.endDate && ev.endDate > ev.date) ? dayDiff(ev.date, ev.endDate) + 1 : 1;

function occursN(ev, n, start) {
  const r = ev.repeat;
  const iv = Math.max(1, r.i || 1);
  const w = (n + 4) % 7;
  switch (r.f) {
    case 'daily': return (n - start) % iv === 0;
    case 'weekdays': return w >= 1 && w <= 5;
    case 'weekly': {
      const days = r.d && r.d.length ? r.d : [(start + 4) % 7];
      if (!days.includes(w)) return false;
      if (iv === 1) return true;
      const w0 = start - ((start + 4) % 7), w1 = n - w;
      return ((w1 - w0) / 7) % iv === 0;
    }
    case 'monthly': {
      const a = dstr(start), b = dstr(n);
      if (a.slice(8) !== b.slice(8)) return false;
      const months = (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
      return months % iv === 0;
    }
    case 'yearly': {
      const a = dstr(start), b = dstr(n);
      return a.slice(5) === b.slice(5) && (+b.slice(0, 4) - +a.slice(0, 4)) % iv === 0;
    }
  }
  return false;
}

// Occurrences that touch [from, to] (inclusive).
// Each one: { date: start day of that occurrence, day: the day it is shown on, idx, len } (len > 1 = multi-day).
export function occurrences(ev, from, to) {
  const out = [];
  if (!ev || ev.deleted || !ev.date) return out;
  const len = spanDays(ev);
  if (!isRepeat(ev)) {
    for (let i = 0; i < len; i++) {
      const d = addD(ev.date, i);
      if (d >= from && d <= to) out.push({ date: ev.date, day: d, idx: i, len });
    }
    return out;
  }
  const start = dnum(ev.date);
  let n = Math.max(start, dnum(from));
  let end = dnum(to);
  if (ev.repeat.until) end = Math.min(end, dnum(ev.repeat.until));
  const ex = ev.exDates && ev.exDates.length ? new Set(ev.exDates) : null;
  for (; n <= end; n++) {
    if (!occursN(ev, n, start)) continue;
    const d = dstr(n);
    if (ex && ex.has(d)) continue;
    out.push({ date: d, day: d, idx: 0, len: 1 });
  }
  return out;
}

export const occursOn = (ev, s) => occurrences(ev, s, s).length > 0;

// ---- time zones (Intl works in browsers and in Cloudflare Workers) ----
const fmtCache = {};
function exactOffset(ts, tz) {
  let f = fmtCache[tz];
  if (!f) {
    f = fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  }
  const p = {};
  for (const x of f.formatToParts(new Date(ts))) if (x.type !== 'literal') p[x.type] = +x.value;
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ts) / 6e4);
}
// Intl is slow, so remember the offset per UTC day; days with a DST change are computed exactly.
const offCache = new Map();
export function tzOffsetMin(ts, tz) {
  const day = Math.floor(ts / DAY), key = tz + '|' + day;
  let v = offCache.get(key);
  if (v === undefined) {
    const a = exactOffset(day * DAY, tz), b = exactOffset((day + 1) * DAY, tz);
    v = a === b ? a : null;
    if (offCache.size > 4000) offCache.clear();
    offCache.set(key, v);
  }
  return v === null ? exactOffset(ts, tz) : v;
}
// local date + minutes after local midnight -> UTC milliseconds
export function localTs(date, mins, tz) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, mins);
  const off = tzOffsetMin(guess, tz);
  let ts = guess - off * 6e4;
  const off2 = tzOffsetMin(ts, tz);
  if (off2 !== off) ts = guess - off2 * 6e4;
  return ts;
}
export function localDate(ts, tz) { return dstr(Math.floor((ts + tzOffsetMin(ts, tz) * 6e4) / DAY)); }

// ---- reminders ----
// ev.rem is a list of minute offsets from the anchor: the start time for timed items,
// local midnight of the day for all-day items (so +480 = 08:00 that day, -240 = 20:00 the day before).
export const isTimed = ev => !ev.allDay && !!ev.start;
export function reminderLabel(ev, off) {
  if (isTimed(ev)) {
    const b = -off;
    if (b <= 0) return 'ตรงเวลา';
    if (b < 60) return `${b} นาที`;
    if (b < 1440) return `${b / 60} ชม.`;
    return `${Math.round(b / 1440)} วัน`;
  }
  const dayOff = Math.floor(off / 1440), t = fromMin(((off % 1440) + 1440) % 1440);
  if (dayOff === 0) return `วันนั้น ${t}`;
  return `${-dayOff} วันก่อน ${t}`;
}

// Text shown in the notification (same on every device and on the server).
export function reminderText(ev, date, off) {
  const title = [...(ev.title || 'มีนัดจ้า')].slice(0, 80).join('');
  let body;
  if (isTimed(ev)) {
    const b = -off;
    const when = ev.end ? `${ev.start}–${ev.end}` : ev.start;
    if (b <= 0) body = `ถึงเวลาแล้ว! ${when}`;
    else if (b < 60) body = `อีก ${b} นาที · ${when}`;
    else if (b < 1440) body = `อีก ${+(b / 60).toFixed(1)} ชั่วโมง · ${when}`;
    else body = `อีก ${Math.round(b / 1440)} วัน · ${when}`;
  } else {
    const dayOff = Math.floor(off / 1440);
    body = dayOff === 0 ? 'วันนี้นะ ✨' : dayOff === -1 ? 'พรุ่งนี้นะ ✨' : `อีก ${-dayOff} วัน`;
  }
  if (ev.kind === 'task') body += ' · อย่าลืมติ๊กเมื่อทำเสร็จ';
  return { title, body };
}

// All reminder firings between fromTs and toTs (UTC ms) for one event.
export function reminderFirings(ev, fromTs, toTs, tz) {
  const out = [];
  if (!ev || ev.deleted || !ev.rem || !ev.rem.length) return out;
  const anchor = isTimed(ev) ? toMin(ev.start) : 0;
  const minOff = Math.min(...ev.rem), maxOff = Math.max(...ev.rem);
  // occurrence days whose reminders could land inside the window
  const from = addD(localDate(fromTs, tz), Math.floor(-(anchor + maxOff) / 1440) - 1);
  const to = addD(localDate(toTs, tz), Math.ceil(-(anchor + minOff) / 1440) + 1);
  for (const o of occurrences(ev, from, to)) {
    if (o.idx) continue; // multi-day: remind for the first day only
    if (ev.kind === 'task' && ev.done && ev.done[o.date]) continue;
    for (const off of ev.rem) {
      const ts = localTs(o.date, anchor + off, tz);
      if (ts >= fromTs && ts <= toTs) out.push({ key: `${ev.id}|${o.date}|${off}|${anchor}`, ts, date: o.date, off });
    }
  }
  return out;
}
