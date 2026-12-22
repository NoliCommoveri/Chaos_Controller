// /ops: Jen's control page, in a browser. Migration states with Apply pending, and health: counts,
// times and database size against the amount the plan includes, never records, names or keys.
// Signed in with the OPS_TOKEN secret, held as a signed HttpOnly cookie; closed until it is set.
// Adapted from Lifehack (worker/src/ops.js). Plan: docs/plan/01-architecture.md
import { applyPending, migrationStatus } from './migrate.js';
import { schemaReady } from './gate.js';
import { HOUR, hmacHex, timingSafeEqual } from './lib/util.js';
import { overLimit } from './lib/api.js';
import { isSetUp, newSetupCode } from './family.js';
import { DAY_CAP, bankHealth } from './bank.js';
import { newBankKey } from './lib/simplefin.js';

const COOKIE = 'ops_session';
const SESSION_SECONDS = 12 * HOUR / 1000;
export const MAX_TRIES = 10;
const TABLES = ['members', 'phones', 'records', 'history', 'rate_limits'];
export const INCLUDED_DB_BYTES = 5e9; // storage the $5 Workers Paid plan includes; more costs extra (decision 136)
export const INCLUDED = { requests: 10e6, rows_read: 25e9, rows_written: 50e6 }; // a month

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yesNo = (v) => (v ? '<span class="ok">yes</span>' : '<span class="bad">no</span>');
const megabytes = (n) => `${(n / 1e6).toFixed(2)} MB`;

function readCookie(request) {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === COOKIE) return rest.join('=');
  }
  return null;
}
async function mintCookie(secret) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${expires}.${await hmacHex(secret, `ops:${expires}`)}`;
}
async function cookieValid(secret, value) {
  const [expires, sig] = (value ?? '').split('.');
  if (!/^\d+$/.test(expires) || Number(expires) * 1000 < Date.now()) return false;
  return timingSafeEqual(sig ?? '', await hmacHex(secret, `ops:${expires}`));
}

// Counts sign-in tries per address. When the database can't answer, sign-in still works:
// /ops is where a broken database gets fixed.
async function tooManyTries(request, env) {
  try {
    if (!env.DB || !(await schemaReady(env.DB))) return false;
    return await overLimit(request, env, 'ops', MAX_TRIES);
  } catch (err) {
    console.error(`ops sign-in limit: ${err?.message ?? err}`);
    return false;
  }
}

function page(title, body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Carson Chaos Controller</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 16px/1.5 system-ui, sans-serif; margin: 0 auto; padding: 1.25rem 1rem; max-width: 46rem; overflow-wrap: anywhere; }
  h1 { font-size: 1.3rem; margin: 0 0 .5rem; }
  h2 { font-size: 1.05rem; margin: 2rem 0 .5rem; border-bottom: 1px solid #8884; padding-bottom: .25rem; }
  table { border-collapse: collapse; width: 100%; font-size: .95rem; }
  td, th { text-align: left; padding: .35rem .5rem .35rem 0; vertical-align: top; }
  code, pre { font-family: ui-monospace, monospace; font-size: .85em; }
  pre { white-space: pre-wrap; background: #8881; padding: .6rem; border-radius: 6px; }
  button, input { font: inherit; min-height: 48px; padding: .5rem 1rem; border-radius: 8px; border: 1px solid #8886; background: #8881; color: inherit; }
  button:disabled { opacity: .5; }
  input { width: 100%; box-sizing: border-box; }
  .bad { color: light-dark(#b3261e, #ff8a80); font-weight: 600; } .ok { color: light-dark(#146c2e, #6dd58c); }
</style></head><body>${body}</body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin',
    },
  });
}

const loginPage = (message, status) => page('Sign in', `<h1>Operations</h1>
${message ? `<p class="bad">${esc(message)}</p>` : ''}
<form method="post" action="/ops/login">
  <p><label>Ops token<br><input type="password" name="token" autocomplete="current-password" required></label></p>
  <button type="submit">Sign in</button>
