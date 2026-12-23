// Render the app icons (Plannie mascot) with headless Chrome.  usage: node tools/make_icons.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, serve, sleep } from './chrome.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const out = path.join(root, 'icons');
const server = await serve(root);
const chrome = await launch();
const p = await chrome.page({ width: 600, height: 600, dpr: 1, mobile: false });
await p.goto(`http://127.0.0.1:${server.port}/css/fonts.css`);
await p.cdp('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

const draw = (kind) => `(async () => {
  const { mascot } = await import('/js/ui.js');
  document.documentElement.style.cssText = '--pri:#ff7fa8;--acc:#ffc56e;background:transparent';
  document.body.style.cssText = 'margin:0;background:transparent';
  const kind = ${JSON.stringify(kind)};
  const full = kind === 'maskable' || kind === 'apple';
  const rings = kind === 'badge' ? '' : '<div style="position:absolute;top:' + (full ? 70 : 34) + 'px;left:50%;transform:translateX(-50%);display:flex;gap:' + (full ? 150 : 190) + 'px">' +
    '<i style="width:34px;height:34px;border-radius:50%;background:#fff6f9;box-shadow:inset 0 4px 0 #f08aae"></i><i style="width:34px;height:34px;border-radius:50%;background:#fff6f9;box-shadow:inset 0 4px 0 #f08aae"></i></div>';
  const size = kind === 'maskable' ? 300 : kind === 'apple' ? 380 : kind === 'badge' ? 500 : 400;
  document.body.innerHTML = '<div id="ic" style="position:relative;width:512px;height:512px;' +
    (kind === 'badge' ? '' : 'background:radial-gradient(circle at 30% 25%,#ffe6ef 0,#ffc4d8 55%,#ffa9c6 100%);') +
    (full || kind === 'badge' ? '' : 'border-radius:116px;') + 'overflow:hidden">' + rings +
    '<div style="position:absolute;left:50%;top:' + (kind === 'badge' ? 50 : 56) + '%;width:' + size + 'px;height:' + size + 'px;transform:translate(-50%,-50%);' +
    (kind === 'badge' ? 'filter:brightness(0) invert(1)' : 'filter:drop-shadow(0 10px 0 rgba(200,80,130,.25))') + '">' + mascot(kind === 'badge' ? 'happy' : 'love') + '</div>' +
    (kind === 'badge' ? '' : '<div style="position:absolute;right:' + (full ? 120 : 70) + 'px;bottom:' + (full ? 115 : 60) + 'px;width:70px;height:70px;transform:rotate(12deg)"><img src="/stickers/f/sparkles.webp" style="width:100%"></div>') +
    '</div>';
  await new Promise(r => setTimeout(r, 400));
})()`;
for (const [kind, files] of [['icon', [['icon-512.png', 512], ['icon-192.png', 192]]], ['maskable', [['maskable-512.png', 512]]], ['apple', [['apple-touch-icon.png', 180]]], ['badge', [['badge-96.png', 96]]]]) {
  await p.ev(draw(kind));
  for (const [name, px] of files) {
    await p.shot(path.join(out, name), { clip: { x: 0, y: 0, width: 512, height: 512, scale: px / 512 } });
    console.log('wrote', name);
  }
}
if (p.errors.length) console.log('errors:', p.errors);
p.close(); chrome.close(); server.close();
