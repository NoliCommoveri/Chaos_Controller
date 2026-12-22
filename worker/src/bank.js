// The family's bank connection, through SimpleFIN. An adult's phone sends the setup token; the Worker trades it
// for the access address, which it keeps locked with the BANK_KEY secret and never sends to a phone. It checks at
// about 6 am, 11 am, 4 pm and 9 pm family time, plus Check Now taps (one every 15 minutes), and never more than 20
// a day (SimpleFIN allows 24). Each answer is read only long enough to lock it for the drop box, which only adults'
// phones can open. Adapted from Lifehack; the copied parts are lib/simplefin.js. Plan: docs/plan/03-money.md
import { fail, json, phoneOf, readBody } from './lib/api.js';
import { MIN } from './lib/util.js';
import { bankKeySet, claim, claimUrlOf, codesOf, fetchAccounts, lockAccess, nextCheck, openAccess, sealFor, validZone } from './lib/simplefin.js';

export const NOW_GAP = 15 * MIN;
export const DAY_CAP = 20;
const utcDay = (now) => new Date(now).toISOString().slice(0, 10);
const connection = (env) => env.DB.prepare('SELECT * FROM bank_connection').first();
const familyOf = (env) => env.DB.prepare('SELECT id, drop_public FROM family').first();
const asks = (env) => env.bankFetch || ((...a) => fetch(...a)); // tests answer for SimpleFIN

// ---------- one check ----------
// Why a check brought nothing, kept with SimpleFIN's own codes (last_codes): SimpleFIN's error number, no answer at
// all, one that couldn't be read, one with no accounts in it, or an access address this BANK_KEY doesn't open.
// From Lifehack: accounts once vanished and nobody could see what SimpleFIN had sent.
const whyFailed = (access, http) => (!access ? 'app.key' : http === null ? 'app.noanswer' : http >= 200 && http < 300 ? 'app.unreadable' : `http.${http}`);
const cameEmpty = (row) => (row.last_codes ?? '').split(', ').includes('app.empty');
// Returns the connection's new status. Never throws for SimpleFIN's or the key's problems.
export async function check(env, row, now = Date.now()) {
  const fresh = row.check_day === utcDay(now), checks = fresh ? row.checks_today : 0, fails = fresh ? row.fails_today : 0;
  const next = nextCheck(now, row.time_zone, row.minute);
  if (checks >= DAY_CAP) {
    await env.DB.prepare('UPDATE bank_connection SET next_check_at = ?1 WHERE created_at = ?2').bind(next, row.created_at).run();
    return 'cap';
  }
  const family = await familyOf(env), access = await openAccess(env, family.id, row.access_ct);
  let status = 'nokey', snap = null, http = null;
  const fetchFn = async (...a) => { const r = await asks(env)(...a); http = r.status; return r; };
  if (access) ({ status, snap = null } = await fetchAccounts(access, { now, fetchFn }));
  const got = snap?.accounts.length;
  // No accounts at all, after an answer that had some, is a failed check: the last balances stay as they were
  if (got === 0 && row.last_accounts > 0) status = 'failed';
  const codes = snap ? [got === 0 && 'app.empty', codesOf(snap.errors)].filter(Boolean).join(', ') : whyFailed(access, http);
  const ok = status === 'ok' || status === 'warning', q = (sql, ...a) => env.DB.prepare(sql).bind(...a), stmts = [];
  // Each step holds only while the connection is the one asked, and the drop box the one it was locked for
  if (ok) {
    stmts.push(q(`INSERT INTO bank_snapshot (one, fetched_at, data) SELECT 1, ?1, ?2 WHERE EXISTS (SELECT 1 FROM family WHERE drop_public = ?3) AND EXISTS (SELECT 1 FROM bank_connection WHERE created_at = ?4)
      ON CONFLICT (one) DO UPDATE SET fetched_at = excluded.fetched_at, data = excluded.data WHERE excluded.fetched_at > bank_snapshot.fetched_at`,
    now, await sealFor(family.drop_public, family.id, snap), family.drop_public, row.created_at));
  }
  stmts.push(q(`UPDATE bank_connection SET status = ?1, last_check_at = ?2, last_ok_at = ?3, next_check_at = ?4, check_day = ?5, checks_today = ?6, fails_today = ?7, last_accounts = ?8, last_codes = ?9 WHERE created_at = ?10`,
    status, now, ok ? now : row.last_ok_at ?? null, next, utcDay(now), checks + (access ? 1 : 0), fails + (ok ? 0 : 1),
    ok ? got : row.last_accounts ?? null, codes, row.created_at));
  await env.DB.batch(stmts);
  return status;
}