</form>`, status);

export async function healthCheck(env) {
  const out = { bound: Boolean(env.DB), reachable: false, error: null, migrations: [], counts: {}, bytes: null, usage: null, setUp: null, bank: null };
  if (!env.DB) return out;
  try {
    const listed = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
    out.reachable = true;
    out.bytes = listed.meta?.size_after ?? null;
    out.migrations = await migrationStatus(env.DB);
    const present = new Set(listed.results.map((r) => r.name));
    for (const t of TABLES) out.counts[t] = present.has(t) ? (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first()).n : null;
    if (present.has('usage')) out.usage = await env.DB.prepare('SELECT requests, rows_read, rows_written FROM usage WHERE month = ?1').bind(new Date().toISOString().slice(0, 7)).first() ?? { requests: 0, rows_read: 0, rows_written: 0 };
    if (present.has('family')) out.setUp = await isSetUp(env);
    if (present.has('bank_connection')) out.bank = await bankHealth(env);
  } catch (err) {
    out.error = String(err?.message ?? err);
  }
  return out;
}

// Until BANK_KEY is set: a value to copy, made fresh each time and kept nowhere. Then counts and times only.
const when = (ms) => (ms ? `${new Date(ms).toISOString().slice(0, 16).replace('T', ' ')} UTC` : 'never');
const bankSection = (b) => `<h2>Bank connection</h2>
${b.keySet ? '' : `<p class="bad">The BANK_KEY secret is not set.</p>
<p>Cloudflare dashboard: <strong>Workers &amp; Pages</strong> → <strong>chaos</strong> → <strong>Settings</strong> → <strong>Variables and Secrets</strong> → <strong>Add</strong>. Type: <strong>Secret</strong>. Variable name: <code>BANK_KEY</code>. Value:</p>
<pre>${esc(newBankKey())}</pre>`}
<table>
  <tr><td>BANK_KEY set</td><td>${yesNo(b.keySet)}</td></tr>
  <tr><td>Connected</td><td>${yesNo(b.connected)}</td></tr>
  ${b.connected ? `<tr><td>Status</td><td>${esc(b.status)}</td></tr>
  <tr><td>Last check</td><td>${when(b.lastCheckAt)}</td></tr>
  <tr><td>Last successful check</td><td>${when(b.lastOkAt)}</td></tr>
  <tr><td>Next check</td><td>${when(b.nextCheckAt)}</td></tr>
  <tr><td>Checks today (UTC)</td><td>${esc(b.checksToday)} of ${DAY_CAP}, ${esc(b.failsToday)} failed</td></tr>
  <tr><td>Accounts in the last answer</td><td>${esc(b.accounts ?? 'none yet')}${b.accounts === 0 && b.kept ? ` (the ${esc(b.kept)} before it kept)` : ''}</td></tr>
  <tr><td>Codes</td><td>${esc(b.codes || 'none')}</td></tr>${bankMeans(b)}` : ''}
</table>`;

// What each status and code means, shown under the table only when it's there
const BANK_MEANS = { renew: 'the SimpleFIN subscription has expired', disabled: 'SimpleFIN revoked access; connect again with a new setup token', nokey: 'BANK_KEY was changed; connect again with a new setup token',
  'app.noanswer': 'SimpleFIN did not respond', 'app.unreadable': 'SimpleFIN’s response could not be read', 'app.empty': 'SimpleFIN’s response held no accounts', 'app.key': 'BANK_KEY does not open the saved connection',
  auth: 'a bank requires sign-in at SimpleFIN', act: 'an account could not be read; the next check tries again', http: 'SimpleFIN returned this error number' };
const bankMeans = (b) => [b.status, ...(b.codes || '').split(', ').map((c) => c.replace(/ ×\d+$/, ''))]
  .map((c) => [c, BANK_MEANS[c] ?? (/auth/.test(c) ? BANK_MEANS.auth : BANK_MEANS[c?.split('.')[0]])]).filter(([, m]) => m)
  .map(([c, m]) => `<tr><td><code>${esc(c)}</code></td><td>${esc(m)}</td></tr>`).join('');

async function dashboard(env, flash = '') {
  if (env.DB) await schemaReady(env.DB); // opening /ops counts as the first request after a deploy
  const h = await healthCheck(env);
  const has = (state) => h.migrations.some((m) => m.state === state);
  const pending = h.migrations.filter((m) => m.state === 'pending').length;
  const state = !h.bound ? ['bad', 'No database is connected.']
    : h.error || !h.reachable ? ['bad', 'The database is not reachable.']
      : has('drifted') ? ['bad', 'A migration has drifted: its file no longer matches what was applied. The API is paused.']
        : pending ? ['bad', 'A migration failed. The API is paused.']
          : ['ok', 'Database is up to date.'];
  const rows = h.migrations.map((m) => `<tr><td><code>${esc(m.id)}</code></td><td>${esc(m.name)}</td><td class="${m.state === 'applied' ? 'ok' : 'bad'}">${esc(m.state)}</td><td>${esc(m.applied_at?.slice(0, 16).replace('T', ' ') ?? '')}</td></tr>`).join('');
  const counts = Object.entries(h.counts).map(([t, n]) => `<tr><td><code>${esc(t)}</code></td><td>${n === null ? 'no table' : esc(n)}</td></tr>`).join('');
  return page('Operations', `<h1>Operations</h1>
