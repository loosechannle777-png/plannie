// Web Push with WebCrypto only: RFC 8291 (aes128gcm payload encryption) + RFC 8292 (VAPID).
// Runs in Cloudflare Workers and in Node >= 20 (globalThis.crypto).

const te = new TextEncoder();
export const b64u = {
  enc(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    return Uint8Array.from(s, c => c.charCodeAt(0));
  },
};
export function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
const hkdfKey = ikm => crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
const hkdfBits = async (key, salt, info, bytes) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
const CEK_INFO = te.encode('Content-Encoding: aes128gcm\0');
const NONCE_INFO = te.encode('Content-Encoding: nonce\0');

// Encrypt `plaintext` (Uint8Array) for one subscription. Returns the full request body.
export async function encrypt(plaintext, p256dh, auth) {
  const uaPub = b64u.dec(p256dh);
  const secret = b64u.dec(auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  // RFC 8291: IKM = HKDF(auth, ecdh, "WebPush: info" || ua_pub || as_pub, 32); CEK/nonce = HKDF(salt, IKM, ...)
  const ikm = await hkdfBits(await hkdfKey(ecdh), secret, concat(te.encode('WebPush: info\0'), uaPub, asPub), 32);
  const ikmKey = await hkdfKey(ikm);
  const cek = await hkdfBits(ikmKey, salt, CEK_INFO, 16);
  const nonce = await hkdfBits(ikmKey, salt, NONCE_INFO, 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(plaintext, [2])));
  const header = new Uint8Array(16 + 4 + 1 + asPub.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPub.length;
  header.set(asPub, 21);
  return concat(header, ct);
}

// The private key is stored as just its "d" value (base64url, 43 chars); x and y come from the public key.
let keyCache = null;
async function signingKey(d, publicKey) {
  if (keyCache && keyCache.d === d && keyCache.pub === publicKey) return keyCache.key;
  const pub = b64u.dec(publicKey);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID_PUBLIC must be an uncompressed P-256 key');
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: String(d).trim(), x: b64u.enc(pub.slice(1, 33)), y: b64u.enc(pub.slice(33)), ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  keyCache = { d, pub: publicKey, key };
  return key;
}
// One signed JWT per push service, reused while it has more than an hour left (saves CPU per push).
const jwtCache = new Map();
export async function vapidHeader(endpoint, subject, privateD, publicKey) {
  const aud = new URL(endpoint).origin;
  const now = Math.floor(Date.now() / 1000);
  const id = `${aud} ${subject} ${publicKey}`;
  const hit = jwtCache.get(id);
  if (hit && hit.exp - now > 3600) return hit.header;
  const enc = o => b64u.enc(te.encode(JSON.stringify(o)));
  const exp = now + 12 * 3600;
  const unsigned = `${enc({ typ: 'JWT', alg: 'ES256' })}.${enc({ aud, exp, sub: subject })}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signingKey(privateD, publicKey), te.encode(unsigned)));
  const header = `vapid t=${unsigned}.${b64u.enc(sig)}, k=${publicKey}`;
  if (jwtCache.size > 50) jwtCache.clear();
  jwtCache.set(id, { exp, header });
  return header;
}

// Send one notification. Returns the push service HTTP status (201 = ok, 404/410 = subscription gone).
export async function sendPush(sub, data, env, ttl = 6 * 3600) {
  const body = await encrypt(te.encode(JSON.stringify(data)), sub.p256dh, sub.auth);
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      TTL: String(ttl), Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream',
      Authorization: await vapidHeader(sub.endpoint, env.VAPID_SUBJECT, env.VAPID_PRIVATE, env.VAPID_PUBLIC),
    },
    body,
  });
  return res.status;
}
