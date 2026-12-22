// What every API route shares: answers, reading and checking what a phone sent, sign-in by token, and
// limits on guessing. Plan: docs/plan/09-keys-and-phones.md
import { MIN, hmacHex } from './util.js';

export const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
});
export function fail(status, code) { throw Object.assign(new Error(code), { status, code }); }

const MAX_BODY = 2 * 1024 * 1024;
export async function readBody(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY) fail(413, 'too_big');
  const text = await request.text();
  if (text.length > MAX_BODY) fail(413, 'too_big');
  let b = null;
  try { b = JSON.parse(text); } catch { /* refused below */ }
  return b && typeof b === 'object' && !Array.isArray(b) ? b : fail(400, 'bad_request');
}

// Locked values and ids are letters, digits, - and _, some with a dot after the key number.
export const text = (v, max) => (typeof v === 'string' && v.length <= max && /^[\w.-]+$/.test(v) ? v : fail(400, 'bad_request'));
export const lockedKey = (v) => JSON.stringify({ epk: text(v?.epk, 200), data: text(v?.data, 300) });
export const publicKey = (v) => (/^[\w-]{87}$/.test(v) ? v : fail(400, 'bad_request')); // 65 bytes, a P-256 point
// Exactly these names, each a locked key: { family: '…', … }
export function lockedKeys(v, names) {
  if (!v || typeof v !== 'object' || Object.keys(v).sort().join() !== [...names].sort().join()) fail(400, 'wrong_keys');
  return Object.fromEntries(names.map((n) => [n, lockedKey(v[n])]));
}

export const randomId = (bytes) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const sha256 = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');

// Counts tries per address and refuses past `max` in 15 minutes. The address is kept only as a keyed hash.
export const TRY_WINDOW = 15 * MIN;
export async function overLimit(request, env, what, max) {
  const now = Date.now();
  const key = `${what}:${(await hmacHex(env.OPS_TOKEN || 'none', request.headers.get('CF-Connecting-IP') ?? '')).slice(0, 32)}`;
  await env.DB.prepare('DELETE FROM rate_limits WHERE window_start < ?1').bind(now - TRY_WINDOW).run();
  await env.DB.prepare('INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1) ON CONFLICT(key) DO UPDATE SET count = count + 1').bind(key, now).run();
  return (await env.DB.prepare('SELECT count FROM rate_limits WHERE key = ?1').bind(key).first()).count > max;
}

// The phone a request came from, with its member's role from the roster, never from what the phone says.
// A removed phone is told so, and erases what it stored.
export async function phoneOf(request, env, { waiting = false, adult = false } = {}) {
  const token = /^Bearer ([\w-]{43})$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) fail(401, 'signed_out');
  const p = await env.DB.prepare('SELECT p.id, p.member, p.approved_at, p.removed_at, p.public_key, m.role FROM phones p LEFT JOIN members m ON m.id = p.member WHERE p.token_hash = ?1').bind(await sha256(token)).first();
  if (!p) fail(401, 'signed_out');
  if (p.removed_at) fail(401, 'removed');
  if (!p.approved_at && !waiting) fail(403, 'waiting');
  if (adult && p.role !== 'adult') fail(403, 'not_allowed');
  return p;
}
