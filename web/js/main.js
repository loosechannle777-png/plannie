// Plannie — app shell, router, navigation, reminders popup.
import * as store from './store.js';
import { applyTheme } from './themes.js';
import { setEra, today, addD, dOf, MONTHS_S, mOf, ymd } from './dates.js';
import { settings, byDay, toggleDone, getEvent } from './model.js';
import { icon, mascot, sheet, toast, confetti, sound, buzz, esc, $ } from './ui.js';
import { stk } from './stickers.js';
import { openEditor } from './editor.js';
import * as sync from './sync.js';
import * as notify from './notify.js';
import { itemRow, miniMonth } from './views/common.js';
import * as month from './views/month.js';
import * as week from './views/week.js';
import * as day from './views/day.js';
import * as year from './views/year.js';
import * as settingsView from './views/settings.js';

const VIEWS = { day, week, month, year, settings: settingsView };
const NAV = [['day', 'day', 'วัน'], ['week', 'week', 'สัปดาห์'], ['month', 'month', 'เดือน'], ['year', 'year', 'ปี'], ['settings', 'palette', 'ธีม']];
const state = { view: 'month', date: today() };
const app = {
  installPrompt: null,
  go(view, date, opts = {}) {
    const h = `#/${view}/${date || state.date}`;
    if (location.hash === h) { render(); return; }
    if (opts.keepScroll) keepScroll = scrollY;
    location.hash = h;
  },
  add(fields = {}) { openEditor({ date: state.date, ...fields }); },
  render: () => render(),
};
let keepScroll = null;

function parseHash() {
  const [, v, d] = location.hash.split('/');
  state.view = VIEWS[v] ? v : (localStorage.getItem('plannie.view') || 'month');
  state.date = /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : today();
  localStorage.setItem('plannie.view', state.view);
}

function shell() {
  document.body.innerHTML = `
  <div class="app">
    <aside class="side">
      <div class="brand">${mascot('happy', 'bob')}<div><b>Plannie</b><small>แพลนนี่ · สมุดแพลนน่ารัก</small></div></div>
      <nav class="snav">${NAV.map(([v, ic, n]) => `<button data-view="${v}">${icon(ic)}<span>${n}</span></button>`).join('')}</nav>
      <button class="btn pri big add-big" data-act="add">${icon('plus')} เพิ่มรายการ</button>
      <div class="card side-mini"></div>
      <div class="card side-up"></div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="icon-btn" data-nav="-1" aria-label="ก่อนหน้า">${icon('left')}</button>
        <label class="title-btn"><span class="t-main"></span><small class="t-sub"></small><input type="date" class="jump" aria-label="ไปที่วันที่"></label>
        <button class="icon-btn" data-nav="1" aria-label="ถัดไป">${icon('right')}</button>
        <span class="spacer"></span>
        <div class="seg views">${NAV.slice(0, 4).map(([v, , n]) => `<button data-view="${v}">${n}</button>`).join('')}</div>
        <button class="today-btn" data-act="today" aria-label="วันนี้"><small>วันนี้</small><b>${dOf(today())}</b></button>
        <button class="icon-btn sync-dot" data-view="settings" aria-label="บัญชีและซิงค์">${icon('cloud')}</button>
      </header>
      <main id="view"></main>
    </div>
    <nav class="bnav">${NAV.map(([v, ic, n]) => `<button data-view="${v}">${icon(ic)}<small>${n}</small></button>`).join('')}</nav>
    <button class="fab" data-act="add" aria-label="เพิ่มรายการ">${icon('plus')}</button>
  </div>`;
}

let lastView = '', lastDate = '';
function render() {
  const s = settings();
  setEra(s.era !== 'ce');
  applyTheme(s);
  document.documentElement.dataset.sound = s.sound ? 'on' : 'off';
  if (state.view !== 'day') day.cleanup();
  const V = VIEWS[state.view];
  const el = $('#view');
  const dir = state.view === lastView && state.date !== lastDate ? (state.date > lastDate ? 'next' : 'prev') : 'fade';
  const y = scrollY;
  V.render(el, state.date, app);
  el.className = `v-${state.view}`;
  if (dir !== 'fade' || state.view !== lastView) { el.classList.add('enter-' + dir); }
  const t = V.title(state.date);
  $('.t-main').textContent = t.main;
  $('.t-sub').textContent = t.sub;
  $('.jump').value = state.date;
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === state.view));
  document.body.dataset.page = state.view;
  $('.today-btn b').textContent = dOf(today());
  $('.today-btn').classList.toggle('is-today', state.date === today());
  sidebar();
  if (keepScroll != null) { scrollTo(0, keepScroll); keepScroll = null; }
  else if (state.view !== lastView || dir !== 'fade') scrollTo(0, 0);
  else scrollTo(0, y);
  lastView = state.view; lastDate = state.date;
}

