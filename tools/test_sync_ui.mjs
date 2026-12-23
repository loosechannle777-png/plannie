// Two real browsers (separate profiles = two devices) against the local sync server:
//   (server) npx wrangler dev --local --test-scheduled --port 8787
//   node tools/test_sync_ui.mjs _work/shots
import path from 'node:path';
import fs from 'node:fs';
import { serve, launch, sleep } from './chrome.mjs';

const root = path.resolve('web');
const out = process.argv[2] || '_work/shots';
fs.mkdirSync(out, { recursive: true });
const API = process.env.API || 'http://127.0.0.1:8787';
const s = await serve(root);
const APP = `http://127.0.0.1:${s.port}/`;
let fails = 0;
const check = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fails++; };
const waitFor = async (p, expr, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await p.ev(expr)) return true; } catch {} await sleep(250); } return false; };
const P = 'window.__plannie';
const model = `(await import('./js/model.js'))`;

async function device(opts) {
  const b = await launch();
  const p = await b.page(opts);
  await p.goto(APP);
  await p.ev(`localStorage.setItem('plannie.api', ${JSON.stringify(API)}); localStorage.setItem('plannie.welcomed', '1'); true`);
  await p.goto(APP + '?fresh#/settings'); // a real reload (a hash change alone keeps the welcome sheet open)
  await sleep(500);
  return { b, p };
}
async function fillAuth(p, user, pass, kind) {
  await p.click('[data-auth] input[name=u]'); await p.type(user);
  await p.click('[data-auth] input[name=p]'); await p.type(pass);
  await p.click(`[data-auth] [data-kind=${kind}]`);
}
const synced = p => waitFor(p, `${P}.sync.getStatus().state === 'ok' && ${P}.store.dirtyIds().length === 0`);

