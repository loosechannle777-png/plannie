// Tiny headless-Chrome driver (DevTools protocol over WebSocket) + static file server for the web folder.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

export const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

export function serve(root, port = 0) {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p.endsWith('/')) p += 'index.html';
      const f = path.join(root, p);
      if (!f.startsWith(root)) { rsp.writeHead(403); rsp.end(); return; }
      fs.readFile(f, (e, b) => {
        if (e) { rsp.writeHead(404); rsp.end('not found'); return; }
        rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        rsp.end(b);
      });
    }).listen(port, '127.0.0.1', () => res({ srv, port: srv.address().port, close: () => srv.close() }));
  });
}

export async function launch() {
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'plannie-'));
  const port = 9400 + Math.floor(Math.random() * 500);
  const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run',
    '--no-default-browser-check', '--hide-scrollbars', '--disable-features=Translate', 'about:blank'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    await sleep(200);
    try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch {}
  }
  async function page({ width = 390, height = 844, dpr = 2, mobile = true } = {}) {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise(r => { ws.onopen = r; });
    let id = 0;
    const wait = new Map(), handlers = new Map(), errors = [], logs = [];
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); }
      if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      if (d.method === 'Runtime.consoleAPICalled') {
        const txt = d.params.args.map(a => a.value ?? a.description ?? '').join(' ');
        logs.push(`[${d.params.type}] ${txt}`);
        if (d.params.type === 'error') errors.push('console.error: ' + txt);
      }
      if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(d.params.entry.text + ' ' + (d.params.entry.url || ''));
      (handlers.get(d.method) || []).forEach(f => f(d.params));
    };
    const cdp = (method, params = {}) => new Promise(r => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Log.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
    if (mobile) {
      await cdp('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await cdp('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' });
    }
    const ev = async expr => {
      const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error('eval: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
      return r.result?.result?.value;
    };
    return {
      cdp, ev, errors, logs,
      on: (m, f) => { if (!handlers.has(m)) handlers.set(m, []); handlers.get(m).push(f); },
      goto: async url => { await cdp('Page.navigate', { url }); await sleep(1200); },
      shot: async (file, opts = {}) => {
        const r = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!opts.full, ...(opts.clip ? { clip: { scale: 1, ...opts.clip } } : {}) });
        fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
      },
      // click the centre of the first element matching a CSS selector (real mouse events)
      click: async sel => {
        const box = await ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2}; })()`);
        if (!box) throw new Error('no element ' + sel);
        for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: box.x, y: box.y, button: 'left', clickCount: 1 });
        await sleep(350);
      },
      type: async text => { await cdp('Input.insertText', { text }); await sleep(100); },
      key: async key => {
        const codes = { Enter: 13, Escape: 27 };
        for (const type of ['keyDown', 'keyUp']) await cdp('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: codes[key] || 0, text: key === 'Enter' ? '\r' : undefined });
        await sleep(200);
      },
      close: () => { try { ws.close(); } catch {} },
    };
  }
  return { port, page, close: () => { try { proc.kill(); } catch {} } };
}
export { sleep };
