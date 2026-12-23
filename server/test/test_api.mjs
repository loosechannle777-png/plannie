import fs from 'node:fs';
// End-to-end test against a running local server:
//   npx wrangler dev --local --test-scheduled --port 8787   (with .dev.vars containing DEV="1")
//   node test/test_api.mjs
// A fake push service on 127.0.0.1 receives the notifications and decrypts them like a browser would.
import http from 'node:http';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { decryptPush, verifyVapid, fakeBrowser } from './test_webpush.mjs';

const API = process.env.API || 'http://127.0.0.1:8787';
const ORIGIN = 'http://127.0.0.1:5500';
const DB_ID = (fs.readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8').match(/database_id\s*=\s*"([^"]+)"/) || [])[1];
let passed = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); passed++; console.log('  ✓', msg); };
const rnd = () => crypto.randomBytes(4).toString('hex');
const newKey = () => crypto.randomBytes(32).toString('base64url');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function call(path, body, token, origin = ORIGIN) {
  const r = await fetch(API + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await r.json();
  return { ...j, status: r.status, cors: r.headers.get('access-control-allow-origin') };
}
async function sql(q, params = []) {
  const r = await fetch(`${API}/cdn-cgi/local/explorer/api/d1/database/${DB_ID}/raw`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sql: q, params }) });
  const j = await r.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors));
  const { columns, rows } = j.result[0].results;
  return rows.map(row => Object.fromEntries(columns.map((c, i) => [c, row[i]])));
}
const cron = async (time) => {
  const r = await fetch(`${API}/__scheduled?cron=*+*+*+*+*${time ? '&time=' + time : ''}`);
  return r.status;
};
// Bangkok wall clock a few minutes from now
function bkk(msFromNow) { const d = new Date(Date.now() + msFromNow + 7 * 3600e3); return { date: d.toISOString().slice(0, 10), hm: d.toISOString().slice(11, 16) }; }

// ---- fake push service ----
const inbox = [];
const srv = http.createServer((req, res) => {
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', () => {
    inbox.push({ url: req.url, headers: req.headers, body: Buffer.concat(chunks) });
    res.writeHead(req.url.includes('gone') ? 410 : req.url.includes('flaky') ? 503 : 201);
    res.end();
  });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const PUSH = `http://127.0.0.1:${srv.address().port}`;
async function waitInbox(n, ms = 8000) { const t = Date.now(); while (inbox.length < n && Date.now() - t < ms) await sleep(100); return inbox.length >= n; }