function sidebar() {
  if (!matchMedia('(min-width: 1100px)').matches) return;
  const d = state.date;
  $('.side-mini').innerHTML = `<div class="sm-head"><b>${MONTHS_S[mOf(d)]} ${settings().era === 'ce' ? +d.slice(0, 4) : +d.slice(0, 4) + 543}</b></div>${miniMonth(+d.slice(0, 4), mOf(d), { sel: d })}`;
  const td = today();
  const map = byDay(td, addD(td, 6));
  const rows = [];
  for (let i = 0; i < 7 && rows.length < 9; i++) {
    const dd = addD(td, i);
    for (const it of map.get(dd) || []) if (!it.done && rows.length < 9) rows.push(itemRow(it, { date: i === 0 ? 'วันนี้' : i === 1 ? 'พรุ่งนี้' : `${dOf(dd)} ${MONTHS_S[mOf(dd)]}` }));
  }
  $('.side-up').innerHTML = `<h4>${stk('f:sparkles')} 7 วันข้างหน้า</h4>${rows.join('') || '<p class="muted small">ยังว่างอยู่ ไปเที่ยวกันไหม~</p>'}`;
}

function step(dir) {
  const V = VIEWS[state.view];
  if (state.view === 'settings') return;
  app.go(state.view, V.step(state.date, dir));
}

// ---------- global clicks ----------
document.addEventListener('click', e => {
  const t = e.target;
  const done = t.closest('[data-act="done"]');
  if (done) {
    const row = done.closest('[data-ev]');
    const ev = getEvent(row.dataset.ev); if (!ev) return;
    const on = toggleDone(ev, row.dataset.date);
    if (on) { const r = done.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2); sound('pop'); buzz(15); }
    return;
  }
  const v = t.closest('[data-view]');
  if (v) { app.go(v.dataset.view, state.date); return; }
  const go = t.closest('[data-go]');
  if (go) { app.go(go.dataset.go, go.dataset.date); return; }
  const nav = t.closest('[data-nav]');
  if (nav) { step(+nav.dataset.nav); return; }
  const act = t.closest('[data-act]');
  if (act && act.dataset.act === 'add') { app.add(act.dataset.date ? { date: act.dataset.date } : {}); return; }
  if (act && act.dataset.act === 'today') { app.go(state.view === 'settings' ? 'day' : state.view, today()); return; }
  const item = t.closest('[data-ev]');
  if (item && !t.closest('.sheet')) { openEditor({ id: item.dataset.ev, occDate: item.dataset.date }); }
});
document.addEventListener('change', e => {
  if (e.target.classList.contains('jump') && e.target.value) app.go(state.view === 'settings' ? 'day' : state.view, e.target.value);
});
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select,[contenteditable]') || document.querySelector('.sheet-wrap') || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'arrowleft') step(-1);
  else if (k === 'arrowright') step(1);
  else if (k === 't') app.go(state.view, today());
  else if (k === 'n') { e.preventDefault(); app.add(); }
  else if ({ d: 'day', w: 'week', m: 'month', y: 'year' }[k]) app.go({ d: 'day', w: 'week', m: 'month', y: 'year' }[k], state.date);
});
// swipe left / right to change day / week / month
let sw = null;
document.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' || !e.target.closest('#view') || e.target.closest('input,textarea,.deco-layer,.sheet,.dd-strip,.themes,.pats,.fonts') || document.querySelector('.decorating')) { sw = null; return; }
  sw = { x: e.clientX, y: e.clientY, t: Date.now() };
}, { passive: true });
document.addEventListener('pointerup', e => {
  if (!sw) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8 && Date.now() - sw.t < 700) step(dx < 0 ? 1 : -1);
  sw = null;
}, { passive: true });
document.addEventListener('pointercancel', () => { sw = null; });

