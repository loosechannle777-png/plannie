// Add / edit sheet for appointments and to-dos.
import { sheet, icon, esc, confirmBox, toast, sound, buzz } from './ui.js';
import { COLORS } from './themes.js';
import { stk, pickSticker } from './stickers.js';
import { newEvent, saveEvent, deleteEvent, getEvent } from './model.js';
import { reminderLabel, toMin, fromMin, wday, addD } from './recur.js';
import { DAYS_S, midDate } from './dates.js';

const TIMED_REM = [0, -5, -15, -30, -60, -120, -1440];
const ALLDAY_REM = [480, 420, -240, -960, -2400];
const REPEATS = [['none', 'ไม่ซ้ำ'], ['daily', 'ทุกวัน'], ['weekdays', 'จันทร์–ศุกร์'], ['weekly', 'ทุกสัปดาห์'], ['weekly2', 'ทุก 2 สัปดาห์'], ['monthly', 'ทุกเดือน'], ['yearly', 'ทุกปี']];

// opts: { id } to edit, or { date, start, kind } for a new one; occDate = the occurrence that was tapped
export function openEditor(opts = {}) {
  const existing = opts.id ? getEvent(opts.id) : null;
  let ev = existing ? structuredClone(existing) : newEvent({ date: opts.date, kind: opts.kind || 'event', ...(opts.start ? { start: opts.start, end: fromMin(Math.min(toMin(opts.start) + 60, 1439)) } : {}) });
  if (!existing && opts.start) ev.allDay = false;
  const occDate = opts.occDate || ev.date;
  const repeatKey = () => !ev.repeat || ev.repeat.f === 'none' ? 'none' : ev.repeat.f === 'weekly' && ev.repeat.i === 2 ? 'weekly2' : ev.repeat.f;

  const s = sheet(`<form class="ed" autocomplete="off">
    <div class="ed-top">
      <button type="button" class="ed-stk" data-act="sticker" aria-label="เลือกสติกเกอร์"></button>
      <input class="ed-title" name="title" maxlength="80" placeholder="${ev.kind === 'task' ? 'ต้องทำอะไรดีน้า…' : 'นัดอะไร / ทำอะไรดี…'}" value="${esc(ev.title)}">
      <button type="button" class="icon-btn" data-close aria-label="ปิด">${icon('close')}</button>
    </div>
    <div class="seg" data-g="kind">
      <button type="button" data-v="event">${stk('f:spiral_calendar')} นัดหมาย / กิจกรรม</button>
      <button type="button" data-v="task">${stk('f:check_mark_button')} สิ่งที่ต้องทำ</button>
    </div>
    <div class="ed-row">${icon('month')}
      <input type="date" name="date" class="inp" value="${ev.date}" required>
      <label class="sw"><input type="checkbox" name="allDay" ${ev.allDay ? 'checked' : ''}><span></span>ทั้งวัน</label>
    </div>
    <div class="ed-row times">${icon('clock')}
      <input type="time" name="start" class="inp" value="${ev.start || '09:00'}"><span class="to">ถึง</span><input type="time" name="end" class="inp" value="${ev.end || ''}">
    </div>
    <div class="ed-row multi">${icon('flag')}<span class="ed-lbl">ถึงวันที่</span><input type="date" name="endDate" class="inp" value="${ev.endDate || ''}"><small class="muted">(ถ้าหลายวัน)</small></div>
    <div class="ed-sec"><h4>สี</h4><div class="dots big">${COLORS.map(c => `<button type="button" class="dot" data-color="${c.id}" style="background:${c.bg}" aria-label="${c.name}"></button>`).join('')}</div></div>
    <div class="ed-sec"><h4>${icon('bell')} แจ้งเตือน</h4><div class="chips rem"></div></div>
    <div class="ed-sec"><h4>${icon('repeat')} ทำซ้ำ</h4>
      <div class="chips rep">${REPEATS.map(([k, n]) => `<button type="button" class="chip" data-rep="${k}">${n}</button>`).join('')}</div>
      <div class="wdays">${DAYS_S.map((d, i) => `<button type="button" class="chip round" data-wd="${i}">${d}</button>`).join('')}</div>
      <div class="ed-row until">${icon('flag')}<span class="ed-lbl">ซ้ำถึง</span><input type="date" name="until" class="inp" value="${ev.repeat?.until || ''}"><small class="muted">(เว้นว่าง = ตลอดไป)</small></div>
    </div>
    <label class="ed-dday"><span class="sw"><input type="checkbox" name="dday" ${ev.dday ? 'checked' : ''}><span></span></span>${stk('f:hourglass_done')} นับถอยหลัง D-day <small class="muted">โชว์ว่าเหลืออีกกี่วัน</small></label>
    <textarea name="note" class="inp note" rows="3" placeholder="โน้ตเพิ่มเติม…">${esc(ev.note || '')}</textarea>
    <div class="ed-foot">
      ${existing ? `<button type="button" class="btn danger ghost" data-act="del">${icon('trash')} ลบ</button>` : ''}
      ${existing ? `<a class="btn ghost sm gcal" target="_blank" rel="noopener" data-act="gcal">${icon('upload')} Google Calendar</a>` : ''}
      <button type="submit" class="btn pri big">${icon('check')} บันทึก</button>
    </div>
  </form>`, { cls: 'tall editor' });

  const f = s.el.querySelector('form');
  const $ = q => f.querySelector(q);
  const sync = () => {
    $('.ed-stk').innerHTML = ev.sticker ? stk(ev.sticker) : `<span class="ed-stk-empty">${icon('sticker')}<small>สติกเกอร์</small></span>`;
    f.querySelectorAll('[data-g=kind] button').forEach(b => b.classList.toggle('on', b.dataset.v === ev.kind));
    f.querySelectorAll('[data-color]').forEach(b => b.classList.toggle('on', b.dataset.color === ev.color));
    const allDay = $('[name=allDay]').checked;
    ev.allDay = allDay;
    $('.times').hidden = allDay;
    $('.multi').hidden = repeatKey() !== 'none';
    const opts = allDay || (ev.kind === 'task' && !ev.start) ? ALLDAY_REM : TIMED_REM;
    const rem = ev.rem || [];
    $('.rem').innerHTML = `<button type="button" class="chip ${rem.length ? '' : 'on'}" data-rem="none">ไม่เตือน</button>` +
      opts.map(o => `<button type="button" class="chip ${rem.includes(o) ? 'on' : ''}" data-rem="${o}">${allDay ? reminderLabel({ allDay: true }, o) : o === 0 ? 'ตรงเวลา' : 'ก่อน ' + reminderLabel({ start: '00:00' }, o)}</button>`).join('');
    const rk = repeatKey();
    f.querySelectorAll('[data-rep]').forEach(b => b.classList.toggle('on', b.dataset.rep === rk));
    $('.wdays').hidden = !(rk === 'weekly' || rk === 'weekly2');
    $('.until').hidden = rk === 'none';
    const days = ev.repeat?.d?.length ? ev.repeat.d : [wday(ev.date)];
    f.querySelectorAll('[data-wd]').forEach(b => b.classList.toggle('on', days.includes(+b.dataset.wd)));
    const g = f.querySelector('[data-act=gcal]');
    if (g) g.href = gcalUrl(ev);
  };
  sync();
  if (!existing) setTimeout(() => $('.ed-title').focus(), 280);

  // switching between timed and all-day changes the reminder presets
  const remapRem = () => {
    const allDay = $('[name=allDay]').checked;
    const opts = allDay ? ALLDAY_REM : TIMED_REM;
    ev.rem = (ev.rem || []).filter(o => opts.includes(o));
    if (!ev.rem.length) ev.rem = [allDay ? 480 : -15];
  };
  $('[name=allDay]').addEventListener('change', () => { remapRem(); sync(); });
  $('[name=date]').addEventListener('change', e => { ev.date = e.target.value || ev.date; sync(); });

  f.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.closest('[data-g=kind]')) { ev.kind = b.dataset.v; $('.ed-title').placeholder = ev.kind === 'task' ? 'ต้องทำอะไรดีน้า…' : 'นัดอะไร / ทำอะไรดี…'; sync(); }
    else if (b.dataset.color) { ev.color = b.dataset.color; buzz(); sync(); }
    else if (b.dataset.rem) {
      const v = b.dataset.rem;
      if (v === 'none') ev.rem = [];
      else { const n = +v; ev.rem = ev.rem.includes(n) ? ev.rem.filter(x => x !== n) : [...ev.rem, n].sort((a, c) => a - c); }
      sync();
    } else if (b.dataset.rep) {
      const k = b.dataset.rep;
      ev.repeat = k === 'none' ? null : { f: k === 'weekly2' ? 'weekly' : k, i: k === 'weekly2' ? 2 : 1, d: k.startsWith('weekly') ? [wday(ev.date)] : [], until: $('[name=until]').value || '' };
      sync();
    } else if (b.dataset.wd) {
      const d = +b.dataset.wd;
      const cur = ev.repeat.d?.length ? ev.repeat.d : [wday(ev.date)];
      const next = cur.includes(d) ? cur.filter(x => x !== d) : [...cur, d].sort();
      ev.repeat = { ...ev.repeat, d: next.length ? next : cur };
      sync();
    } else if (b.dataset.act === 'sticker') {
      const r = await pickSticker({ title: 'สติกเกอร์ของงานนี้', none: !!ev.sticker });
      if (r !== null) { ev.sticker = r; sync(); }
    } else if (b.dataset.act === 'del') {
      const rep = ev.repeat && ev.repeat.f !== 'none';
      if (rep) {
        const choice = await chooseDelete(occDate);
        if (!choice) return;
        deleteEvent(existing, occDate, choice === 'all');
      } else {
        if (!await confirmBox(`ลบ “${esc(ev.title || 'รายการนี้')}” ใช่ไหม?`, { ok: 'ลบเลย', danger: true })) return;
        deleteEvent(existing, occDate, true);
      }
      toast('ลบแล้วจ้า', stk('f:sparkles'));
      s.close();
    }
  });

  f.addEventListener('submit', e => {
    e.preventDefault();
    const fd = new FormData(f);
    ev.title = (fd.get('title') || '').trim() || (ev.kind === 'task' ? 'สิ่งที่ต้องทำ' : 'นัดหมาย');
    ev.date = fd.get('date') || ev.date;
    ev.allDay = !!fd.get('allDay');
    ev.start = ev.allDay ? '' : fd.get('start') || '09:00';
    ev.end = ev.allDay ? '' : fd.get('end') || '';
    if (ev.end && ev.start && ev.end <= ev.start) ev.end = '';
    ev.endDate = repeatKey() === 'none' && fd.get('endDate') > ev.date ? fd.get('endDate') : '';
    if (ev.repeat) ev.repeat.until = fd.get('until') || '';
    ev.note = fd.get('note') || '';
    ev.dday = !!fd.get('dday');
    if (!ev.allDay && ev.rem.some(o => o > 0)) ev.rem = ev.rem.filter(o => o <= 0);
    saveEvent(ev);
    sound('pop');
    toast(existing ? 'บันทึกแล้ว ✨' : `เพิ่ม “${esc(ev.title)}” แล้ว`, ev.sticker ? stk(ev.sticker) : '');
    s.close();
  });
  return s;
}

