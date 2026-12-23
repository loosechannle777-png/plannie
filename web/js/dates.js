// Thai calendar names + formatting for the app.
import { addD, dnum, dstr, wday } from './recur.js';

export const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
export const MONTHS_S = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const DAYS_S = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
// Thai colour of each weekday (สีประจำวัน)
export const DAY_COLORS = ['#ff6b6b', '#f7c933', '#ff8cc6', '#4ccf6e', '#ff9a3c', '#53aef5', '#9a78f5'];

const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export { addD, wday };
export const ym = s => s.slice(0, 7);
export const yOf = s => +s.slice(0, 4);
export const mOf = s => +s.slice(5, 7) - 1;
export const dOf = s => +s.slice(8, 10);
export const dim = (y, m0) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
export const first = (y, m0) => `${y}-${pad(m0 + 1)}-01`;

export function addMonths(s, n) {
  let y = yOf(s), m = mOf(s) + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return `${y}-${pad(m + 1)}-${pad(Math.min(dOf(s), dim(y, m)))}`;
}
export const startOfWeek = (s, ws) => addD(s, -((wday(s) - ws + 7) % 7));
export function monthGrid(y, m0, ws, rows = 6) {
  const st = startOfWeek(first(y, m0), ws);
  const n = dnum(st);
  return Array.from({ length: rows * 7 }, (_, i) => dstr(n + i));
}
export function rowsNeeded(y, m0, ws) {
  const lead = (wday(first(y, m0)) - ws + 7) % 7;
  return Math.ceil((lead + dim(y, m0)) / 7);
}
export const weekDays = (s, ws) => { const st = startOfWeek(s, ws); return Array.from({ length: 7 }, (_, i) => addD(st, i)); };
export function isoWeek(s) {
  const n = dnum(s), w = (wday(s) + 6) % 7; // Monday = 0
  const thu = n - w + 3;
  const y = dstr(thu).slice(0, 4);
  return Math.floor((thu - dnum(`${y}-01-01`)) / 7) + 1;
}

// settings-aware formatting; `opt` comes from the settings doc
let be = true;
export const setEra = v => { be = v; };
export const yearLabel = y => be ? y + 543 : y;
export const longDate = s => `${DAYS[wday(s)]}ที่ ${dOf(s)} ${MONTHS[mOf(s)]} ${yearLabel(yOf(s))}`;
export const midDate = s => `${dOf(s)} ${MONTHS[mOf(s)]} ${yearLabel(yOf(s))}`;
export const shortDate = s => `${dOf(s)} ${MONTHS_S[mOf(s)]}`;
export const relDay = s => {
  const d = Math.round((dnum(s) - dnum(today())));
  return d === 0 ? 'วันนี้' : d === 1 ? 'พรุ่งนี้' : d === -1 ? 'เมื่อวาน' : '';
};
export function ddayLabel(s) {
  const d = dnum(s) - dnum(today());
  return d === 0 ? 'D-DAY' : d > 0 ? `D-${d}` : `D+${-d}`;
}
