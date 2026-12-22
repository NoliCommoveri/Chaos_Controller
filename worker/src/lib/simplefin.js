// SimpleFIN itself: claiming a setup token, reading an answer, and locking both the access address and what the
// banks sent. Copied from Lifehack (worker/src/bank.js); everything between the two "copied" lines stays identical
// (tests/copied.test.mjs), and a fix in one goes into both. Plan: docs/plan/03-money.md (SimpleFIN)
import { DAY, MIN, b64u, unb64u } from './util.js';

export const CHECK_HOURS = [6, 11, 16, 21];
export const TX_DAYS = 30;  // how far back to ask for charges (SimpleFIN goes to 90, but warns past 45)
export const TX_KEEP = 150; // charges kept for each account, newest first; pending ones are always kept
const enc = new TextEncoder();
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };

// ---- copied: connection ----
const okHost = (h) => h === 'simplefin.org' || h.endsWith('.simplefin.org');
export function claimUrlOf(token) {
  let text;
  try { text = atob(String(token || '').trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; }
  let u;
  try { u = new URL(text.trim()); } catch { return null; }
  return u.protocol === 'https:' && okHost(u.hostname) && !u.username && !u.password ? u.href : null;
}
export function readAccessUrl(text) {
  let u;
  try { u = new URL(String(text || '').trim()); } catch { return null; }
  if (u.protocol !== 'https:' || !okHost(u.hostname) || !u.username || !u.password) return null;
  return u.href;
}
export async function claim(claimUrl, fetchFn = fetch) {
  let res;
  try { res = await fetchFn(claimUrl, { method: 'POST', headers: { 'Content-Length': '0' } }); } catch { return { error: 'simplefin_unreachable' }; }
  if (res.status === 403) return { error: 'token_used' };
  if (!res.ok) return { error: 'simplefin_unreachable' };
  const access = readAccessUrl(await res.text());
  return access ? { access } : { error: 'simplefin_unreachable' };
}

// ---------- BANK_KEY: locks the access address ----------
export const bankKeySet = (env) => typeof env.BANK_KEY === 'string' && env.BANK_KEY.length >= 32;
async function accessKey(env) {
  const base = await crypto.subtle.importKey('raw', enc.encode(env.BANK_KEY), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('lifehack-bank-access') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function lockAccess(env, householdId, access) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('bank-access:' + householdId) }, await accessKey(env), enc.encode(access)));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return b64u(out);
}
export async function openAccess(env, householdId, blob) {
  if (!bankKeySet(env)) return null;
  try {
    const raw = unb64u(blob);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.subarray(0, 12), additionalData: enc.encode('bank-access:' + householdId) }, await accessKey(env), raw.subarray(12));
    return new TextDecoder().decode(pt);
  } catch { return null; } // BANK_KEY was changed: connect again with a new token
}
// A long random value for /ops to show while BANK_KEY isn't set. Made fresh each time; nothing keeps it.
export const newBankKey = () => b64u(crypto.getRandomValues(new Uint8Array(32)));

