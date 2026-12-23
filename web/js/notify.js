// Reminders. While the app is open it checks every 15 s by itself. With an account + push turned on,
// the server sends the notification, so it arrives even when the app is closed.
import { reminderFirings, reminderText } from './recur.js';
import { events } from './model.js';
import { stickerUrl } from './stickers.js';
import * as sync from './sync.js';

const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Bangkok';
export const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
export const permission = () => ('Notification' in window ? Notification.permission : 'unsupported');
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window;
export const pushOn = () => localStorage.getItem('plannie.pushOn') === '1' && !!sync.getSession();
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function firedMap() { try { return JSON.parse(localStorage.getItem('plannie.fired') || '{}'); } catch { return {}; } }
function markFired(key) {
  const m = firedMap(), now = Date.now();
  if (m[key]) return false;
  m[key] = now;
  for (const k of Object.keys(m)) if (now - m[k] > 3 * 864e5) delete m[k];
  localStorage.setItem('plannie.fired', JSON.stringify(m));
  return true;
}

let onInApp = () => {};
let lastCheck = Date.now() - 60000;
export function start(showInApp) {
  onInApp = showInApp;
  setInterval(check, 15000);
  document.addEventListener('visibilitychange', check);
  navigator.serviceWorker?.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'reminder' && markFired(m.key)) onInApp(m);
  });
  check();
}

async function check() {
  const now = Date.now();
  const from = Math.max(lastCheck, now - 10 * 60000);
  lastCheck = now;
  for (const ev of events()) {
    for (const f of reminderFirings(ev, from, now, tz)) {
      if (!markFired(f.key)) continue;
      const { title, body } = reminderText(ev, f.date, f.off);
      const msg = { key: f.key, title, body, sticker: ev.sticker, date: f.date, id: ev.id };
      if (document.visibilityState === 'visible') onInApp(msg);
      else if (!pushOn() && permission() === 'granted') showSystem(msg);
    }
  }
}

async function showSystem(m) {
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(m.title, {
      body: m.body, icon: stickerUrl(m.sticker) || 'icons/icon-192.png', badge: 'icons/badge-96.png',
      tag: m.key, data: { url: `./#/day/${m.date}` }, vibrate: [120, 60, 120], renotify: true,
    });
  } catch (e) { console.warn(e); }
}

const b64uToBytes = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };

// ask permission (+ subscribe to push when logged in). Returns a short Thai status text.
export async function enable() {
  if (!supported()) return 'เครื่องนี้ไม่รองรับการแจ้งเตือน';
  const p = await Notification.requestPermission();
  if (p !== 'granted') return 'ยังไม่ได้อนุญาตการแจ้งเตือน (เปิดได้ในตั้งค่าของเบราว์เซอร์)';
  if (!sync.getSession() || !pushSupported()) return 'เปิดแล้ว ✓ จะเตือนตอนเปิดแอปอยู่';
  try {
    const cfg = await sync.call('/api/config', null, { method: 'GET', auth: false });
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(cfg.vapid) });
    await sync.call('/api/push/subscribe', { sub: sub.toJSON(), device: sync.deviceName() });
    localStorage.setItem('plannie.pushOn', '1');
    return 'เปิดแล้ว ✓ เตือนได้แม้ปิดแอป';
  } catch (e) {
    console.warn(e);
    return 'เปิดแล้ว ✓ (เตือนตอนเปิดแอป — การเตือนตอนปิดแอปยังไม่สำเร็จ: ' + e.message + ')';
  }
}
export async function disablePush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) { await sync.call('/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
  } catch {}
  localStorage.removeItem('plannie.pushOn');
}
export async function test() {
  const m = { key: 'test|' + Date.now(), title: 'แพลนนี่มาเตือนแล้วจ้า 🔔', body: 'ถ้าเห็นข้อความนี้ แปลว่าการแจ้งเตือนใช้ได้แล้ว', sticker: 'f:bell', date: new Date().toISOString().slice(0, 10) };
  if (pushOn()) {
    try { await sync.call('/api/push/test', {}); return 'ส่งแจ้งเตือนทดสอบจากเซิร์ฟเวอร์แล้ว ลองปิดแอปดูก็ได้'; } catch (e) { return 'ส่งไม่สำเร็จ: ' + e.message; }
  }
  if (permission() === 'granted') { await showSystem(m); return 'ส่งแจ้งเตือนทดสอบแล้ว'; }
  onInApp(m);
  return 'ยังไม่ได้อนุญาตแจ้งเตือนของระบบ — แสดงในแอปแทน';
}
