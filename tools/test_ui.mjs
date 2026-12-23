// UI smoke test: serve web/, open the app in headless Chrome (phone + desktop), add sample data, use the main
// features and save screenshots.  usage: node tools/test_ui.mjs <outDir> [--only=name]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve, sleep } from './chrome.mjs';

const out = path.resolve(process.argv[2] || '_work/shots');
fs.mkdirSync(out, { recursive: true });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const server = await serve(root);
const base = `http://127.0.0.1:${server.port}/`;
const chrome = await launch();
const fails = [];
const check = (ok, msg) => { if (!ok) { fails.push(msg); console.log('FAIL', msg); } else console.log('ok  ', msg); };

const SEED = `(() => {
  const P = window.__plannie, S = P.store;
  const pad = n => String(n).padStart(2, '0');
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const ev = (id, f) => S.put({ id, type: 'ev', kind: 'event', allDay: false, start: '', end: '', color: 'rose', sticker: '', note: '', rem: [], repeat: null, exDates: [], done: {}, dday: false, created: Date.now(), ...f });
  ev('e1', { title: 'เรียนฟิสิกส์', date: day(0), start: '09:00', end: '12:00', color: 'sky', sticker: 'f:atom_symbol', rem: [-15], repeat: { f: 'weekly', i: 1, d: [], until: '' } });
  ev('e2', { title: 'กินข้าวกับแม่', date: day(0), start: '18:30', end: '20:00', color: 'peach', sticker: 'f:steaming_bowl', rem: [-30] });
  ev('e3', { title: 'ส่งรายงานแล็บ', kind: 'task', allDay: true, date: day(3), color: 'lavender', sticker: 'l:burst:rose:ด่วน!', rem: [480, -240], dday: true });
  ev('e4', { title: 'เที่ยวเชียงใหม่', allDay: true, date: day(6), endDate: day(8), color: 'mint', sticker: 'f:airplane' });
  ev('e5', { title: 'วันเกิดเพื่อน', allDay: true, date: day(10), color: 'lilac', sticker: 'f:birthday_cake', repeat: { f: 'yearly', i: 1, d: [], until: '' }, dday: true });
  ev('e6', { title: 'อ่านหนังสือสอบ', kind: 'task', allDay: true, date: day(0), color: 'lemon', sticker: 'f:books' });
  ev('e7', { title: 'ออกกำลังกาย 30 นาที', kind: 'task', allDay: true, date: day(0), color: 'matcha', sticker: 'f:person_running', done: { [day(0)]: 1 } });
  ev('e8', { title: 'ซื้อของเข้าห้อง', kind: 'task', allDay: true, date: day(0), color: 'coral', sticker: 'f:shopping_cart' });
  ev('e9', { title: 'ประชุมแล็บ', date: day(1), start: '13:00', end: '14:30', color: 'teal', sticker: 'f:satellite_antenna', rem: [-15] });
  ev('e10', { title: 'ยิม', date: day(-2), start: '17:00', end: '18:00', color: 'matcha', sticker: 'f:flexed_biceps', repeat: { f: 'weekly', i: 1, d: [1, 3, 5], until: '' } });
  ev('e11', { title: 'สอบไฟนอล', allDay: true, date: day(16), color: 'rose', sticker: 'f:graduation_cap', dday: true });
  ev('e12', { title: 'คาเฟ่กับเพื่อน', date: day(2), start: '15:00', end: '16:30', color: 'sand', sticker: 'f:bubble_tea' });
  S.put({ id: 'day:' + day(0), type: 'day', date: day(0), stamps: ['f:sparkles', 'l:pill:sky:สู้ๆ นะ'], mood: 'smiling_face_with_hearts', note: 'วันนี้อากาศดีมาก ไปเรียนแล้วแวะกินชาไข่มุก 🧋',
    deco: [{ k: 'a', s: 'w:dots:rose', x: .78, y: .05, w: .3, r: 12, z: 2 }, { k: 'b', s: 'f:cherry_blossom', x: .93, y: .35, w: .14, r: -8, z: 3 }, { k: 'c', s: 'l:ribbon:lemon:วันดีๆ', x: .2, y: 1.55, w: .3, r: -6, z: 4 }] });
  S.put({ id: 'day:' + day(-1), type: 'day', date: day(-1), stamps: ['f:cat_face'], mood: 'sleeping_face', deco: [] });
  S.put({ id: 'day:' + day(5), type: 'day', date: day(5), stamps: ['f:strawberry'], mood: '', deco: [] });
  S.put({ id: 'day:' + day(12), type: 'day', date: day(12), stamps: ['f:party_popper', 'f:balloon'], mood: '', deco: [] });
  S.put({ id: 'month:' + day(0).slice(0, 7), type: 'month', cover: 'f:christmas_tree', note: 'เดือนนี้: อ่านหนังสือทุกวัน\\nออกกำลังกาย 3 วัน/สัปดาห์' });
  S.put({ id: 'year:' + day(0).slice(0, 4), type: 'year', cover: 'f:glowing_star', goals: [
    { id: 'g1', text: 'อ่านหนังสือให้ได้ 12 เล่ม', done: false, s: 'f:books' }, { id: 'g2', text: 'ไปเที่ยวทะเลกับครอบครัว', done: true, s: 'f:beach_with_umbrella' },
    { id: 'g3', text: 'จบโปรเจกต์ธีสิส', done: false, s: 'f:graduation_cap' }] });
  localStorage.setItem('plannie.welcomed', '1');
  P.render();
  return day(0);
})()`;

