// Plannie sync + reminder server (Cloudflare Worker + D1, fits the free plan).
// Accounts: the app sends a PBKDF2-stretched key, never the password; the server stores SHA-256(salt + key).
// Sync: every doc has updatedAt; the newest write wins. Each accepted write gets a per-user sequence
// number (handed out inside the same transaction) so devices can ask "what changed since N".
// Reminders: users with a push subscription get their next reminder times stored; a cron every minute
// sends the due ones with Web Push. Budgets keep each run inside the free plan (10 ms CPU, 50 queries/fetches).
import { reminderFirings, reminderText, addD } from '../../web/js/recur.js';
import { sendPush, b64u } from './webpush.js';

const DAY = 864e5;
const WINDOW = 10 * DAY;        // reminders are stored this far ahead
const REFRESH = 4 * DAY;        // recompute when less than this is left
const IDLE_REFRESH = 2 * DAY;   // cron tops up users who have not synced for a while
const PUSH_BUDGET = 6;          // web pushes per cron run (each costs CPU for encryption)
const MAX_TRIES = 3;            // temporary push failures are retried on the next runs, then given up
const DUE_WINDOW = 15 * 60000;  // a reminder is still sent up to 15 min late
const DOC_TYPES = new Set(['ev', 'day', 'month', 'year', 'set']);
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };
const te = new TextEncoder();

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const json = (obj, status = 200) => new Response(JSON.stringify({ ...obj, time: Date.now() }), { status, headers: JSON_HEADERS });
const rand = n => b64u.enc(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => b64u.enc(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof s === 'string' ? te.encode(s) : s)));
const todayUTC = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
function sameStr(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

function corsHeaders(origin, env) {
  const ok = origin && (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean).some(p => {
    if (p === '*') return true;
    if (!p.includes('*')) return p === origin;
    return new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$').test(origin);
  });
  return ok ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : { Vary: 'Origin' };
}

export default {
  async fetch(req, env, ctx) {
    const cors = corsHeaders(req.headers.get('Origin') || '', env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res;
    try { res = await route(req, new URL(req.url), env, ctx); }
    catch (e) {
      if (!(e instanceof HttpError)) console.error(e);
      res = json({ error: e instanceof HttpError ? e.message : 'server error' }, e instanceof HttpError ? e.status : 500);
    }
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(cron(env, event.scheduledTime || Date.now())); },
};

async function body(req) { try { return await req.json(); } catch { throw new HttpError(400, 'bad json'); } }

async function route(req, url, env, ctx) {
  const p = url.pathname;
  if (p === '/' || p === '/api/health') return json({ ok: true, app: 'plannie' });
  if (p === '/api/config') return json({ vapid: env.VAPID_PUBLIC || '' });
  if (req.method !== 'POST') throw new HttpError(405, 'use POST');
  if (p === '/api/signup') return signup(await body(req), env);
  if (p === '/api/login') return login(await body(req), env);
  const user = await authUser(req, env);
  const b = await body(req);
  switch (p) {
    case '/api/logout': {
      const gone = await env.DB.batch([
        env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(user.tokenHash),
        env.DB.prepare('DELETE FROM subs WHERE session = ?').bind(user.tokenHash),
      ]);
      if (gone[1].meta.changes) await updatePushFlags(env, [user.id]);
      return json({ ok: true });
    }
    case '/api/sync': return sync(user, b, env);
    case '/api/me': {
      const [dev, subs] = await env.DB.batch([
        env.DB.prepare('SELECT device, last_seen FROM sessions WHERE user_id = ? ORDER BY last_seen DESC LIMIT 20').bind(user.id),
        env.DB.prepare('SELECT COUNT(*) AS n FROM subs WHERE user_id = ?').bind(user.id),
      ]);
      return json({ user: { id: user.id, username: user.username }, devices: dev.results.map(r => ({ device: r.device, lastSeen: r.last_seen })), subs: subs.results[0].n });
    }
    case '/api/push/subscribe': {
      const s = b.sub || {};
      const okUrl = typeof s.endpoint === 'string' && (s.endpoint.startsWith('https://') || (env.DEV === '1' && s.endpoint.startsWith('http://127.0.0.1')));
      if (!okUrl || !s.keys || typeof s.keys.p256dh !== 'string' || typeof s.keys.auth !== 'string' || s.endpoint.length > 1000) throw new HttpError(400, 'bad subscription');
      if (!/^[A-Za-z0-9_-]{80,100}$/.test(s.keys.p256dh) || !/^[A-Za-z0-9_-]{16,32}$/.test(s.keys.auth)) throw new HttpError(400, 'bad subscription keys');
      const old = await env.DB.prepare('SELECT user_id FROM subs WHERE endpoint = ?').bind(s.endpoint).first();
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO subs (endpoint, user_id, session, p256dh, auth, device, created) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, session = excluded.session, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device`)
          .bind(s.endpoint, user.id, user.tokenHash, s.keys.p256dh, s.keys.auth, String(b.device || '').slice(0, 60), Date.now()),
        env.DB.prepare('UPDATE users SET push = 1 WHERE id = ?').bind(user.id),
      ]);
      if (old && old.user_id !== user.id) await updatePushFlags(env, [old.user_id]);
      if (!user.push || user.rem_until < Date.now() + REFRESH) { user.push = 1; await refreshUser(env, user); }
      return json({ ok: true });
    }
    case '/api/push/unsubscribe': {
      const r = await env.DB.prepare('DELETE FROM subs WHERE endpoint = ? AND user_id = ?').bind(String(b.endpoint || ''), user.id).run();
      if (r.meta.changes) await updatePushFlags(env, [user.id]);
      return json({ ok: true });
    }
    case '/api/account/update': return updateAccount(user, b, env);
    case '/api/account/logout-others': {
      await env.DB.batch([
        env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, user.tokenHash),
        env.DB.prepare('DELETE FROM subs WHERE user_id = ? AND (session IS NULL OR session != ?)').bind(user.id, user.tokenHash),
      ]);
      await updatePushFlags(env, [user.id]);
      return json({ ok: true });
    }
    case '/api/account/delete': {
      await checkPassword(env, user, b.key);
      await env.DB.batch(['reminders', 'subs', 'docs', 'sessions'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(user.id))
        .concat(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id)));
      return json({ ok: true });
    }
    case '/api/push/test': {
      const subs = (await env.DB.prepare('SELECT * FROM subs WHERE user_id = ? LIMIT 10').bind(user.id).all()).results;
      const data = { key: 'test|' + Date.now(), title: 'แพลนนี่มาเตือนแล้วจ้า 🔔', body: 'ถ้าเห็นข้อความนี้ แปลว่าการแจ้งเตือนแม้ปิดแอปใช้ได้แล้ว', icon: env.APP_URL + 'stickers/f/bell.webp', url: env.APP_URL };
      const results = await Promise.all(subs.map(s => sendPush(s, data, env, 600).catch(e => { console.error('push', e); return 0; })));
      await dropDead(env, subs, results);
      return json({ sent: results.filter(ok2xx).length, results });
    }
  }
  throw new HttpError(404, 'not found');
}
const ok2xx = st => st >= 200 && st < 300;

function checkCreds(b) {
  const username = String(b.username || '').trim().toLowerCase();
  const key = String(b.key || '');
  if (!/^[a-z0-9_.@-]{3,40}$/.test(username)) throw new HttpError(400, 'bad username');
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw new HttpError(400, 'bad key');
  return { username, key, device: String(b.device || '').slice(0, 60), tz: validTz(b.tz) };
}
function validTz(tz) { try { if (tz && typeof tz === 'string' && tz.length < 60) { new Intl.DateTimeFormat('en', { timeZone: tz }); return tz; } } catch {} return 'Asia/Bangkok'; }

async function newSession(env, userId, device) {
  const token = rand(32);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, device, created, last_seen) VALUES (?, ?, ?, ?, ?)').bind(await sha(token), userId, device, Date.now(), Date.now()).run();
  return token;
}
async function signup(b, env) {
  const { username, key, device, tz } = checkCreds(b);
  const id = 'u_' + rand(12);
  const salt = rand(16);
  try {
    await env.DB.prepare('INSERT INTO users (id, username, salt, hash, tz, created) VALUES (?, ?, ?, ?, ?, ?)').bind(id, username, salt, await sha(salt + key), tz, Date.now()).run();
  } catch (e) {
    if (String(e.message || e).includes('UNIQUE')) throw new HttpError(409, 'username taken');
    throw e;
  }
  return json({ token: await newSession(env, id, device), user: { id, username } });
}
async function login(b, env) {
  const { username, key, device, tz } = checkCreds(b);
  const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first();
  if (!u) { await sha('x' + key); throw new HttpError(401, 'wrong username or password'); }
  const now = Date.now();
  if (u.lock_until > now) throw new HttpError(429, 'too many attempts');
  if (!sameStr(await sha(u.salt + key), u.hash)) {
    const fails = u.fails + 1;
    await env.DB.prepare('UPDATE users SET fails = ?, lock_until = ? WHERE id = ?').bind(fails >= 8 ? 0 : fails, fails >= 8 ? now + 10 * 60000 : 0, u.id).run();
    throw new HttpError(401, 'wrong username or password');
  }
  await env.DB.prepare(`UPDATE users SET fails = 0, tz = ?, rem_until = CASE WHEN tz = ? THEN rem_until ELSE 0 END WHERE id = ?`).bind(tz, tz, u.id).run();
  return json({ token: await newSession(env, u.id, device), user: { id: u.id, username: u.username } });
}
// current password check for account changes. Wrong password = 403 (not 401, which would log the app out).
async function checkPassword(env, u, key) {
  key = String(key || '');
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) throw new HttpError(400, 'bad key');
  const now = Date.now();
  if (u.lock_until > now) throw new HttpError(429, 'too many attempts');
  if (!sameStr(await sha(u.salt + key), u.hash)) {
    const fails = u.fails + 1;
    await env.DB.prepare('UPDATE users SET fails = ?, lock_until = ? WHERE id = ?').bind(fails >= 8 ? 0 : fails, fails >= 8 ? now + 10 * 60000 : 0, u.id).run();
    throw new HttpError(403, 'wrong password');
  }
}
// change username and/or password; every other device is logged out
async function updateAccount(user, b, env) {
  await checkPassword(env, user, b.key);
  const username = String(b.newUsername || user.username).trim().toLowerCase();
  const newKey = String(b.newKey || '');
  if (!/^[a-z0-9_.@-]{3,40}$/.test(username)) throw new HttpError(400, 'bad username');
  if (!/^[A-Za-z0-9_-]{43}$/.test(newKey)) throw new HttpError(400, 'bad key');
  const salt = rand(16);
  try {
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET username = ?, salt = ?, hash = ?, fails = 0 WHERE id = ?').bind(username, salt, await sha(salt + newKey), user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, user.tokenHash),
      env.DB.prepare('DELETE FROM subs WHERE user_id = ? AND (session IS NULL OR session != ?)').bind(user.id, user.tokenHash),
    ]);
  } catch (e) {
    if (String(e.message || e).includes('UNIQUE')) throw new HttpError(409, 'username taken');
    throw e;
  }
  await updatePushFlags(env, [user.id]);
  return json({ ok: true, user: { id: user.id, username } });
}
async function authUser(req, env) {
  const m = (req.headers.get('Authorization') || '').match(/^Bearer ([A-Za-z0-9_-]{20,100})$/);
  if (!m) throw new HttpError(401, 'login required');
  const th = await sha(m[1]);
  const row = await env.DB.prepare('SELECT u.*, s.last_seen AS seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?').bind(th).first();
  if (!row) throw new HttpError(401, 'login required');
  if (Date.now() - row.seen > 3600e3) await env.DB.prepare('UPDATE sessions SET last_seen = ? WHERE token_hash = ?').bind(Date.now(), th).run();
  return { ...row, tokenHash: th };
}

// reminder bookkeeping columns for one doc
function evMeta(d) {
  if (d.type !== 'ev' || d.deleted || !Array.isArray(d.rem) || !d.rem.length) return { rem: 0, last: '' };
  const last = d.repeat ? (d.repeat.until || '9999-12-31') : (d.endDate || d.date || '');
  return { rem: 1, last: String(last).slice(0, 10) };
}

async function sync(user, b, env) {
  const cursor = Math.max(0, Math.floor(Number(b.cursor)) || 0);
  const changes = Array.isArray(b.changes) ? b.changes : [];
  if (changes.length > 500) throw new HttpError(400, 'too many changes');
  const clean = [];
  for (const d of changes) {
    if (!d || typeof d !== 'object' || typeof d.id !== 'string' || !d.id || d.id.length > 120 || !DOC_TYPES.has(d.type) || !Number.isFinite(d.updatedAt)) throw new HttpError(400, 'bad doc');
    d.updatedAt = Math.round(d.updatedAt);
    const data = d.deleted ? '{}' : JSON.stringify(d);
    if (data.length > 64000) throw new HttpError(413, 'doc too big');
    clean.push({ d, data, ...evMeta(d) });
  }
  const stmts = [];
  const tz = validTz(b.tz || user.tz);
  if (tz !== user.tz) { stmts.push(env.DB.prepare('UPDATE users SET tz = ?, rem_until = 0 WHERE id = ?').bind(tz, user.id)); user.tz = tz; user.rem_until = 0; }
  const first = stmts.length;
  if (clean.length) {
    // reserve n sequence numbers and write the docs in ONE transaction, so seq order = commit order
    const n = clean.length;
    stmts.push(env.DB.prepare('UPDATE users SET seq = seq + ? WHERE id = ?').bind(n, user.id));
    const ins = env.DB.prepare(`INSERT INTO docs (user_id, id, type, data, updated_at, deleted, rem, last_day, seq)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT seq FROM users WHERE id = ?) - ?)
      ON CONFLICT(user_id, id) DO UPDATE SET type = excluded.type, data = excluded.data, updated_at = excluded.updated_at,
        deleted = excluded.deleted, rem = excluded.rem, last_day = excluded.last_day, seq = excluded.seq
      WHERE excluded.updated_at > docs.updated_at`);
    clean.forEach((c, i) => stmts.push(ins.bind(user.id, c.d.id, c.d.type, c.data, c.d.updatedAt, c.d.deleted ? 1 : 0, c.rem, c.last, user.id, n - 1 - i)));
  }
  let accepted = [];
  if (stmts.length) {
    const res = await env.DB.batch(stmts);
    if (clean.length) accepted = clean.filter((_, i) => res[first + 1 + i].meta.changes > 0).map(c => c.d);
  }
  if (user.push) {
    if (user.rem_until < Date.now() + REFRESH) await refreshUser(env, user);
    else {
      const evs = accepted.filter(d => d.type === 'ev');
      if (evs.length) await storeReminders(env, user, evs, false);
    }
  }
  const rows = (await env.DB.prepare('SELECT id, type, data, updated_at, deleted, seq FROM docs WHERE user_id = ? AND seq > ? ORDER BY seq LIMIT 500').bind(user.id, cursor).all()).results;
  // stored data already is the JSON the client sent (with the same updatedAt), so no parse/stringify round trip
  const docs = rows.map(r => r.deleted ? JSON.stringify({ id: r.id, type: r.type, deleted: true, updatedAt: r.updated_at }) : r.data);
  const next = rows.length ? rows[rows.length - 1].seq : cursor;
  return new Response(`{"docs":[${docs.join(',')}],"cursor":${next},"more":${rows.length === 500},"time":${Date.now()}}`, { headers: JSON_HEADERS });
}

const iconUrl = (st, env) => st && /^f:[a-z0-9_]+$/.test(st) ? `${env.APP_URL}stickers/f/${st.slice(2)}.webp` : `${env.APP_URL}icons/icon-192.png`;

// (re)compute stored reminders. all = true replaces every waiting reminder of the user.
async function storeReminders(env, user, evs, all, extra = []) {
  const now = Date.now();
  const until = Math.max(user.rem_until, now + 60000);
  const stmts = [];
  if (all) stmts.push(env.DB.prepare('DELETE FROM reminders WHERE user_id = ? AND sent = 0').bind(user.id));
  const del = env.DB.prepare('DELETE FROM reminders WHERE user_id = ? AND ev_id = ? AND sent = 0');
  const ins = env.DB.prepare(`INSERT INTO reminders (user_id, ev_id, k, fire_at, payload, sent) VALUES (?, ?, ?, ?, ?, 0)
    ON CONFLICT(user_id, ev_id, k) DO UPDATE SET fire_at = excluded.fire_at, payload = excluded.payload WHERE reminders.sent = 0`);
  for (const ev of evs) {
    if (!all) stmts.push(del.bind(user.id, ev.id));
    if (!evMeta(ev).rem) continue;
    for (const f of reminderFirings(ev, now - 10 * 60000, until, user.tz)) {
      const { title, body } = reminderText(ev, f.date, f.off);
      const payload = JSON.stringify({ key: f.key, title, body, icon: iconUrl(ev.sticker, env), url: `${env.APP_URL}#/day/${f.date}`, date: f.date, id: ev.id });
      stmts.push(ins.bind(user.id, ev.id, f.key, f.ts, payload));
    }
  }
  stmts.push(...extra);
  for (let i = 0; i < stmts.length; i += 200) await env.DB.batch(stmts.slice(i, i + 200));
}
async function refreshUser(env, user) {
  const rows = (await env.DB.prepare('SELECT data FROM docs WHERE user_id = ? AND rem = 1 AND deleted = 0 AND last_day >= ?')
    .bind(user.id, addD(todayUTC(), -2)).all()).results;
  user.rem_until = Date.now() + WINDOW;
  await storeReminders(env, user, rows.map(r => JSON.parse(r.data)), true,
    [env.DB.prepare('UPDATE users SET rem_until = ? WHERE id = ?').bind(user.rem_until, user.id)]);
}
// keep users.push in step with the subs table; users without devices keep no reminders
async function updatePushFlags(env, ids) {
  const stmts = [];
  for (const id of new Set(ids)) {
    stmts.push(env.DB.prepare('UPDATE users SET push = EXISTS (SELECT 1 FROM subs WHERE user_id = ?1), rem_until = CASE WHEN EXISTS (SELECT 1 FROM subs WHERE user_id = ?1) THEN rem_until ELSE 0 END WHERE id = ?1').bind(id));
    stmts.push(env.DB.prepare('DELETE FROM reminders WHERE user_id = ?1 AND sent = 0 AND NOT EXISTS (SELECT 1 FROM subs WHERE user_id = ?1)').bind(id));
  }
  if (stmts.length) await env.DB.batch(stmts);
}
async function dropDead(env, subs, results) {
  const dead = subs.filter((s, i) => results[i] === 404 || results[i] === 410);
  if (!dead.length) return;
  await env.DB.batch(dead.map(s => env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(s.endpoint)));
  await updatePushFlags(env, dead.map(s => s.user_id));
}

