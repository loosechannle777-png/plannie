// Open Plannie on this computer without publishing anything:  node tools/serve.mjs [port]
// (http://127.0.0.1 counts as a secure origin, so install + notifications work in Chrome/Edge)
import path from 'node:path';
import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { serve } from './chrome.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const port = Number(process.argv[2]) || 5173;
const s = await serve(root, port);
const url = `http://127.0.0.1:${s.port}/`;
console.log(`Plannie is running at ${url}  (close this window to stop)`);
if (process.platform === 'win32' && !process.env.NO_OPEN) exec(`start "" "${url}"`);
