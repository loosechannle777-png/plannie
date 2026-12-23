// Creates the Web Push (VAPID) key pair once: vapid.json (keep it private, never commit it),
// .dev.vars for local testing, and the public key in wrangler.toml. Does nothing if vapid.json exists.
//   node make-keys.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';

const here = new URL('.', import.meta.url);
const file = n => new URL(n, here);
let v;
if (fs.existsSync(file('vapid.json'))) {
  v = JSON.parse(fs.readFileSync(file('vapid.json'), 'utf8'));
  console.log('vapid.json already exists - keeping it');
} else {
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const jwk = privateKey.export({ format: 'jwk' });
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  v = { publicKey, privateJwk: { kty: 'EC', crv: 'P-256', d: jwk.d, x: jwk.x, y: jwk.y } };
  fs.writeFileSync(file('vapid.json'), JSON.stringify(v, null, 1));
  console.log('new key pair written to vapid.json');
}
if (!fs.existsSync(file('.dev.vars'))) fs.writeFileSync(file('.dev.vars'), `VAPID_PRIVATE=${v.privateJwk.d}\nDEV=1\n`);
const toml = fs.readFileSync(file('wrangler.toml'), 'utf8');
const next = toml.replace(/VAPID_PUBLIC = "[^"]*"/, `VAPID_PUBLIC = "${v.publicKey}"`);
if (next !== toml) { fs.writeFileSync(file('wrangler.toml'), next); console.log('wrangler.toml: VAPID_PUBLIC updated'); }