// ---------- reminders shown inside the app ----------
function showReminder(m) {
  sound('chime'); buzz([120, 60, 120]);
  const s = sheet(`<div class="dlg remind">${mascot('wow', 'dlg-m bob')}
    ${m.sticker ? `<div class="rm-stk">${stk(m.sticker)}</div>` : ''}
    <h3>${esc(m.title)}</h3><p>${esc(m.body)}</p>
    <div class="row gap"><button class="btn" data-snooze>เลื่อนไป 10 นาที</button><button class="btn pri" data-close>${icon('check')} รับทราบ</button></div>
    ${m.date ? `<button class="btn ghost sm" data-open>เปิดหน้าวันนั้น ${icon('right')}</button>` : ''}</div>`, { cls: 'small' });
  s.el.querySelector('[data-snooze]').onclick = () => {
    s.close();
    toast('อีก 10 นาทีจะเตือนอีกครั้งนะ', stk('f:alarm_clock'));
    setTimeout(() => showReminder({ ...m, body: 'เตือนอีกครั้ง · ' + m.body }), 10 * 60000);
  };
  s.el.querySelector('[data-open]')?.addEventListener('click', () => { s.close(); app.go('day', m.date); });
}

function welcome() {
  if (localStorage.getItem('plannie.welcomed') || store.count()) return;
  const s = sheet(`<div class="dlg welcome">${mascot('love', 'dlg-m bob')}
    <h2>สวัสดีจ้า ฉันชื่อ <b>แพลนนี่</b></h2>
    <p>สมุดแพลนน่ารักๆ ของเธอ จดงานเป็นวัน สัปดาห์ เดือน ปี แปะสติกเกอร์ เปลี่ยนธีม แล้วให้ฉันช่วยเตือนก็ได้นะ</p>
    <ul class="wl"><li>${stk('f:spiral_calendar')} แตะ <b>+</b> เพื่อเพิ่มนัด / สิ่งที่ต้องทำ</li><li>${stk('f:sparkles')} แปะสติกเกอร์ลงวัน หรือกด “ตกแต่งหน้านี้”</li><li>${stk('f:artist_palette')} ไปที่ <b>ธีม</b> เลือกสีที่ชอบ</li><li>${stk('f:mobile_phone')} เชื่อมบัญชีให้มือถือกับคอมตรงกัน</li></ul>
    <div class="row gap"><button class="btn" data-theme-go>เลือกธีมก่อน</button><button class="btn pri" data-close>เริ่มเลย!</button></div></div>`, { cls: 'small', onClose: () => localStorage.setItem('plannie.welcomed', '1') });
  s.el.querySelector('[data-theme-go]').onclick = () => { s.close(); app.go('settings', state.date); };
}

// ---------- boot ----------
async function boot() {
  await store.init();
  applyTheme(settings());
  shell();
  parseHash();
  render();
  addEventListener('hashchange', () => { parseHash(); render(); });
  $('.jump').addEventListener('click', e => { try { e.target.showPicker(); } catch {} });
  let pending = 0;
  store.on(info => {
    if (info.ids && info.ids.includes('settings')) { applyTheme(settings()); }
    const a = document.activeElement;
    const typing = a && a.closest && a.closest('#view') && /^(TEXTAREA|INPUT)$/.test(a.tagName) && a.type !== 'checkbox';
    if (document.querySelector('.decorating') || (typing && !(info.local && a.closest('form.quick')))) { pendingRender = true; return; }
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(render);
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (pendingRender && !document.querySelector('.decorating') && !(document.activeElement && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName))) { pendingRender = false; render(); }
  }, 50));
  document.addEventListener('click', () => setTimeout(() => {
    if (pendingRender && !document.querySelector('.decorating') && !(document.activeElement && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName))) { pendingRender = false; render(); }
  }, 80));
  // midnight rollover
  let lastToday = today();
  setInterval(() => { if (today() !== lastToday) { lastToday = today(); render(); } }, 60000);

  sync.onStatus(st => {
    const dot = document.querySelector('.sync-dot');
    if (dot) { dot.className = `icon-btn sync-dot s-${sync.getSession() ? st.state : 'off'}`; dot.title = st.error || ''; }
  });
  sync.start();
  notify.start(showReminder);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            const t = document.createElement('button');
            t.className = 'update-pill';
            t.innerHTML = `${icon('sparkle')} มีเวอร์ชันใหม่ แตะเพื่ออัปเดต`;
            t.onclick = () => { nw.postMessage('skipWaiting'); };
            document.body.appendChild(t);
          }
        });
      });
    }).catch(e => console.warn('sw', e));
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); app.installPrompt = e; if (state.view === 'settings') render(); });
  if (location.hash === '#/new') openEditor({ date: today() });
  welcome();
  window.__plannie = { store, state, app, render, sync, notify };
}
let pendingRender = false;
boot();
