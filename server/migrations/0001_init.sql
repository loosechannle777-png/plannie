-- Plannie sync server schema (Cloudflare D1 / SQLite)
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,          -- last sequence number handed out to this user's docs
  tz TEXT NOT NULL DEFAULT 'Asia/Bangkok', -- time zone reminders are computed in (latest device)
  created INTEGER NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0,
  lock_until INTEGER NOT NULL DEFAULT 0,
  push INTEGER NOT NULL DEFAULT 0,         -- 1 = has at least one push subscription
  rem_until INTEGER NOT NULL DEFAULT 0     -- reminders are stored up to this time
);
CREATE INDEX users_push ON users(push, rem_until);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device TEXT,
  created INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
-- every planner document (events, day pages, month/year notes, settings), newest write wins
CREATE TABLE docs (
  user_id TEXT NOT NULL,
  id TEXT NOT NULL,
  type TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  rem INTEGER NOT NULL DEFAULT 0,          -- event with reminders
  last_day TEXT NOT NULL DEFAULT '',       -- last date the event can happen ('9999-12-31' = repeats forever)
  seq INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);
CREATE INDEX docs_seq ON docs(user_id, seq);
CREATE INDEX docs_rem ON docs(user_id, rem, last_day);
-- browsers / phones that receive notifications (removed again when that session logs out)
CREATE TABLE subs (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  session TEXT,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device TEXT,
  created INTEGER NOT NULL
);
CREATE INDEX subs_user ON subs(user_id);
CREATE INDEX subs_session ON subs(session);
-- upcoming reminder notifications (recomputed whenever an event changes); sent: 0 = waiting, 1 = sent, 2 = missed / gave up
CREATE TABLE reminders (
  user_id TEXT NOT NULL,
  ev_id TEXT NOT NULL,
  k TEXT NOT NULL,
  fire_at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  sent INTEGER NOT NULL DEFAULT 0,
  tries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, ev_id, k)
);
CREATE INDEX reminders_due ON reminders(sent, fire_at);