async function phone() {
  const p = await chrome.page({ width: 390, height: 844, dpr: 2 });
  await p.goto(base + 'index.html');
  await sleep(800);
  check(await p.ev(`!!document.querySelector('.welcome')`), 'welcome sheet on first start');
  await p.shot(path.join(out, '01_welcome.png'));
  await p.click('.welcome [data-close]');
  await sleep(400);
  const td = await p.ev(SEED);
  await sleep(900);
  await p.shot(path.join(out, '02_month.png'));
  check(await p.ev(`document.querySelectorAll('.cell .pill').length`) >= 6, 'month shows pills');
  check(await p.ev(`document.querySelectorAll('.dd-chip').length`) >= 2, 'D-day strip');
  await p.shot(path.join(out, '02b_month_full.png'), { full: true });
  // day view
  await p.ev(`location.hash = '#/day/${td}'`); await sleep(900);
  await p.shot(path.join(out, '03_day.png'));
  await p.shot(path.join(out, '03b_day_full.png'), { full: true });
  check(await p.ev(`document.querySelectorAll('.day-view .item').length`) >= 3, 'day lists items');
  check(await p.ev(`document.querySelectorAll('.deco-layer .dk').length`) === 3, 'day deco stickers drawn');
  // tick a task -> confetti + done
  await p.click('.todo .item:not(.done) .chk');
  await sleep(300);
  check(await p.ev(`document.querySelectorAll('.todo .item.done').length`) === 2, 'tick task done');
  // quick add
  await p.click('[data-quick] input');
  await p.type('รดน้ำต้นไม้'); await p.key('Enter'); await sleep(500);
  check(await p.ev(`[...document.querySelectorAll('.todo .item b')].some(b => b.textContent === 'รดน้ำต้นไม้')`), 'quick add task');
  // week + year + settings
  await p.ev(`location.hash = '#/week/${td}'`); await sleep(900);
  await p.shot(path.join(out, '04_week.png'));
  check(await p.ev(`document.querySelectorAll('.blk').length`) >= 3, 'week blocks');
  await p.ev(`location.hash = '#/year/${td}'`); await sleep(900);
  await p.shot(path.join(out, '05_year.png'));
  await p.shot(path.join(out, '05b_year_full.png'), { full: true });
  await p.ev(`location.hash = '#/settings/${td}'`); await sleep(900);
  await p.shot(path.join(out, '06_settings.png'));
  await p.shot(path.join(out, '06b_settings_full.png'), { full: true });
  // editor via FAB
  await p.ev(`location.hash = '#/month/${td}'`); await sleep(700);
  await p.click('.fab'); await sleep(500);
  await p.type('นัดหมอฟัน');
  await p.click('.ed [data-act=sticker]'); await sleep(500);
  await p.shot(path.join(out, '07_picker.png'));
  await p.click('.sp-tab[data-tab=animal]'); await sleep(400);
  await p.shot(path.join(out, '07b_picker_animals.png'));
  await p.click('.sp-item[data-ref="f:rabbit_face"]'); await sleep(500);
  await p.click('.ed [name=allDay]'); await sleep(200);
  await p.click('.ed [data-color=mint]'); await sleep(200);
  await p.shot(path.join(out, '08_editor.png'));
  await p.click('.ed button[type=submit]'); await sleep(700);
  check(await p.ev(`window.__plannie.store.all('ev').some(e => e.title === 'นัดหมอฟัน' && e.sticker === 'f:rabbit_face' && e.color === 'mint' && !e.allDay)`), 'editor saved event');
  // text sticker maker
  await p.click('.ag-stamps [data-act=stamp]'); await sleep(500);
  await p.click('.sp-tab[data-tab=text]'); await sleep(300);
  await p.shot(path.join(out, '09_text_stickers.png'));
  await p.click('.sp-tab[data-tab=washi]'); await sleep(300);
  await p.shot(path.join(out, '09b_washi.png'));
  await p.key('Escape'); await sleep(400);
  // decorate mode
  await p.ev(`location.hash = '#/day/${td}'`); await sleep(800);
  await p.click('[data-act=decorate]'); await sleep(500);
  check(await p.ev(`!!document.querySelector('.decorating') && !!document.querySelector('.deco-bar.open')`), 'decorate mode on');
  await p.ev(`document.querySelector('.dk').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true, pointerId: 5, clientX: 300, clientY: 120}))`);
  await sleep(300);
  await p.shot(path.join(out, '10_decorate.png'));
  await p.click('.deco-bar [data-d=done]'); await sleep(400);
  // dark theme
  await p.ev(`window.__plannie.store.patch('settings', 'set', { theme: 'starry' })`); await sleep(400);
  await p.ev(`location.hash = '#/month/${td}'`); await sleep(800);
  await p.shot(path.join(out, '11_dark_month.png'));
  await p.ev(`window.__plannie.store.patch('settings', 'set', { theme: 'matcha', font: 'Itim' })`); await sleep(400);
  await p.ev(`location.hash = '#/day/${td}'`); await sleep(800);
  await p.shot(path.join(out, '12_matcha_day.png'));
  await p.ev(`window.__plannie.store.patch('settings', 'set', { theme: 'strawberry', font: 'Mali' })`); await sleep(300);
  console.log('phone errors:', p.errors);
  if (p.errors.length) fails.push('phone console errors');
  p.close();
  return td;
}

