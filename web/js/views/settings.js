// Settings: account/sync, reminders, themes, patterns, fonts, options, install, backup, credits.
import { esc, icon, mascot, toast, confirmBox, sound } from '../ui.js';
import { stk } from '../stickers.js';
import { THEMES, PATTERNS, FONTS, patternPreview, themeOf } from '../themes.js';
import { settings, saveSettings } from '../model.js';
import * as store from '../store.js';
import * as sync from '../sync.js';
import * as notify from '../notify.js';
import { reminderLabel } from '../recur.js';
import { VERSION } from '../config.js';
import { openProfile, avatarHtml } from '../profile.js';

export const title = () => ({ main: 'ธีม & ตั้งค่า', sub: 'แต่งแพลนนี่ให้เป็นสไตล์เธอ' });
export const step = d => d;

const TIMED_REM = [0, -5, -15, -30, -60];
const ago = ts => { if (!ts) return 'ยังไม่เคย'; const s = Math.round((Date.now() - ts) / 1000); return s < 10 ? 'เมื่อกี้' : s < 60 ? `${s} วินาทีที่แล้ว` : s < 3600 ? `${Math.round(s / 60)} นาทีที่แล้ว` : new Date(ts).toLocaleString('th-TH'); };

function accountCard() {
  if (!sync.available()) {
    return `<div class="card acct"><div class="acct-hero">${mascot('wow')}<div><h3>เชื่อมบัญชี (มือถือ ↔ คอม)</h3>
      <p class="muted">ระบบบัญชีกำลังจะเปิดเร็วๆ นี้~ ตอนนี้ข้อมูลเก็บไว้ในเครื่องนี้ก่อนนะ ไม่หายแน่นอน</p></div></div></div>`;
  }
  const s = sync.getSession();
  if (!s) {
    return `<div class="card acct"><div class="acct-hero">${mascot('love')}<div><h3>เชื่อมบัญชี</h3>
      <p class="muted">ใช้ชื่อผู้ใช้เดียวกันทั้งในมือถือและคอม ข้อมูลจะตรงกันทุกเครื่อง + แจ้งเตือนได้แม้ปิดแอป</p></div></div>
      <form class="acct-form" data-auth>
        <input class="inp" name="u" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="ชื่อผู้ใช้ (a-z, 0-9)" required>
        <input class="inp" name="p" type="password" autocomplete="current-password" placeholder="รหัสผ่าน (อย่างน้อย 6 ตัว)" required minlength="6">
        <p class="err" hidden></p>
        <div class="row gap"><button class="btn pri" data-kind="login">${icon('user')} เข้าสู่ระบบ</button><button class="btn" data-kind="signup">${icon('sparkle')} สมัครใหม่</button></div>
        <p class="muted small">รหัสผ่านถูกเข้ารหัสในเครื่องก่อนส่ง · จำรหัสไว้ดีๆ นะ (ยังไม่มีระบบลืมรหัส)</p>
      </form></div>`;
  }
  const st = sync.getStatus();
  const me = settings();
  return `<div class="card acct"><div class="acct-hero">${avatarHtml(me)}<div><h3>${me.name ? esc(me.name) + ` <small class="muted">@${esc(s.username)}</small>` : '@' + esc(s.username)}</h3>
    <p class="sync-line s-${st.state}">${icon(st.state === 'syncing' ? 'sync' : 'cloud', st.state === 'syncing' ? 'spin' : '')} ${st.state === 'error' || st.state === 'offline' ? esc(st.error) : 'ซิงค์ล่าสุด: ' + ago(st.last)}</p></div></div>
    <div class="row gap wrap"><button class="btn sm pri" data-act="profile">${icon('user')} โปรไฟล์ & รหัสผ่าน</button><button class="btn sm" data-act="syncnow">${icon('sync')} ซิงค์เดี๋ยวนี้</button><button class="btn sm ghost" data-act="devices">${icon('user')} อุปกรณ์</button><button class="btn sm ghost danger" data-act="logout">${icon('logout')} ออกจากระบบ</button></div>
    <div class="devices" hidden></div></div>`;
}