// every minute: send due reminders (within budget), then light housekeeping
export async function cron(env, now = Date.now()) {
  const due = (await env.DB.prepare('SELECT user_id, ev_id, k, payload, tries FROM reminders WHERE sent = 0 AND fire_at <= ? AND fire_at > ? ORDER BY fire_at LIMIT ?')
    .bind(now, now - DUE_WINDOW, PUSH_BUDGET).all()).results;
  let sent = 0, pushes = 0, done = 0;
  if (due.length) {
    const uids = [...new Set(due.map(r => r.user_id))];
    const subs = (await env.DB.prepare(`SELECT * FROM subs WHERE user_id IN (${uids.map(() => '?').join(',')})`).bind(...uids).all()).results;
    const dead = [], deadSet = new Set(), stmts = [];
    const mark = env.DB.prepare('UPDATE reminders SET sent = ?, tries = ? WHERE user_id = ? AND ev_id = ? AND k = ?');
    for (const r of due) {
      const mine = subs.filter(s => s.user_id === r.user_id && !deadSet.has(s.endpoint));
      if (done && pushes + mine.length > PUSH_BUDGET) break; // the rest goes out next minute
      pushes += mine.length;
      const data = JSON.parse(r.payload);
      const results = await Promise.all(mine.map(s => sendPush(s, data, env).catch(e => { console.error('push', e); return 0; })));
      results.forEach((st, i) => {
        if (ok2xx(st)) sent++;
        else if (st === 404 || st === 410) { dead.push(mine[i]); deadSet.add(mine[i].endpoint); }
      });
      // retry next minute only if every device failed for a temporary reason (network / 429 / 5xx)
      const retry = results.length && results.every(st => st === 0 || st === 429 || st >= 500);
      const tries = r.tries + 1;
      stmts.push(mark.bind(!retry ? 1 : tries >= MAX_TRIES ? 2 : 0, tries, r.user_id, r.ev_id, r.k));
      done++;
    }
    for (const s of dead) stmts.push(env.DB.prepare('DELETE FROM subs WHERE endpoint = ?').bind(s.endpoint));
    if (stmts.length) await env.DB.batch(stmts);
    if (dead.length) await updatePushFlags(env, dead.map(s => s.user_id));
  }
  if (new Date(now).getUTCMinutes() === 7) {
    await env.DB.batch([
      env.DB.prepare('UPDATE reminders SET sent = 2 WHERE sent = 0 AND fire_at <= ?').bind(now - DUE_WINDOW),
      env.DB.prepare('DELETE FROM reminders WHERE sent > 0 AND fire_at < ?').bind(now - 2 * DAY),
    ]);
  }
  // users who have not opened the app for a while: top up their reminders, one per quiet minute
  let refreshed = 0;
  if (!pushes) {
    const u = await env.DB.prepare('SELECT * FROM users WHERE push = 1 AND rem_until < ? ORDER BY rem_until LIMIT 1').bind(now + IDLE_REFRESH).first();
    if (u) { await refreshUser(env, u); refreshed = 1; }
  }
  return { due: due.length, done, sent, refreshed };
}