<p class="${state[0]}">${esc(state[1])}</p>
${flash}
${h.setUp === false ? `<h2>Family setup</h2>
<form method="post" action="/ops/setup-code"><p><button type="submit">New setup code</button></p></form>` : ''}
${h.error ? `<pre>${esc(h.error)}</pre>` : ''}
<h2>Migrations</h2>
<table><tr><th>ID</th><th>Name</th><th>State</th><th>Applied (UTC)</th></tr>${rows}</table>
<form method="post" action="/ops/migrate"><p><button type="submit"${pending ? '' : ' disabled'}>Apply pending (${pending})</button></p></form>
<h2>Health</h2>
<table>
  <tr><td>Database connected</td><td>${yesNo(h.bound)}</td></tr>
  <tr><td>Database reachable</td><td>${yesNo(h.reachable)}</td></tr>
  <tr><td>Database size</td><td>${h.bytes === null ? 'unknown' : `${megabytes(h.bytes)} of ${INCLUDED_DB_BYTES / 1e9} GB (${(100 * h.bytes / INCLUDED_DB_BYTES).toFixed(1)}%)`}</td></tr>
</table>
${h.usage ? `<h2>This month (UTC)</h2>
<table>${[['requests', 'API requests'], ['rows_read', 'Database rows read'], ['rows_written', 'Database rows written']].map(([k, name]) => `<tr><td>${name}</td><td>${Number(h.usage[k]).toLocaleString('en-US')} of ${INCLUDED[k].toLocaleString('en-US')} (${(100 * h.usage[k] / INCLUDED[k]).toFixed(1)}%)</td></tr>`).join('')}</table>` : ''}
${h.bank ? bankSection(h.bank) : ''}
<h2>Rows</h2>
<table>${counts}</table>
<form method="post" action="/ops/logout"><p><button type="submit">Sign out</button></p></form>`);
}

const redirect = (cookie) => new Response(null, { status: 303, headers: { location: '/ops', 'set-cookie': cookie, 'cache-control': 'no-store' } });
const cookieHeader = (value, age) => `${COOKIE}=${value}; Path=/ops; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;

export async function handleOps(request, env) {
  const url = new URL(request.url);
  const route = `${request.method} ${url.pathname}`;
  if (!env.OPS_TOKEN) {
    return page('Not set up', `<h1>Operations</h1><p class="bad">The OPS_TOKEN secret is not set.</p>
<p>Cloudflare dashboard: <strong>Workers &amp; Pages</strong> → <strong>chaos</strong> → <strong>Settings</strong> → <strong>Variables and Secrets</strong> → <strong>Add</strong>. Type: <strong>Secret</strong>. Variable name: <code>OPS_TOKEN</code>.</p>`, 503);
  }
  // A form on another site can't act here, whatever cookies the browser sends.
  const origin = request.headers.get('Origin');
  if (request.method === 'POST' && origin && origin !== url.origin) return page('Refused', '<h1>Operations</h1><p class="bad">Refused.</p>', 403);

  if (route === 'POST /ops/login') {
    if (await tooManyTries(request, env)) return loginPage('Too many attempts. Try again in 15 minutes.', 429);
    const token = String((await request.formData()).get('token') ?? '').trim();
    // Compared as hashes, so not even the length of the token shows in the timing.
    if (!timingSafeEqual(await hmacHex('ops', token), await hmacHex('ops', env.OPS_TOKEN.trim()))) return loginPage('That token did not match.', 401);
    return redirect(cookieHeader(await mintCookie(env.OPS_TOKEN), SESSION_SECONDS));
  }
  if (!(await cookieValid(env.OPS_TOKEN, readCookie(request)))) return loginPage();
  if (route === 'POST /ops/logout') return redirect(cookieHeader('', 0));
  if (route === 'POST /ops/migrate' && env.DB) {
    let flash;
    try {
      const { log } = await applyPending(env.DB);
      flash = log.map((l) => (l.ok ? `<p class="ok">Applied <code>${esc(l.id)}</code> ${esc(l.name)}.</p>`
        : `<p class="bad">Failed on <code>${esc(l.id)}</code> ${esc(l.name)}.</p><pre>${esc(l.error)}</pre>`)).join('') || '<p>Nothing pending.</p>';
    } catch (err) {
      flash = `<p class="bad">Failed.</p><pre>${esc(err?.message ?? err)}</pre>`;
    }
    return dashboard(env, flash);
  }
  if (route === 'POST /ops/setup-code' && env.DB && await schemaReady(env.DB)) {
    const code = await newSetupCode(env);
    return dashboard(env, code ? `<p>Setup code: <strong>${esc(code)}</strong>. Expires in 1 hour.</p>` : '<p>The family is already set up.</p>');
  }
  if (route === 'GET /ops') return dashboard(env);
  return page('Not found', '<h1>Operations</h1><p>Not found.</p>', 404);
}