function notifyCard(s) {
  const perm = notify.permission();
  const state = perm === 'unsupported' ? 'เครื่อง/เบราว์เซอร์นี้ไม่รองรับ'
    : perm === 'denied' ? 'ถูกปิดไว้ — เปิดได้ที่ตั้งค่าเว็บไซต์ของเบราว์เซอร์'
    : perm !== 'granted' ? 'ยังไม่ได้เปิด'
    : notify.pushOn() ? 'เปิดแล้ว ✓ เตือนได้แม้ปิดแอป' : sync.getSession() ? 'เปิดแล้ว ✓ (กดเปิดอีกครั้งเพื่อให้เตือนตอนปิดแอปด้วย)' : 'เปิดแล้ว ✓ เตือนตอนเปิดแอปอยู่';
  return `<div class="card"><h3>${stk('f:bell')} การแจ้งเตือน</h3>
    <p class="muted">${state}</p>
    ${!notify.isStandalone() && /iPhone|iPad/.test(navigator.userAgent) ? '<p class="muted small">iPhone/iPad: ต้องติดตั้งแอปลงหน้าจอโฮมก่อน ถึงจะแจ้งเตือนได้</p>' : ''}
    ${!sync.getSession() ? '<p class="muted small">💡 ถ้าอยากให้เตือนแม้ปิดแอปอยู่ ให้เชื่อมบัญชีก่อน</p>' : ''}
    <div class="row gap wrap"><button class="btn sm pri" data-act="notify">${icon('bell')} เปิดการแจ้งเตือน</button><button class="btn sm" data-act="ntest">ลองเตือนดู</button>
    ${notify.pushOn() ? `<button class="btn sm ghost" data-act="pushoff">ปิดเตือนตอนปิดแอป</button>` : ''}</div>
    <h4>เตือนล่วงหน้า (ค่าเริ่มต้นของนัดใหม่)</h4>
    <div class="chips">${TIMED_REM.map(o => `<button class="chip ${s.defaultRem.includes(o) ? 'on' : ''}" data-rem="${o}">${o === 0 ? 'ตรงเวลา' : 'ก่อน ' + reminderLabel({ start: '00:00' }, o)}</button>`).join('')}</div></div>`;
}

