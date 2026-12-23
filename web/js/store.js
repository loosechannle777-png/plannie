// Local-first document store: everything lives in memory, is saved to IndexedDB,
// and every local change is marked "dirty" so sync.js can upload it later.
// Doc = { id, type, updatedAt, deleted?, ...fields }  types: ev | day | month | year | set

const DB = 'plannie';
let db = null;
const docs = new Map();
const meta = {};
let dirty = new Set();
const listeners = new Set();
let skew = 0; // server time - local time (ms), learned from sync

const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function init() {
  try {
    db = await new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('docs', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    const tx = db.transaction(['docs', 'meta']);
    const [all, keys, vals] = await Promise.all([
      req(tx.objectStore('docs').getAll()), req(tx.objectStore('meta').getAllKeys()), req(tx.objectStore('meta').getAll())]);
    for (const d of all) docs.set(d.id, d);
    keys.forEach((k, i) => { meta[k] = vals[i]; });
  } catch (e) {
    console.warn('IndexedDB unavailable, using memory only', e);
    db = null;
  }
  dirty = new Set(meta.dirty || []);
  skew = meta.skew || 0;
}

let pendingDocs = new Map(), pendingMeta = new Set(), flushTimer = 0;
function schedule() {
  if (flushTimer) return;
  flushTimer = setTimeout(flush, 30);
}
export async function flush() {
  clearTimeout(flushTimer); flushTimer = 0;
  if (!db || (!pendingDocs.size && !pendingMeta.size)) { pendingDocs.clear(); pendingMeta.clear(); return; }
  const tx = db.transaction(['docs', 'meta'], 'readwrite');
  for (const [id, d] of pendingDocs) d ? tx.objectStore('docs').put(d) : tx.objectStore('docs').delete(id);
  for (const k of pendingMeta) tx.objectStore('meta').put(meta[k], k);
  pendingDocs = new Map(); pendingMeta = new Set();
  await new Promise(r => { tx.oncomplete = r; tx.onerror = r; tx.onabort = r; });
}
window.addEventListener('pagehide', () => flush());

export const now = () => Date.now() + skew;
export function setSkew(v) { skew = v; setMeta('skew', v); }
export const getMeta = k => meta[k];
export function setMeta(k, v) { meta[k] = v; pendingMeta.add(k); schedule(); }

export const get = id => { const d = docs.get(id); return d && !d.deleted ? d : null; };
export const getRaw = id => docs.get(id) || null;
export const all = type => { const out = []; for (const d of docs.values()) if (d.type === type && !d.deleted) out.push(d); return out; };
export const allRaw = () => [...docs.values()];
export const count = () => { let n = 0; for (const d of docs.values()) if (!d.deleted) n++; return n; };

export function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(info) { for (const fn of listeners) { try { fn(info); } catch (e) { console.error(e); } } }

function markDirty(id) { dirty.add(id); meta.dirty = [...dirty]; pendingMeta.add('dirty'); }

// save a doc (whole object). Returns the stored doc.
export function put(doc, { quiet = false } = {}) {
  const d = { ...doc, updatedAt: Math.max(now(), (docs.get(doc.id)?.updatedAt || 0) + 1) };
  delete d.deleted;
  docs.set(d.id, d);
  pendingDocs.set(d.id, d);
  markDirty(d.id);
  schedule();
  if (!quiet) emit({ ids: [d.id], local: true });
  return d;
}
export function patch(id, type, fields) {
  const cur = docs.get(id);
  return put({ ...(cur && !cur.deleted ? cur : { id, type }), ...fields });
}
export function remove(id) {
  const cur = docs.get(id);
  if (!cur || cur.deleted) return;
  const d = { id, type: cur.type, deleted: true, updatedAt: Math.max(now(), cur.updatedAt + 1) };
  docs.set(id, d);
  pendingDocs.set(id, d);
  markDirty(id);
  schedule();
  emit({ ids: [id], local: true });
}

// --- for sync ---
export const dirtyIds = () => [...dirty];
export function clearDirty(sent) {
  // sent: Map id -> updatedAt that was uploaded; keep it dirty if it changed meanwhile
  for (const [id, ts] of sent) { const d = docs.get(id); if (!d || d.updatedAt === ts) dirty.delete(id); }
  meta.dirty = [...dirty]; pendingMeta.add('dirty'); schedule();
}
export function markAllDirty() { for (const id of docs.keys()) dirty.add(id); meta.dirty = [...dirty]; pendingMeta.add('dirty'); schedule(); }
// apply docs that came from the server (last writer wins)
export function applyRemote(list) {
  const changed = [];
  for (const r of list) {
    const cur = docs.get(r.id);
    if (cur && cur.updatedAt >= r.updatedAt) continue;
    const d = r.deleted ? { id: r.id, type: r.type, deleted: true, updatedAt: r.updatedAt } : r;
    docs.set(d.id, d);
    pendingDocs.set(d.id, d);
    changed.push(d.id);
  }
  if (changed.length) { schedule(); emit({ ids: changed, local: false }); }
  return changed.length;
}
export async function wipe() {
  docs.clear(); dirty.clear();
  for (const k of Object.keys(meta)) delete meta[k];
  pendingDocs.clear(); pendingMeta.clear();
  if (db) {
    const tx = db.transaction(['docs', 'meta'], 'readwrite');
    tx.objectStore('docs').clear(); tx.objectStore('meta').clear();
    await new Promise(r => { tx.oncomplete = r; tx.onerror = r; });
  }
  emit({ ids: [], local: true, wipe: true });
}

// import a backup file (merge, newest wins)
export function importDocs(list) {
  let n = 0;
  for (const r of list) {
    if (!r || !r.id || !r.type) continue;
    const cur = docs.get(r.id);
    if (cur && cur.updatedAt >= (r.updatedAt || 0)) continue;
    const d = { ...r, updatedAt: Math.max(r.updatedAt || 0, now()) };
    docs.set(d.id, d); pendingDocs.set(d.id, d); markDirty(d.id); n++;
  }
  schedule();
  emit({ ids: [], local: true, wipe: true });
  return n;
}