// ---------- reading SimpleFIN's answer ----------
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };
const ms = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n * 1000 : null; };
// What's kept from one answer, before it's locked: each account's name, balance and last
// charges, and SimpleFIN's messages (like a bank asking her to sign in again).
export function shapeSnapshot(data, now = Date.now()) {
  const conns = new Map((Array.isArray(data?.connections) ? data.connections : []).map((c) => [str(c.conn_id, 100), str(c.name || c.org_name, 100)]));
  const accounts = (Array.isArray(data?.accounts) ? data.accounts : []).slice(0, 60).map((a) => {
    const conn = str(a.conn_id, 100);
    const tx = (Array.isArray(a.transactions) ? a.transactions : []).map((t) => ({
      id: str(t.id, 100), amount: num(t.amount), desc: str(t.description || t.payee || t.memo, 120),
      posted: ms(t.posted), at: ms(t.transacted_at), pending: !!t.pending || !ms(t.posted),
    })).filter((t) => t.amount !== null).sort((x, y) => (y.at || y.posted || now) - (x.at || x.posted || now))
      // Every pending charge is kept, as each one comes off her balance (Jen, Dec 1); then the newest posted ones.
      .filter(((n) => (t) => t.pending || n++ < TX_KEEP)(0));
    return {
      id: str(a.id, 100), name: str(a.name, 100), conn, org: conns.get(conn) || str(a.org?.name || a.conn_name, 100),
      currency: str(a.currency, 10) || 'USD', balance: num(a.balance), available: a['available-balance'] == null ? null : num(a['available-balance']),
      balanceDate: ms(a['balance-date']), tx,
    };
  }).filter((a) => a.id && a.balance !== null);
  const errors = [
    ...(Array.isArray(data?.errlist) ? data.errlist : []).map((e) => ({ code: str(e.code, 40) || 'gen', msg: str(e.msg, 300), conn: str(e.conn_id, 100), acct: str(e.account_id, 100) })),
    ...(Array.isArray(data?.errors) ? data.errors : []).map((m) => ({ code: 'gen', msg: str(m, 300), conn: '', acct: '' })),
  ].slice(0, 30);
  return { v: 1, fetchedAt: now, accounts, errors };
}
export async function fetchAccounts(access, { now = Date.now(), fetchFn = fetch } = {}) {
  const u = new URL(access);
  const auth = btoa(`${decodeURIComponent(u.username)}:${decodeURIComponent(u.password)}`);
  u.username = ''; u.password = '';
  const url = `${u.href.replace(/\/$/, '')}/accounts?version=2&pending=1&start-date=${Math.floor((now - TX_DAYS * DAY) / 1000)}`;
  let res;
  try { res = await fetchFn(url, { headers: { Authorization: 'Basic ' + auth } }); } catch { return { status: 'failed' }; }
  if (res.status === 402) return { status: 'renew' };      // the SimpleFIN subscription lapsed
  if (res.status === 403) return { status: 'disabled' };   // access turned off or removed on SimpleFIN
  if (!res.ok) return { status: 'failed' };
  let data;
  try { data = await res.json(); } catch { return { status: 'failed' }; }
  const snap = shapeSnapshot(data, now);
  // Only a sign-in problem needs her (con.auth, gen.auth). "Couldn't get this account, try again
  // later" (act.failed, act.missingdata) clears up by itself, so it's no warning (Jen, Dec 4).
  return { status: snap.errors.some(isSignIn) ? 'warning' : 'ok', snap };
}

// Also SimpleFIN's words when the code doesn't say (Sam's Club: "Your attention is needed at this
// institution's website"); public/js/core/bank.js isSignInError reads them the same way.
const NEEDS_HER = /sign ?in|log ?in|password|credential|answers? (?:provided )?(?:was|were) incorrect|security question|attention is needed|verify|re-?authori|reconnect/i;
export const isSignIn = (e) => /auth/.test(e?.code || '') || NEEDS_HER.test(e?.msg || '');
// SimpleFIN's error codes in one answer, for /ops: "act.failed ×2, con.auth". Codes only.
export const codesOf = (errors) => {
  const n = new Map();
  for (const e of errors || []) n.set(e.code, (n.get(e.code) || 0) + 1);
  return [...n].map(([c, k]) => (k > 1 ? `${c} ×${k}` : c)).join(', ').slice(0, 300);
};

// ---------- locking a snapshot for one of her phones ----------
// A fresh key pair each time (ECIES style): ECDH with the phone's public key, HKDF, AES-GCM.
// The phone reverses it with its own private key (public/js/core/crypto.js, openBankSnapshot).
export async function sealFor(publicKeyB64, householdId, obj) {
  const pub = await crypto.subtle.importKey('raw', unb64u(publicKeyB64), ECDH, false, []);
  const eph = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, eph.privateKey, 256);
  const base = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('lifehack-bank-snapshot:' + householdId) }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode('bank:' + householdId) }, key, enc.encode(JSON.stringify(obj)));
  return JSON.stringify({ epk: b64u(await crypto.subtle.exportKey('raw', eph.publicKey)), iv: b64u(iv), ct: b64u(ct) });
}
// ---- copied: end ----

// ---- copied: times ----
// ---------- when to check ----------
function localHM(now, tz) {
  const t = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(now));
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}
export const validZone = (tz) => { try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return typeof tz === 'string' && tz.length <= 64; } catch { return false; } };
// The next of 6 am, 11 am, 4 pm or 9 pm her time (at her connection's own minute) after now.
export function nextCheck(now, tz, minute = 0) {
  const cur = localHM(now, tz);
  const waits = CHECK_HOURS.map((h) => { let w = h * 60 + minute - cur; if (w <= 0) w += 24 * 60; return w; });
  return Math.floor(now / MIN) * MIN + Math.min(...waits) * MIN;
}
// ---- copied: end ----