async function desktop(td) {
  const p = await chrome.page({ width: 1440, height: 900, dpr: 1, mobile: false });
  await p.goto(base + 'index.html');
  await sleep(500);
  await p.ev(`localStorage.setItem('plannie.welcomed','1')`);
  await p.ev(SEED); await sleep(900);
  await p.ev(`location.hash = '#/month/${td}'`); await sleep(900);
  await p.shot(path.join(out, '20_desk_month.png'));
  await p.ev(`location.hash = '#/week/${td}'`); await sleep(900);
  await p.shot(path.join(out, '21_desk_week.png'));
  await p.ev(`location.hash = '#/day/${td}'`); await sleep(900);
  await p.shot(path.join(out, '22_desk_day.png'));
  await p.ev(`location.hash = '#/settings/${td}'`); await sleep(900);
  await p.shot(path.join(out, '23_desk_settings.png'));
  await p.ev(`location.hash = '#/year/${td}'`); await sleep(900);
  await p.shot(path.join(out, '24_desk_year.png'));
  console.log('desktop errors:', p.errors);
  if (p.errors.length) fails.push('desktop console errors');
  p.close();
}

try {
  const td = await phone();
  await desktop(td);
} catch (e) { console.error(e); fails.push(String(e)); }
chrome.close(); server.close();
console.log(fails.length ? `\n${fails.length} problem(s)` : '\nall good');
process.exit(fails.length ? 1 : 0);
