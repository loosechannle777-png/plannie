// Checks webpush.js against an independent RFC 8291 decryptor (node:crypto HKDF + AES-GCM)
// and verifies the VAPID JWT signature (RFC 8292). Run: node test/test_webpush.mjs
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { encrypt, vapidHeader } from '../src/webpush.js';

export function decryptPush(buf, uaEcdh, auth) {
  buf = Buffer.from(buf);
  const salt = buf.subarray(0, 16), rs = buf.readUInt32BE(16), idlen = buf[20];
  const asPub = buf.subarray(21, 21 + idlen), ct = buf.subarray(21 + idlen);
  assert.equal(idlen, 65, 'keyid = uncompressed P-256 point');
  assert.ok(ct.length <= rs, 'single record');
  const ecdh = uaEcdh.computeSecret(asPub);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), uaEcdh.getPublicKey(), asPub]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdh, auth, info, 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const pt = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  let end = pt.length - 1;
  while (end >= 0 && pt[end] === 0) end--;
  assert.equal(pt[end], 2, 'last-record delimiter');
  return pt.subarray(0, end).toString('utf8');
}

export function verifyVapid(header, endpoint, subject) {
  const m = header.match(/^vapid t=([^,]+), k=([A-Za-z0-9_-]+)$/);
  assert.ok(m, 'vapid header format');
  const [h, p, s] = m[1].split('.');
  const pub = Buffer.from(m[2], 'base64url');
  assert.equal(pub.length, 65);
  const key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') }, format: 'jwk' });
  assert.ok(crypto.verify('sha256', Buffer.from(h + '.' + p), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), 'JWT signature');
  const head = JSON.parse(Buffer.from(h, 'base64url')), claims = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(head.alg, 'ES256');
  assert.equal(claims.aud, new URL(endpoint).origin);
  assert.equal(claims.sub, subject);
  const left = claims.exp - Date.now() / 1000;
  assert.ok(left > 3600 && left <= 24 * 3600, 'exp within 24 h');
  return m[2];
}

export function fakeBrowser() {
  const ua = crypto.createECDH('prime256v1');
  ua.generateKeys();
  const auth = crypto.randomBytes(16);
  return { ua, auth, keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('test_webpush.mjs')) {
  const b = fakeBrowser();
  for (const msg of ['', 'hi', JSON.stringify({ title: 'ประชุมทีม 🔔', body: 'อีก 15 นาที · 10:00–11:00', x: 'ก'.repeat(900) })]) {
    const body = await encrypt(new TextEncoder().encode(msg), b.keys.p256dh, b.keys.auth);
    assert.equal(decryptPush(body, b.ua, b.auth), msg);
  }
  // wrong auth secret must fail
  const body = await encrypt(new TextEncoder().encode('secret'), b.keys.p256dh, b.keys.auth);
  assert.throws(() => decryptPush(body, b.ua, crypto.randomBytes(16)));
  // VAPID
  const fs = await import('node:fs');
  const v = JSON.parse(fs.readFileSync(new URL('../vapid.json', import.meta.url)));
  const ep = 'https://fcm.googleapis.com/fcm/send/abc123';
  const hdr = await vapidHeader(ep, 'https://example.org/app/', v.privateJwk.d, v.publicKey);
  assert.equal(verifyVapid(hdr, ep, 'https://example.org/app/'), v.publicKey);
  console.log('webpush: encrypt/decrypt x3, tamper check, VAPID JWT — all OK');
}