try {
  console.log('health / CORS');
  let r = await call('/api/health');
  ok(r.ok && r.cors === ORIGIN, 'health ok, CORS echoes an allowed origin');
  r = await call('/api/health', undefined, null, 'https://evil.example');
  ok(r.cors === null, 'no CORS header for a foreign origin');
  r = await call('/api/config');
  ok(/^[A-Za-z0-9_-]{87}$/.test(r.vapid), 'config gives the VAPID public key');

  console.log('accounts');
  const user = 'test_' + rnd(), key = newKey();
  r = await call('/api/signup', { username: user, key, device: 'Phone A', tz: 'Asia/Bangkok' });
  ok(r.status === 200 && r.token && r.user.username === user, 'signup');
  const tA = r.token;
  ok((await call('/api/signup', { username: user.toUpperCase(), key: newKey() })).status === 409, 'same username (any case) is taken');
  ok((await call('/api/signup', { username: 'ab', key })).status === 400, 'too short username rejected');
  ok((await call('/api/signup', { username: 'x' + rnd(), key: 'password123' })).status === 400, 'raw password (not a derived key) rejected');
  ok((await call('/api/login', { username: user, key: newKey() })).status === 401, 'wrong key → 401');
  ok((await call('/api/login', { username: 'nobody_' + rnd(), key })).status === 401, 'unknown user → 401');
  r = await call('/api/login', { username: ' ' + user.toUpperCase() + ' ', key, device: 'PC B', tz: 'Asia/Bangkok' });
  ok(r.status === 200 && r.token && r.token !== tA, 'login (username trimmed + lower-cased) gives a new session');
  const tB = r.token;
  ok((await call('/api/sync', { cursor: 0, changes: [] })).status === 401, 'sync without token → 401');
  ok((await call('/api/sync', { cursor: 0, changes: [] }, 'x'.repeat(43))).status === 401, 'sync with bad token → 401');
  r = await call('/api/me', {}, tA);
  ok(r.devices.length === 2 && r.subs === 0, '/me lists 2 devices');

  console.log('sync between two devices');
  const soon = bkk(14 * 60000);          // event starts in ~14 min, reminder 15 min before → already due
  const evA = { id: 'e_' + rnd(), type: 'ev', kind: 'event', title: 'ประชุมทีม 🎀', date: soon.date, allDay: false, start: soon.hm, end: '', color: 'rose', sticker: 'f:bell', rem: [-15], updatedAt: Date.now() };
  const dayA = { id: `day:${soon.date}`, type: 'day', stamps: ['f:sparkles'], deco: [], mood: 'f:smiling_face_with_hearts', note: 'วันนี้ดีมาก', updatedAt: Date.now() };
  r = await call('/api/sync', { cursor: 0, changes: [evA, dayA], tz: 'Asia/Bangkok' }, tA);
  ok(r.status === 200 && r.docs.length === 2 && r.cursor === 2 && r.more === false, 'device A uploads 2 docs (seq 1–2)');
  let cA = r.cursor;
  r = await call('/api/sync', { cursor: 0, changes: [] }, tB);
  ok(r.docs.length === 2 && r.docs.find(d => d.id === evA.id).title === evA.title && r.docs.find(d => d.type === 'day').note === dayA.note, 'device B downloads both with identical content');
  let cB = r.cursor;
  r = await call('/api/sync', { cursor: cB, changes: [] }, tB);
  ok(r.docs.length === 0 && r.cursor === cB, 'nothing new → empty answer, same cursor');

  // last writer wins
  r = await call('/api/sync', { cursor: cB, changes: [{ ...evA, title: 'old edit', updatedAt: evA.updatedAt - 5000 }] }, tB);
  ok(r.docs.length === 0, 'an older edit is ignored');
  r = await call('/api/sync', { cursor: cA, changes: [] }, tA);
  ok(r.docs.length === 0, 'device A sees no change after the ignored edit');
  const evB = { ...evA, title: 'ประชุมทีม (ย้ายห้อง) 🎀', updatedAt: Date.now() + 1 };
  r = await call('/api/sync', { cursor: cB, changes: [evB] }, tB);
  cB = r.cursor;
  r = await call('/api/sync', { cursor: cA, changes: [] }, tA);
  ok(r.docs.length === 1 && r.docs[0].title === evB.title && r.docs[0].updatedAt === evB.updatedAt, 'a newer edit from B reaches A');
  cA = r.cursor;

  // validation
  ok((await call('/api/sync', { cursor: 0, changes: [{ id: 'x', type: 'hack', updatedAt: 1 }] }, tA)).status === 400, 'unknown doc type rejected');
  ok((await call('/api/sync', { cursor: 0, changes: [{ id: 'x', type: 'day' }] }, tA)).status === 400, 'doc without updatedAt rejected');
  ok((await call('/api/sync', { cursor: 0, changes: Array.from({ length: 501 }, (_, i) => ({ id: 'd' + i, type: 'day', updatedAt: 1 })) }, tA)).status === 400, 'more than 500 changes rejected');
  ok((await call('/api/sync', { cursor: 0, changes: [{ id: 'big', type: 'day', note: 'x'.repeat(70000), updatedAt: 1 }] }, tA)).status === 413, 'huge doc rejected');

  // paging: 650 docs → 500 + 150
  const many = Array.from({ length: 650 }, (_, i) => ({ id: `day:2031-01-${String(i).padStart(4, '0')}`, type: 'day', stamps: [], deco: [], note: 'n' + i, updatedAt: Date.now() }));
  await call('/api/sync', { cursor: cA, changes: many.slice(0, 400) }, tA);
  await call('/api/sync', { cursor: cA, changes: many.slice(400) }, tA);
  let got = [], cur = cB, rounds = 0, more = true;
  while (more && rounds < 5) { r = await call('/api/sync', { cursor: cur, changes: [] }, tB); got.push(...r.docs); cur = r.cursor; more = r.more; rounds++; }
  ok(got.length === 650 && rounds === 2 && new Set(got.map(d => d.id)).size === 650, 'device B pages through 650 new docs (500 + 150)');
  cB = cur;

  // concurrent writers: seq order must equal commit order, so no doc is ever skipped by a cursor
  const burstA = Array.from({ length: 30 }, (_, i) => ({ id: `month:2032-${i}`, type: 'month', note: 'A' + i, updatedAt: Date.now() }));
  const burstB = Array.from({ length: 30 }, (_, i) => ({ id: `year:${2040 + i}`, type: 'year', goals: [], updatedAt: Date.now() }));
  const reader = (async () => { const seen = new Set(); let c = cB; for (let i = 0; i < 25; i++) { const x = await call('/api/sync', { cursor: c, changes: [] }, tB); x.docs.forEach(d => seen.add(d.id)); c = x.cursor; } return { seen, c }; })();
  await Promise.all([
    ...burstA.map(d => call('/api/sync', { cursor: 0, changes: [d] }, tA).then(() => 0)),
    ...burstB.map(d => call('/api/sync', { cursor: 0, changes: [d] }, tB).then(() => 0)),
  ]);
  const rd = await reader;
  let c2 = rd.c;
  for (let i = 0; i < 3; i++) { const x = await call('/api/sync', { cursor: c2, changes: [] }, tB); x.docs.forEach(d => rd.seen.add(d.id)); c2 = x.cursor; }
  ok([...burstA, ...burstB].every(d => rd.seen.has(d.id)), '60 concurrent single-doc syncs: a reader polling meanwhile misses none');
  cB = c2;

  console.log('push subscriptions');
  const phone = fakeBrowser(), dead = fakeBrowser(), pc = fakeBrowser();
  ok((await call('/api/push/subscribe', { sub: { endpoint: 'ftp://x', keys: phone.keys } }, tA)).status === 400, 'non-https endpoint rejected');
  ok((await call('/api/push/subscribe', { sub: { endpoint: PUSH + '/p', keys: { p256dh: 'abc', auth: 'x' } } }, tA)).status === 400, 'malformed keys rejected');
  r = await call('/api/push/subscribe', { sub: { endpoint: PUSH + '/push/phone', keys: phone.keys }, device: 'Phone A' }, tA);
  ok(r.ok, 'phone subscribes');
  await call('/api/push/subscribe', { sub: { endpoint: PUSH + '/push/gone', keys: dead.keys }, device: 'old phone' }, tA);
  let rows = await sql('SELECT k, fire_at, payload FROM reminders WHERE ev_id = ?', [evA.id]);
  ok(rows.length === 1 && JSON.parse(rows[0].payload).title === evB.title, 'subscribing computes the waiting reminder (with the latest title)');
  const u = (await sql('SELECT push, rem_until FROM users WHERE username = ?', [user]))[0];
  ok(u.push === 1 && u.rem_until > Date.now() + 9.9 * 864e5, 'user marked push=1, reminders stored ~10 days ahead');

  r = await call('/api/push/test', {}, tA);
  ok(r.sent === 1 && r.results.includes(410), '/push/test: 1 delivered, the dead endpoint answered 410');
  ok(await waitInbox(2), 'fake push service got both requests');
  const tp = inbox.find(m => m.url === '/push/phone');
  ok(tp.headers['content-encoding'] === 'aes128gcm' && Number(tp.headers.ttl) > 0, 'aes128gcm + TTL headers');
  verifyVapid(tp.headers.authorization, PUSH + '/push/phone', 'https://loosechannle777-png.github.io/plannie/');
  ok(true, 'VAPID JWT valid (aud = push origin, ES256 signature checks out)');
  const testMsg = JSON.parse(decryptPush(tp.body, phone.ua, phone.auth));
  ok(testMsg.title.includes('แพลนนี่') && testMsg.key.startsWith('test|'), 'test notification decrypts to the Thai message');
  ok((await call('/api/me', {}, tA)).subs === 1, 'dead subscription removed automatically');
  inbox.length = 0;

  console.log('reminders by cron');
  ok(await cron() === 200, 'cron triggered');
  ok(await waitInbox(1), 'reminder push arrived');
  await sleep(400);
  ok(inbox.length === 1, 'exactly one push (one device)');
  const rem = JSON.parse(decryptPush(inbox[0].body, phone.ua, phone.auth));
  const anchor = Number(soon.hm.slice(0, 2)) * 60 + Number(soon.hm.slice(3));
  ok(rem.title === evB.title && rem.body.startsWith('อีก 15 นาที') && rem.key === `${evA.id}|${soon.date}|-15|${anchor}`, `reminder text "${rem.title} — ${rem.body}", key matches the app's`);
  ok(rem.url.endsWith(`#/day/${soon.date}`) && rem.icon.endsWith('stickers/f/bell.webp'), 'tap opens that day; sticker used as icon');
  inbox.length = 0;
  await cron(); await sleep(800);
  ok(inbox.length === 0, 'a sent reminder is not sent twice');

  // event edits move reminders; deleting removes them
  const later = bkk(3 * 3600e3);
  const ev2 = { id: 'e_' + rnd(), type: 'ev', kind: 'task', title: 'ส่งการบ้าน', date: later.date, allDay: false, start: later.hm, rem: [-60, -30], updatedAt: Date.now() };
  await call('/api/sync', { cursor: cA, changes: [ev2] }, tA);
  rows = await sql('SELECT k FROM reminders WHERE ev_id = ? AND sent = 0', [ev2.id]);
  ok(rows.length === 2, 'new task with 2 reminders → 2 waiting reminders');
  await call('/api/sync', { cursor: cA, changes: [{ ...ev2, done: { [later.date]: Date.now() }, updatedAt: Date.now() + 2 }] }, tB);
  rows = await sql('SELECT k FROM reminders WHERE ev_id = ? AND sent = 0', [ev2.id]);
  ok(rows.length === 0, 'ticking the task done (from the other device) cancels its reminders');
  const daily = { id: 'e_' + rnd(), type: 'ev', kind: 'event', title: 'กินยา 💊', date: bkk(0).date, allDay: false, start: '21:00', rem: [0], repeat: { f: 'daily', i: 1 }, updatedAt: Date.now() };
  await call('/api/sync', { cursor: cA, changes: [daily] }, tA);
  rows = await sql('SELECT k FROM reminders WHERE ev_id = ? AND sent = 0', [daily.id]);
  ok(rows.length >= 9 && rows.length <= 11, `daily event → ${rows.length} reminders in the 10-day window`);
  await call('/api/sync', { cursor: cA, changes: [{ id: daily.id, type: 'ev', deleted: true, updatedAt: Date.now() + 5 }] }, tA);
  rows = await sql('SELECT k FROM reminders WHERE ev_id = ?', [daily.id]);
  ok(rows.length === 0, 'deleting the event deletes its reminders');
  r = await call('/api/sync', { cursor: cB, changes: [] }, tB);
  ok(r.docs.some(d => d.id === daily.id && d.deleted === true), 'the deletion syncs to device B as a tombstone');

  // flaky push service: retried next minute
  await call('/api/push/subscribe', { sub: { endpoint: PUSH + '/push/flaky', keys: pc.keys }, device: 'PC' }, tB);
  await sql('DELETE FROM subs WHERE endpoint = ?', [PUSH + '/push/phone']);
  const now2 = bkk(14 * 60000);
  const ev3 = { id: 'e_' + rnd(), type: 'ev', kind: 'event', title: 'โทรหาแม่', date: now2.date, allDay: false, start: now2.hm, rem: [-15], updatedAt: Date.now() };
  await call('/api/sync', { cursor: cA, changes: [ev3] }, tA);
  inbox.length = 0;
  await cron(); await waitInbox(1);
  rows = await sql('SELECT sent, tries FROM reminders WHERE ev_id = ?', [ev3.id]);
  ok(inbox.length === 1 && rows[0].sent === 0 && rows[0].tries === 1, 'push service 503 → reminder kept for a retry (try 1)');
  await sql('UPDATE subs SET endpoint = ? WHERE endpoint = ?', [PUSH + '/push/pc', PUSH + '/push/flaky']);
  inbox.length = 0;
  await cron(); await waitInbox(1);
  rows = await sql('SELECT sent FROM reminders WHERE ev_id = ?', [ev3.id]);
  ok(inbox.length === 1 && rows[0].sent === 1 && JSON.parse(decryptPush(inbox[0].body, pc.ua, pc.auth)).title === 'โทรหาแม่', 'retry delivered once the service is back');

  const ev5 = { id: 'e_' + rnd(), type: 'ev', kind: 'event', title: 'never arrives', date: now2.date, allDay: false, start: now2.hm, rem: [-15], updatedAt: Date.now() };
  await sql('UPDATE subs SET endpoint = ? WHERE endpoint = ?', [PUSH + '/push/flaky', PUSH + '/push/pc']);
  await call('/api/sync', { cursor: cA, changes: [ev5] }, tA);
  for (let i = 0; i < 4; i++) { inbox.length = 0; await cron(); await waitInbox(1, 3000); }
  rows = await sql('SELECT sent, tries FROM reminders WHERE ev_id = ?', [ev5.id]);
  ok(rows[0].sent === 2 && rows[0].tries === 3 && inbox.length === 0, 'a push service that keeps failing is tried 3 times, then given up');
  await sql('UPDATE subs SET endpoint = ? WHERE endpoint = ?', [PUSH + '/push/pc', PUSH + '/push/flaky']);

  console.log('time zone, logout, lockout');
  await call('/api/sync', { cursor: cA, changes: [], tz: 'Europe/London' }, tA);
  const ev4 = { id: 'e_' + rnd(), type: 'ev', kind: 'event', title: 'tz', date: bkk(2 * 864e5).date, allDay: false, start: '09:00', rem: [0], updatedAt: Date.now() };
  await call('/api/sync', { cursor: cA, changes: [ev4] }, tA);
  rows = await sql('SELECT fire_at FROM reminders WHERE ev_id = ?', [ev4.id]);
  ok(rows.length === 1 && new Date(rows[0].fire_at).toISOString().slice(11, 16) === '09:00', '09:00 in London = 09:00 UTC in winter');
  await call('/api/sync', { cursor: cA, changes: [], tz: 'Asia/Bangkok' }, tB);
  rows = await sql('SELECT fire_at FROM reminders WHERE ev_id = ?', [ev4.id]);
  ok(rows.length === 1 && new Date(rows[0].fire_at).toISOString().slice(11, 16) === '02:00', 'back in Bangkok → recomputed to 02:00 UTC');

  r = await call('/api/logout', {}, tB);
  ok(r.ok, 'device B logs out');
  ok((await call('/api/sync', { cursor: 0, changes: [] }, tB)).status === 401, 'its token no longer works');
  ok((await sql('SELECT COUNT(*) AS n FROM subs WHERE session IS NOT NULL AND user_id = (SELECT id FROM users WHERE username = ?)', [user]))[0].n === 0, 'its push subscription was removed with the session');
  ok((await sql('SELECT push FROM users WHERE username = ?', [user]))[0].push === 0, 'no devices left → push flag off');
  ok((await sql("SELECT COUNT(*) AS n FROM reminders WHERE sent = 0 AND user_id = (SELECT id FROM users WHERE username = ?)", [user]))[0].n === 0, '…and waiting reminders dropped');
  ok((await call('/api/sync', { cursor: 0, changes: [] }, tA)).status === 200, 'device A still logged in');

  for (let i = 0; i < 8; i++) await call('/api/login', { username: user, key: newKey() });
  ok((await call('/api/login', { username: user, key })).status === 429, '8 wrong passwords → locked for 10 min (even the right one)');

  console.log('profile / account changes');
  const pu = 'prof_' + rnd(), pk = newKey();
  r = await call('/api/signup', { username: pu, key: pk, device: 'Phone', tz: 'Asia/Bangkok' });
  const p1 = r.token;
  const p2 = (await call('/api/login', { username: pu, key: pk, device: 'PC' })).token;
  await call('/api/sync', { cursor: 0, changes: [{ id: 'e_' + rnd(), type: 'ev', kind: 'event', title: 'x', date: '2027-01-04', allDay: true, rem: [], updatedAt: Date.now() }] }, p1);
  r = await call('/api/account/update', { key: newKey(), newUsername: pu, newKey: newKey() }, p1);
  ok(r.status === 403, 'wrong current password → 403 (not 401, so the app stays logged in)');
  ok((await call('/api/sync', { cursor: 0, changes: [] }, p1)).status === 200, '…and the session still works');
  ok((await call('/api/account/update', { key: pk, newUsername: pu, newKey: 'short' }, p1)).status === 400, 'bad new key → 400');
  ok((await call('/api/account/update', { key: pk, newUsername: user, newKey: newKey() }, p1)).status === 409, 'taking another user\'s name → 409');
  const pk2 = newKey();
  r = await call('/api/account/update', { key: pk, newUsername: pu, newKey: pk2 }, p1);
  ok(r.status === 200 && r.user.username === pu, 'change password');
  ok((await call('/api/login', { username: pu, key: pk })).status === 401, 'old password no longer works');
  ok((await call('/api/sync', { cursor: 0, changes: [] }, p2)).status === 401, 'other device was logged out');
  r = await call('/api/sync', { cursor: 0, changes: [] }, p1);
  ok(r.status === 200 && r.docs.length === 1, 'this device stays logged in, data kept');
  const pu2 = ' NEW_' + pu.toUpperCase() + ' ', pk3 = newKey();
  r = await call('/api/account/update', { key: pk2, newUsername: pu2, newKey: pk3 }, p1);
  ok(r.status === 200 && r.user.username === 'new_' + pu, 'change username (normalised) + password');
  ok((await call('/api/login', { username: pu, key: pk3 })).status === 401, 'old username gone');
  const p3 = (await call('/api/login', { username: 'new_' + pu, key: pk3, device: 'Tablet' })).token;
  ok(!!p3, 'login with the new username works');
  const p4 = (await call('/api/login', { username: 'new_' + pu, key: pk3, device: 'Laptop' })).token;
  r = await call('/api/account/logout-others', {}, p3);
  ok(r.ok && (await call('/api/sync', { cursor: 0, changes: [] }, p1)).status === 401 && (await call('/api/sync', { cursor: 0, changes: [] }, p4)).status === 401, 'logout-others ends every other session');
  ok((await call('/api/me', {}, p3)).devices.length === 1, '…only this device left');
  ok((await call('/api/account/delete', { key: pk2 }, p3)).status === 403, 'delete with wrong password → 403');
  r = await call('/api/account/delete', { key: pk3 }, p3);
  ok(r.ok, 'delete account');
  ok((await call('/api/login', { username: 'new_' + pu, key: pk3 })).status === 401, 'deleted user cannot log in');
  ok((await sql("SELECT (SELECT COUNT(*) FROM docs WHERE user_id NOT IN (SELECT id FROM users)) + (SELECT COUNT(*) FROM sessions WHERE user_id NOT IN (SELECT id FROM users)) AS n"))[0].n === 0, 'no orphaned docs/sessions left');

  console.log('housekeeping');
  const t7 = new Date(); t7.setUTCMinutes(7, 0, 0);
  ok(await cron(t7.getTime()) === 200, 'hourly housekeeping run');
} finally {
  srv.close();
}
console.log(`\nAPI test: ${passed} checks passed`);