// The 5-minute run. 'disabled' waits for someone to connect again: SimpleFIN said the access is gone.
export async function runBankCheck(env, now = Date.now()) {
  const row = await env.DB.prepare("SELECT * FROM bank_connection WHERE next_check_at <= ?1 AND status != 'disabled'").bind(now).first();
  return row ? check(env, row, now) : null;
}

// When an adult's phone is removed the drop box changes, so the last answer can't be opened: ask again soon
export const bankAgain = (env) => [env.DB.prepare('DELETE FROM bank_snapshot'), env.DB.prepare('UPDATE bank_connection SET next_check_at = 0')];

// ---------- what an adult's phone is told ----------
// Times, a status, how many accounts came, why a check failed, and the locked answer when it's newer than the one the phone has
async function state(env, have = 0) {
  const row = await connection(env);
  if (!row) return { connected: false, ready: bankKeySet(env) };
  const snap = await env.DB.prepare('SELECT fetched_at, data FROM bank_snapshot WHERE fetched_at != ?1').bind(have).first();
  return { connected: true, ready: bankKeySet(env), since: row.created_at, status: row.status, lastOkAt: row.last_ok_at, lastCheckAt: row.last_check_at,
    accounts: cameEmpty(row) ? 0 : row.last_accounts, codes: row.last_codes || '',
    canCheckAt: (row.last_check_at ?? 0) + NOW_GAP, snapshot: snap && { fetchedAt: snap.fetched_at, ...JSON.parse(snap.data) } };
}
export async function getBank(request, env) {
  await phoneOf(request, env, { adult: true });
  return json(await state(env, Number(new URL(request.url).searchParams.get('have')) || 0));
}
export async function connect(request, env) {
  await phoneOf(request, env, { adult: true });
  const b = await readBody(request), now = Date.now();
  if (!bankKeySet(env)) fail(503, 'bank_off');
  const claimUrl = typeof b.token === 'string' && b.token.length < 2000 ? claimUrlOf(b.token) : null;
  if (!claimUrl) fail(400, 'bad_token');
  const got = await claim(claimUrl, asks(env));
  if (got.error) fail(got.error === 'token_used' ? 400 : 502, got.error);
  const { id } = await familyOf(env);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM bank_snapshot'), env.DB.prepare('DELETE FROM bank_connection'),
    env.DB.prepare("INSERT INTO bank_connection (one, access_ct, time_zone, minute, created_at, next_check_at) VALUES (1, ?1, ?2, ?3, ?4, ?4)")
      .bind(await lockAccess(env, id, got.access), validZone(b.tz) ? b.tz : 'America/New_York', crypto.getRandomValues(new Uint8Array(1))[0] % 50, now),
  ]);
  await check(env, await connection(env), now);
  return json(await state(env));
}
export async function checkNow(request, env) {
  await phoneOf(request, env, { adult: true });
  const b = await readBody(request), row = await connection(env), now = Date.now();
  if (!row) fail(404, 'not_connected');
  if (row.last_check_at && now - row.last_check_at < NOW_GAP) fail(429, 'too_soon');
  if (await check(env, row, now) === 'cap') fail(429, 'too_many_today');
  return json(await state(env, Number(b.have) || 0));
}
// The access address and the last answer go; the accounts and transactions already in the app stay
export async function disconnect(request, env) {
  await phoneOf(request, env, { adult: true });
  await env.DB.batch([env.DB.prepare('DELETE FROM bank_snapshot'), env.DB.prepare('DELETE FROM bank_connection')]);
  return json(await state(env));
}

// ---------- /ops: counts and times only ----------
export async function bankHealth(env, now = Date.now()) {
  const row = await connection(env), today = row?.check_day === utcDay(now);
  return { keySet: bankKeySet(env), connected: Boolean(row), ...(row && { status: row.status, lastOkAt: row.last_ok_at, lastCheckAt: row.last_check_at, nextCheckAt: row.next_check_at,
    checksToday: today ? row.checks_today : 0, failsToday: today ? row.fails_today : 0, accounts: cameEmpty(row) ? 0 : row.last_accounts, kept: row.last_accounts, codes: row.last_codes }) };
}