const user = 'ui_' + Math.random().toString(36).slice(2, 8), pass = 'mochi-1234';
const A = await device({ width: 390, height: 844, mobile: true });
const B = await device({ width: 1280, height: 820, dpr: 1, mobile: false });
const pa = A.p, pb = B.p;
try {
  console.log('device A (phone): sign up + add things');
  // something made before having an account must survive the sign-up
  await pa.ev(`(async () => { const m = ${model}; m.saveEvent(m.newEvent({ title: 'ทำก่อนสมัคร 📝', date: '2027-01-03', allDay: true })); return true; })()`);
  await fillAuth(pa, user, pass, 'signup');
  check(await waitFor(pa, `!!${P}.sync.getSession()`) && await synced(pa), 'signed up inside the app (password stretched in the browser) and synced');
  await sleep(600);
  await pa.shot(path.join(out, '30_phone_signed_in.png'));
  const today = await pa.ev(`(() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })()`);
  await pa.goto(APP + '#/day/' + today);
  await pa.click('[data-quick] input'); await pa.type('ซื้อของขวัญปีใหม่ 🎁'); await pa.key('Enter');
  await pa.ev(`(async () => { const m = ${model};
    m.saveEvent(m.newEvent({ title: 'ปาร์ตี้ปีใหม่ 🎉', date: '2026-12-31', allDay: false, start: '19:00', end: '22:00', color: 'lavender', sticker: 'f:party_popper', rem: [-60], dday: true }));
    m.saveDay('${today}', { stamps: ['f:sparkles', 'l:pill:rose:สู้ๆ'], mood: 'smiling_face_with_hearts', note: 'บันทึกจากมือถือ' });
    return true; })()`);
  check(await synced(pa), 'quick-added task + event + decorated day uploaded');

  console.log('device B (computer): log in, everything arrives');
  await fillAuth(pb, ' ' + user.toUpperCase() + ' ', pass, 'login');
  await sleep(800);
  if (await pb.ev(`!!document.querySelector('.sheet [data-v="1"]')`)) await pb.click('.sheet [data-v="1"]');
  check(await waitFor(pb, `${P}.store.all('ev').some(e => e.title === 'ซื้อของขวัญปีใหม่ 🎁') && ${P}.store.all('ev').some(e => e.title === 'ทำก่อนสมัคร 📝')`), 'B logged in (username typed in caps + spaces) and got the task and the pre-signup event');
  check(await pb.ev(`(${P}.store.get('day:${today}') || {}).note === 'บันทึกจากมือถือ'`), 'B got the decorated day page (stamps, mood, journal)');
  await pb.goto(APP + '#/month/2026-12-31');
  await sleep(800);
  check(await pb.ev(`document.body.innerText.includes('ปาร์ตี้ปีใหม่')`), 'B month view shows the event created on the phone');
  await pb.shot(path.join(out, '31_desktop_synced_month.png'));

  console.log('edits travel both ways');
  await pb.goto(APP + '#/day/' + today);
  await sleep(500);
  await pb.click('[data-act="done"]');
  check(await synced(pb), 'B ticked the task done and synced');
  await pa.ev(`${P}.sync.syncNow()`);
  check(await waitFor(pa, `(() => { const e = ${P}.store.all('ev').find(e => e.title === 'ซื้อของขวัญปีใหม่ 🎁'); return e && e.done && !!e.done['${today}']; })()`), 'A sees the tick from B');
  await pa.ev(`(async () => { const m = ${model}; m.saveSettings({ theme: 'matcha' }); return true; })()`);
  await synced(pa);
  await pb.ev(`${P}.sync.syncNow()`);
  check(await waitFor(pb, `(async () => (${model}).settings().theme === 'matcha')()`) && await waitFor(pb, `getComputedStyle(document.documentElement).getPropertyValue('--pri').trim() !== ''`), 'theme picked on A is applied on B');
  await pa.ev(`(async () => { const m = ${model}; const e = m.events().find(e => e.title === 'ปาร์ตี้ปีใหม่ 🎉'); m.deleteEvent(e, e.date, true); return true; })()`);
  await synced(pa);
  await pb.ev(`${P}.sync.syncNow()`);
  check(await waitFor(pb, `!${P}.store.all('ev').some(e => e.title === 'ปาร์ตี้ปีใหม่ 🎉')`), 'deleting on A removes it on B');
  // offline edits on both sides: newest wins, nothing lost
  await pa.ev(`(async () => { const m = ${model}; m.saveDay('2027-01-05', { note: 'A offline' }); return true; })()`);
  await sleep(50);
  await pb.ev(`(async () => { const m = ${model}; m.saveDay('2027-01-06', { note: 'B offline' }); return true; })()`);
  await synced(pa); await synced(pb); await pa.ev(`${P}.sync.syncNow()`); await pb.ev(`${P}.sync.syncNow()`);
  check(await waitFor(pa, `(${P}.store.get('day:2027-01-06') || {}).note === 'B offline'`) && await waitFor(pb, `(${P}.store.get('day:2027-01-05') || {}).note === 'A offline'`), 'edits on different days from both devices both survive');

  console.log('profile: nickname, avatar, new password');
  await pa.goto(APP + '#/settings');
  await sleep(500);
  await pa.click('[data-act="profile"]');
  check(await waitFor(pa, `!!document.querySelector('.sheet .prof')`), 'profile sheet opens from the account card');
  await pa.click('.sheet .prof [name=nick]'); await pa.type('มะลิ');
  await pa.click('.sheet [data-p="avatar"]');
  await waitFor(pa, `!!document.querySelector('.sheet .sp-item[data-ref^="f:"]')`);
  check(await pa.ev(`!document.querySelector('[data-tab="washi"]')`), 'avatar picker shows image stickers only');
  await pa.click('.sheet .sp-item[data-ref^="f:"]');
  check(await waitFor(pa, `(async () => { const s = (${model}).settings(); return s.avatar.startsWith('f:') && document.querySelector('.prof-av img'); })()`), 'avatar picked and shown');
  const pass2 = 'mochi-5678';
  await pa.click('.sheet [name=cur]'); await pa.type('wrong-old');
  await pa.click('.sheet [name=np]'); await pa.type(pass2);
  await pa.click('.sheet [name=np2]'); await pa.type(pass2);
  await pa.click('.sheet [data-p="acc"]');
  check(await waitFor(pa, `(() => { const e = document.querySelector('.sheet [data-acc] .err'); return e && !e.hidden && e.textContent.includes('ไม่ถูกต้อง'); })()`) && await pa.ev(`!!${P}.sync.getSession()`), 'wrong current password: Thai error, still logged in');
  await pa.ev(`(() => { document.querySelector('.sheet [name=cur]').value = ''; return true; })()`);
  await pa.click('.sheet [name=cur]'); await pa.type(pass);
  await sleep(200);
  await pa.shot(path.join(out, '33_phone_profile.png'));
  await pa.click('.sheet [data-p="acc"]');
  check(await waitFor(pa, `document.querySelector('.sheet [name=cur]').value === ''`) && await pa.ev(`!!${P}.sync.getSession()`), 'password changed, this phone stays logged in');
  await pa.click('.sheet [data-p="done"]');
  await sleep(400);
  check(await pa.ev(`document.querySelector('.acct-hero h3').textContent.includes('มะลิ') && !!document.querySelector('.acct-hero .avatar img')`), 'account card shows nickname + avatar');
  check(await synced(pa), 'profile synced');
  await pb.ev(`${P}.sync.syncNow().catch(() => {})`);
  check(await waitFor(pb, `!${P}.sync.getSession()`), 'B was logged out by the password change');
  await pb.goto(APP + '?fresh2#/settings'); await sleep(600);
  await fillAuth(pb, user, pass, 'login');
  await sleep(600);
  if (await pb.ev(`!!document.querySelector('.sheet [data-v="1"]')`)) await pb.click('.sheet [data-v="1"]');
  check(await waitFor(pb, `(() => { const e = document.querySelector('[data-auth] .err'); return e && !e.hidden; })()`), 'old password no longer works on B');
  await pb.goto(APP + '?fresh3#/settings'); await sleep(600);
  await fillAuth(pb, user, pass2, 'login');
  await sleep(800);
  if (await pb.ev(`!!document.querySelector('.sheet [data-v="1"]')`)) await pb.click('.sheet [data-v="1"]');
  check(await waitFor(pb, `!!${P}.sync.getSession()`) && await waitFor(pb, `(async () => (${model}).settings().name === 'มะลิ')()`), 'B logs in with the new password and gets the nickname');

  console.log('wrong password + log out');
  const C = await device({ width: 390, height: 844, mobile: true });
  await C.p.ev(`(async () => { const m = ${model}; m.saveEvent(m.newEvent({ title: 'ของเครื่อง C', date: '2027-02-01', allDay: true })); return true; })()`);
  await fillAuth(C.p, user, 'wrong-pass', 'login');
  await sleep(600);
  if (await C.p.ev(`!!document.querySelector('.sheet [data-v="0"]')`)) await C.p.click('.sheet [data-v="0"]'); // "use the account's data only"
  check(await waitFor(C.p, `(() => { const e = document.querySelector('[data-auth] .err'); return e && !e.hidden && e.textContent.includes('ไม่ถูกต้อง'); })()`), 'wrong password shows a Thai error');
  check(await C.p.ev(`${P}.store.all('ev').some(e => e.title === 'ของเครื่อง C')`), '…and the local data on that device is untouched');
  C.p.close(); C.b.close();

  await pb.goto(APP + '#/settings');
  await sleep(500);
  await pb.ev(`(async () => { await ${P}.sync.logout(true); return true; })()`);
  check(await pb.ev(`${P}.store.count() === 0 && !${P}.sync.getSession()`), 'B logged out with wipe: nothing left on B');
  await pa.ev(`${P}.sync.syncNow()`);
  check(await waitFor(pa, `${P}.sync.getStatus().state === 'ok' && ${P}.store.all('ev').some(e => e.title === 'ซื้อของขวัญปีใหม่ 🎁')`), 'A is unaffected');
  await pa.goto(APP + '#/month/' + today);
  await sleep(800);
  await pa.shot(path.join(out, '32_phone_matcha_after_sync.png'));
  const errs = [...pa.errors, ...pb.errors].filter(e => !/favicon/.test(e) && !/Failed to load resource: .*status of 40[13]/.test(e));
  check(errs.length === 0, 'no JavaScript errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
} finally {
  pa.close(); pb.close(); A.b.close(); B.b.close(); s.close();
}
console.log(fails ? `\n${fails} check(s) FAILED` : '\nsync UI test: all checks passed');
process.exit(fails ? 1 : 0);