function chooseDelete(date) {
  return new Promise(res => {
    const s = sheet(`<div class="dlg"><h3>ลบรายการที่ทำซ้ำ</h3>
      <button class="btn block" data-v="one">${icon('trash')} ลบเฉพาะวันที่ ${midDate(date)}</button>
      <button class="btn block danger" data-v="all">${icon('trash')} ลบทั้งหมดทุกครั้ง</button>
      <button class="btn block ghost" data-close>ยกเลิก</button></div>`, { cls: 'small', onClose: v => res(v || null) });
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) s.close(b.dataset.v); });
  });
}

// "add to Google Calendar" link so the phone's own calendar can remind too
function gcalUrl(ev) {
  const z = d => d.replace(/-/g, '');
  const t = s => s.replace(':', '') + '00';
  let dates;
  if (ev.allDay || !ev.start) dates = `${z(ev.date)}/${z(addD(ev.endDate || ev.date, 1))}`;
  else dates = `${z(ev.date)}T${t(ev.start)}/${z(ev.date)}T${t(ev.end || fromMin(Math.min(toMin(ev.start) + 60, 1439)))}`;
  const p = new URLSearchParams({ action: 'TEMPLATE', text: ev.title || '', dates, details: ev.note || '', ctz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  return 'https://calendar.google.com/calendar/render?' + p;
}