export function render(el, d, app) {
  const s = settings();
  const t = themeOf(s.theme);
  const pat = s.pattern || t.pattern;
  el.innerHTML = `<section class="settings-view">
    ${accountCard()}
    ${notifyCard(s)}
    <div class="card"><h3>${stk('f:artist_palette')} ธีมสี <small class="muted">${THEMES.length} แบบ</small></h3>
      <div class="themes">${THEMES.map(th => {
        const [img, size] = patternPreview(th.pattern, th.c.pat);
        return `<button class="theme-card ${th.id === s.theme ? 'on' : ''}" data-theme="${th.id}" style="--tbg:${th.c.bg};--tcard:${th.c.card};--tpri:${th.c.pri};--tacc:${th.c.acc};--tink:${th.c.ink};--tline:${th.c.line};background-image:${th.grad ? th.grad + ',' : ''}${img};background-size:${th.grad ? 'auto,' : ''}${size === 'auto' ? 'auto' : size}">
          <span class="tc-win"><span class="tc-bar"></span><span class="tc-cells">${'<i></i>'.repeat(8)}</span></span>
          <span class="tc-name">${stk(th.st)}<b>${th.name}</b></span>${th.id === s.theme ? `<span class="tc-check">${icon('check')}</span>` : ''}</button>`;
      }).join('')}</div></div>
    <div class="card"><h3>${stk('f:ribbon')} ลายพื้นหลัง</h3>
      <div class="pats">${[{ id: '', name: 'ตามธีม' }, ...PATTERNS].map(p => {
        const [img, size] = patternPreview(p.id || t.pattern, t.c.pat);
        return `<button class="pat ${(s.pattern || '') === p.id ? 'on' : ''}" data-pattern="${p.id}" style="background-color:${t.c.bg};background-image:${img};background-size:${size}"><small>${p.name}</small></button>`;
      }).join('')}</div></div>
    <div class="card"><h3>${stk('f:pencil')} ฟอนต์</h3>
      <div class="fonts">${FONTS.map(f => `<button class="font ${s.font === f.id ? 'on' : ''}" data-font="${f.id}" style="font-family:'${f.id}'"><b>แพลนนี่ น่ารัก 123</b><small>${f.name}</small></button>`).join('')}</div></div>
    <div class="card opts"><h3>${icon('gear')} ตัวเลือก</h3>
      <div class="opt"><span>วันแรกของสัปดาห์</span><div class="seg sm" data-opt="weekStart"><button data-v="0" class="${+s.weekStart === 0 ? 'on' : ''}">อาทิตย์</button><button data-v="1" class="${+s.weekStart === 1 ? 'on' : ''}">จันทร์</button></div></div>
      <div class="opt"><span>ปี</span><div class="seg sm" data-opt="era"><button data-v="be" class="${s.era === 'be' ? 'on' : ''}">พ.ศ.</button><button data-v="ce" class="${s.era === 'ce' ? 'on' : ''}">ค.ศ.</button></div></div>
      <label class="opt"><span>แสดงวันหยุดไทย</span><span class="sw"><input type="checkbox" data-tog="holidays" ${s.holidays ? 'checked' : ''}><span></span></span></label>
      <label class="opt"><span>สีประจำวัน (อาทิตย์แดง จันทร์เหลือง…)</span><span class="sw"><input type="checkbox" data-tog="dayColors" ${s.dayColors ? 'checked' : ''}><span></span></span></label>
      <label class="opt"><span>เสียงน่ารักๆ</span><span class="sw"><input type="checkbox" data-tog="sound" ${s.sound ? 'checked' : ''}><span></span></span></label>
    </div>
    <div class="card install"><h3>${stk('f:mobile_phone')} ติดตั้งเป็นแอป</h3>
      ${notify.isStandalone() ? '<p class="muted">ติดตั้งเรียบร้อยแล้ว ✓</p>' : `
      ${app.installPrompt ? `<button class="btn pri" data-act="install">${icon('download')} ติดตั้งแพลนนี่ลงเครื่องนี้</button>` : ''}
      <ul class="howto">
        <li><b>Android (Chrome):</b> แตะ ⋮ มุมขวาบน → <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b></li>
        <li><b>iPhone / iPad (Safari):</b> แตะปุ่มแชร์ <b>⬆︎</b> → <b>เพิ่มไปยังหน้าจอโฮม</b></li>
        <li><b>คอม (Chrome / Edge):</b> กดไอคอน <b>ติดตั้ง</b> ⊕ ท้ายแถบที่อยู่เว็บ</li>
      </ul>`}</div>
    <div class="card"><h3>${stk('f:package')} ข้อมูล</h3>
      <p class="muted small">ในเครื่องนี้มี ${store.count()} รายการ</p>
      <div class="row gap wrap"><button class="btn sm" data-act="export">${icon('download')} สำรองข้อมูล (ไฟล์)</button>
      <label class="btn sm">${icon('upload')} นำเข้าไฟล์สำรอง<input type="file" accept=".json,application/json" data-act="import" hidden></label>
      <button class="btn sm ghost danger" data-act="wipe">${icon('trash')} ลบข้อมูลในเครื่องนี้</button></div></div>
    <div class="card about">${mascot('smile')}<div><h3>Plannie แพลนนี่ v${VERSION}</h3>
      <p class="muted small">สติกเกอร์ 3D: Microsoft Fluent Emoji (MIT) · ฟอนต์: Google Fonts (OFL) · วันหยุด: ปฏิทินวันหยุดไทยของ Google · ตัวละครแพลนนี่และสติกเกอร์ข้อความ/วาชิเทป วาดขึ้นใหม่สำหรับแอปนี้</p></div></div>
  </section>`;

  el.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.theme) {
      const go = () => saveSettings({ theme: b.dataset.theme, pattern: '' });
      document.startViewTransition ? document.startViewTransition(go) : go();
      sound('pop'); return;
    }
    if (b.dataset.pattern !== undefined) { saveSettings({ pattern: b.dataset.pattern }); return; }
    if (b.dataset.font) { saveSettings({ font: b.dataset.font }); return; }
    const opt = b.closest('[data-opt]');
    if (opt && b.dataset.v !== undefined) { const k = opt.dataset.opt; saveSettings({ [k]: k === 'weekStart' ? +b.dataset.v : b.dataset.v }); return; }
    if (b.dataset.rem !== undefined) {
      const o = +b.dataset.rem; const cur = settings().defaultRem;
      const next = cur.includes(o) ? cur.filter(x => x !== o) : [...cur, o];
      saveSettings({ defaultRem: next }); return;
    }
    const act = b.dataset.act;
    if (act === 'profile') { openProfile(app); return; }
    if (act === 'notify') { toast(await notify.enable(), stk('f:bell')); app.render(); }
    else if (act === 'ntest') toast(await notify.test(), stk('f:bell'));
    else if (act === 'pushoff') { await notify.disablePush(); toast('ปิดการเตือนตอนปิดแอปแล้ว'); app.render(); }
    else if (act === 'install' && app.installPrompt) { app.installPrompt.prompt(); app.installPrompt = null; }
    else if (act === 'syncnow') { await sync.syncNow(); app.render(); toast(sync.getStatus().state === 'ok' ? 'ซิงค์เรียบร้อย ✓' : sync.getStatus().error, stk('f:cloud')); }
    else if (act === 'devices') {
      const box = el.querySelector('.devices');
      box.hidden = !box.hidden;
      if (!box.hidden) {
        box.innerHTML = '<p class="muted small">กำลังโหลด…</p>';
        try {
          const r = await sync.me();
          box.innerHTML = `<ul class="dev-list">${r.devices.map(x => `<li>${icon('user', 'tiny')} ${esc(x.device || 'อุปกรณ์')} <small class="muted">ใช้ล่าสุด ${new Date(x.lastSeen).toLocaleString('th-TH')}</small></li>`).join('')}</ul>
            <p class="muted small">เครื่องที่รับแจ้งเตือนตอนปิดแอป: ${r.subs} เครื่อง</p>`;
        } catch (err) { box.innerHTML = `<p class="err">${esc(err.message)}</p>`; }
      }
    } else if (act === 'logout') {
      const wipe = await confirmBox('ออกจากระบบแล้ว จะลบข้อมูลที่อยู่ในเครื่องนี้ด้วยไหม?<br><small>(ข้อมูลในบัญชียังอยู่ครบ)</small>', { ok: 'ลบในเครื่องด้วย', cancel: 'เก็บไว้ในเครื่อง', pose: 'wow' });
      await notify.disablePush();
      await sync.logout(wipe);
      toast('ออกจากระบบแล้ว'); app.render();
    } else if (act === 'export') {
      const data = JSON.stringify({ app: 'plannie', version: 1, exported: new Date().toISOString(), docs: store.allRaw().filter(x => !x.deleted) }, null, 1);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = `plannie-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('ดาวน์โหลดไฟล์สำรองแล้ว', stk('f:package'));
    } else if (act === 'wipe') {
      if (await confirmBox('ลบข้อมูลทั้งหมดในเครื่องนี้จริงๆ ใช่ไหม?<br><small>ถ้าเชื่อมบัญชีอยู่ ข้อมูลในบัญชีจะไม่หาย</small>', { ok: 'ลบเลย', danger: true })) {
        const s0 = sync.getSession();
        await store.wipe();
        if (s0) localStorage.setItem('plannie.session', JSON.stringify(s0));
        toast('ลบแล้ว'); app.render();
        if (s0) sync.syncNow();
      }
    }
  };
  el.onchange = async e => {
    const t2 = e.target;
    if (t2.dataset.tog) { saveSettings({ [t2.dataset.tog]: t2.checked }); return; }
    if (t2.dataset.act === 'import' && t2.files[0]) {
      try {
        const data = JSON.parse(await t2.files[0].text());
        const n = store.importDocs(data.docs || []);
        toast(`นำเข้าแล้ว ${n} รายการ`, stk('f:package'));
      } catch { toast('ไฟล์ไม่ถูกต้อง'); }
    }
  };
  const form = el.querySelector('[data-auth]');
  if (form) {
    form.addEventListener('submit', e => e.preventDefault());
    form.addEventListener('click', async e => {
      const b = e.target.closest('[data-kind]'); if (!b) return;
      e.preventDefault();
      const u = sync.normUser(form.u.value), p = form.p.value;
      const err = form.querySelector('.err');
      const bad = sync.checkUser(u) || (p.length < 6 ? 'รหัสผ่านอย่างน้อย 6 ตัวน้า' : '');
      if (bad) { err.textContent = bad; err.hidden = false; return; }
      const kind = b.dataset.kind;
      const local = store.count();
      let merge = true;
      if (kind === 'login' && local > 0) merge = await confirmBox(`ในเครื่องนี้มีข้อมูลอยู่ ${local} รายการ<br>รวมเข้ากับบัญชีด้วยไหม?`, { ok: 'รวมเข้าไปด้วย', cancel: 'ไม่ ใช้ของบัญชีอย่างเดียว', pose: 'love' });
      b.disabled = true; err.hidden = true;
      b.innerHTML = `${icon('sync', 'spin')} รอแป๊บนึง…`;
      try {
        await sync[kind](u, p);
        // touch local data only after the account is confirmed (a wrong password must never wipe anything)
        if (merge) store.markAllDirty(); else await store.wipe();
        await sync.syncNow();
        if (notify.permission() === 'granted') notify.enable().catch(() => {});
        sound('chime');
        toast(kind === 'signup' ? 'สมัครเรียบร้อย! ยินดีต้อนรับ 🎉' : 'เข้าสู่ระบบแล้ว ข้อมูลกำลังซิงค์~', stk('f:party_popper'));
        app.render();
      } catch (ex) {
        err.textContent = ex.status === 409 ? 'ชื่อผู้ใช้นี้มีคนใช้แล้ว ลองชื่ออื่นน้า' : ex.status === 401 ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : ex.status === 429 ? 'ลองผิดหลายครั้งเกินไป รอสักครู่แล้วลองใหม่นะ' : 'เชื่อมต่อไม่ได้: ' + ex.message;
        err.hidden = false; b.disabled = false;
        b.innerHTML = kind === 'login' ? `${icon('user')} เข้าสู่ระบบ` : `${icon('sparkle')} สมัครใหม่`;
      }
    });
  }
}
