// Profile sheet: nickname + avatar (synced with the settings doc), change username/password,
// log out other devices, delete the account.
import { esc, icon, mascot, sheet, toast, confirmBox, sound } from './ui.js';
import { stk, pickSticker } from './stickers.js';
import { settings, saveSettings } from './model.js';
import * as sync from './sync.js';
import * as notify from './notify.js';

export const avatarHtml = (s = settings(), cls = '') => s.avatar ? `<span class="avatar ${cls}">${stk(s.avatar)}</span>` : `<span class="avatar ${cls}">${mascot('happy')}</span>`;

const errText = e => e.status === 403 ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง' : e.status === 409 ? 'ชื่อผู้ใช้นี้มีคนใช้แล้ว' : e.status === 429 ? 'ลองผิดหลายครั้งเกินไป รอ 10 นาทีแล้วลองใหม่นะ'
  : e.status === 400 ? 'ข้อมูลไม่ถูกต้อง' : 'เชื่อมต่อไม่ได้: ' + e.message;

export function openProfile(app) {
  const s = settings(), ses = sync.getSession();
  const sh = sheet(`<div class="dlg prof">
    <h3>${icon('user')} โปรไฟล์ของฉัน</h3>
    <button class="prof-av" data-p="avatar" aria-label="เปลี่ยนรูปโปรไฟล์">${avatarHtml(s, 'big')}<small>แตะเพื่อเปลี่ยนรูป</small></button>
    <label class="prof-row"><span>ชื่อเล่น</span><input class="inp" name="nick" maxlength="30" placeholder="ให้แพลนนี่เรียกว่าอะไรดี~" value="${esc(s.name || '')}"></label>
    ${ses ? `
    <div class="prof-sec"><h4>${icon('key')} บัญชี @${esc(ses.username)}</h4>
      <form class="prof-form" data-acc autocomplete="off">
        <input class="inp" name="cur" type="password" autocomplete="current-password" placeholder="รหัสผ่านปัจจุบัน (ต้องใส่ทุกครั้ง)">
        <input class="inp" name="nu" autocapitalize="none" spellcheck="false" autocomplete="username" placeholder="ชื่อผู้ใช้ใหม่ (ไม่เปลี่ยนก็ปล่อยไว้)" value="${esc(ses.username)}">
        <input class="inp" name="np" type="password" autocomplete="new-password" placeholder="รหัสผ่านใหม่ (ไม่เปลี่ยนก็เว้นว่าง)">
        <input class="inp" name="np2" type="password" autocomplete="new-password" placeholder="พิมพ์รหัสผ่านใหม่อีกครั้ง">
        <p class="err" hidden></p>
        <button class="btn sm pri" data-p="acc">${icon('check')} บันทึกชื่อผู้ใช้ / รหัสผ่าน</button>
        <p class="muted small">เปลี่ยนแล้ว เครื่องอื่นจะถูกออกจากระบบ ต้องเข้าใหม่ด้วยข้อมูลใหม่</p>
      </form>
      <div class="row gap wrap"><button class="btn sm ghost" data-p="others">${icon('logout')} ออกจากระบบเครื่องอื่นทั้งหมด</button>
      <button class="btn sm ghost danger" data-p="delete">${icon('trash')} ลบบัญชี</button></div>
    </div>` : `<p class="muted small">เชื่อมบัญชีแล้วจะเปลี่ยนชื่อผู้ใช้/รหัสผ่านได้ที่นี่</p>`}
    <div class="row gap end"><button class="btn pri" data-p="done">${icon('check')} เสร็จแล้ว</button></div>
  </div>`, { cls: 'small' });
  const el = sh.el;
  const nick = el.querySelector('[name=nick]');
  const saveNick = () => { const v = nick.value.trim(); if (v !== (settings().name || '')) saveSettings({ name: v }); };
  nick.addEventListener('change', saveNick);
  el.addEventListener('submit', e => e.preventDefault());
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    e.preventDefault();
    const p = b.dataset.p;
    if (p === 'done') { saveNick(); sh.close(); app.render(); return; }
    if (p === 'avatar') {
      const ref = await pickSticker({ title: 'รูปโปรไฟล์', none: true, tabs: 'img' });
      if (ref === null) return;
      saveSettings({ avatar: ref });
      el.querySelector('.prof-av').innerHTML = `${avatarHtml(settings(), 'big')}<small>แตะเพื่อเปลี่ยนรูป</small>`;
      sound('pop'); return;
    }
    if (p === 'acc') {
      const f = el.querySelector('[data-acc]'), err = f.querySelector('.err');
      const show = t => { err.textContent = t; err.hidden = !t; };
      const cur = f.cur.value, nu = sync.normUser(f.nu.value), np = f.np.value;
      if (!cur) return show('ใส่รหัสผ่านปัจจุบันก่อนนะ');
      const bad = sync.checkUser(nu); if (bad) return show(bad);
      if (np && np.length < 6) return show('รหัสผ่านใหม่อย่างน้อย 6 ตัวน้า');
      if (np !== f.np2.value) return show('รหัสผ่านใหม่สองช่องไม่ตรงกัน');
      if (nu === sync.getSession().username && !np) return show('ยังไม่ได้เปลี่ยนอะไรเลยน้า');
      show(''); b.disabled = true;
      try {
        await sync.changeAccount(cur, nu, np);
        toast('บันทึกแล้ว ✓ เครื่องอื่นต้องเข้าสู่ระบบใหม่', stk('f:key'));
        f.cur.value = f.np.value = f.np2.value = '';
        el.querySelector('.prof-sec h4').innerHTML = `${icon('key')} บัญชี @${esc(sync.getSession().username)}`;
        if (notify.permission() === 'granted') notify.enable().catch(() => {});
      } catch (ex) { show(errText(ex)); }
      b.disabled = false; return;
    }
    if (p === 'others') {
      if (!await confirmBox('ออกจากระบบทุกเครื่อง ยกเว้นเครื่องนี้?', { ok: 'ออกจากระบบเลย', pose: 'wow' })) return;
      try { await sync.logoutOthers(); toast('เครื่องอื่นออกจากระบบแล้ว'); } catch (ex) { toast(errText(ex)); }
      return;
    }
    if (p === 'delete') {
      const pw = await askPassword();
      if (!pw) return;
      if (!await confirmBox('ลบบัญชีและข้อมูลทั้งหมดบนเซิร์ฟเวอร์จริงๆ ใช่ไหม?<br><small>ข้อมูลในเครื่องนี้ยังอยู่ (เก็บแบบไม่มีบัญชี) · กู้คืนไม่ได้</small>', { ok: 'ลบบัญชี', danger: true })) return;
      try {
        await notify.disablePush();
        await sync.deleteAccount(pw);
        sh.close(); toast('ลบบัญชีแล้ว ข้อมูลยังอยู่ในเครื่องนี้'); app.render();
      } catch (ex) { toast(errText(ex)); }
    }
  });
}

function askPassword() {
  return new Promise(res => {
    const s = sheet(`<div class="dlg"><h3>ยืนยันด้วยรหัสผ่าน</h3>
      <input class="inp" type="password" autocomplete="current-password" placeholder="รหัสผ่านปัจจุบัน">
      <div class="row gap end"><button class="btn" data-v="0">ยกเลิก</button><button class="btn danger" data-v="1">ต่อไป</button></div></div>`,
      { cls: 'small', onClose: v => res(v || '') });
    const inp = s.el.querySelector('input');
    setTimeout(() => inp.focus(), 50);
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (b) s.close(b.dataset.v === '1' ? inp.value : ''); });
  });
}
