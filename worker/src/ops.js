// /ops: Jen's page for running the app. Database updates (each as applied, pending, drifted or
// orphaned, with Apply pending to retry one and show its error) and health: the database, the
// secrets, and free-tier use against Cloudflare's limits. Counts and times only, never anyone's
// records, names or keys. Signed in with the OPS_TOKEN secret, held in a signed HttpOnly cookie;
// until the secret is set the page refuses everything and says how to set it. No script runs here.
// Adapted from Lifehack (worker/src/ops.js); its cookie helpers must stay the same as Lifehack's
// (tests/copies.test.mjs). Plan: CLAUDE.md rule 1, docs/sessions/S06a-hosting.md
import { applyPending, migrationStatus } from './migrate.js';
import { schemaReady } from './gate.js';
import { HOUR, timingSafeEqual } from './lib/util.js';

const COOKIE = 'ops_session';
const SESSION_SECONDS = 12 * HOUR / 1000;
const SECRETS = ['OPS_TOKEN'];
const TABLES = ['api_usage'];
// Cloudflare's free plan (Dec 2026): Worker requests per day (requests for the app's own files
// are free and don't count), and D1 storage. Both reset or apply per account.
export const FREE = { requestsPerDay: 100000, databaseBytes: 5 * 1024 * 1024 * 1024 };
const enc = new TextEncoder();

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const yesNo = (v) => (v ? '<span class="ok">yes</span>' : '<span class="bad">no</span>');

async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message))), (b) => b.toString(16).padStart(2, '0')).join('');
}
function readCookie(request, name) {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}
async function mintCookie(secret) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${expires}.${await hmacHex(secret, `ops:${expires}`)}`;
}
async function cookieValid(secret, value) {
  if (!value) return false;
  const [expiresRaw, sig] = value.split('.');
  const expires = Number(expiresRaw);
  if (!Number.isFinite(expires) || expires * 1000 < Date.now()) return false;
  return timingSafeEqual(sig ?? '', await hmacHex(secret, `ops:${expires}`));
}

// ---------- health: what's set up, and counts only ----------
export async function healthCheck(env) {
  const out = {
    d1: { bound: Boolean(env.DB), reachable: false, error: null },
    secrets: Object.fromEntries(SECRETS.map((s) => [s, Boolean(env[s])])),
    schemaVersion: null, counts: {}, requestsToday: null, databaseBytes: null,
  };
  if (!env.DB) return out;
  try {
    const probe = await env.DB.prepare('SELECT 1').run();
    out.d1.reachable = true;
    if (Number.isFinite(probe?.meta?.size_after)) out.databaseBytes = probe.meta.size_after;
    const applied = (await migrationStatus(env.DB)).filter((m) => m.state === 'applied');
    out.schemaVersion = applied.length ? applied[applied.length - 1].id : null;
    const { results } = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all();
    const present = new Set(results.map((r) => r.name));
    for (const t of TABLES) out.counts[t] = present.has(t) ? (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t}`).first())?.n ?? 0 : null;
    if (present.has('api_usage')) {
      const day = new Date().toISOString().slice(0, 10);
      out.requestsToday = (await env.DB.prepare('SELECT requests FROM api_usage WHERE day = ?1').bind(day).first())?.requests ?? 0;
    }
  } catch (err) {
    out.d1.error = String(err?.message ?? err);
  }
  return out;
}

// ---------- pages ----------
function page(title, body, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(title)} — Carson Chaos Controller ops</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 16px/1.5 ui-sans-serif, system-ui, sans-serif; margin: 0 auto; padding: 1.25rem 1rem; max-width: 46rem; overflow-wrap: anywhere; }
  h1 { font-size: 1.3rem; margin: 0 0 .25rem; }
  h2 { font-size: 1.05rem; margin: 2rem 0 .5rem; border-bottom: 1px solid #8884; padding-bottom: .25rem; }
  table { border-collapse: collapse; width: 100%; font-size: .95rem; }
  td, th { text-align: left; padding: .35rem .5rem .35rem 0; vertical-align: top; }
  code, pre { font-family: ui-monospace, monospace; font-size: .85em; }
  pre { overflow-x: auto; background: #8881; padding: .6rem; border-radius: 4px; }
  button { font: inherit; min-height: 48px; padding: .5rem 1rem; border-radius: 8px; border: 1px solid #8886; background: #8881; color: inherit; cursor: pointer; }
  button:disabled { opacity: .5; cursor: default; }
  input { font: inherit; padding: .6rem; width: 100%; box-sizing: border-box; border-radius: 8px; border: 1px solid #8886; background: transparent; color: inherit; }
  form { margin: .5rem 0; }
  .muted { opacity: .65; } .bad { color: #d93025; font-weight: 600; } .ok { color: #1e8e3e; } .pending { font-weight: 600; }
  .note { background: #8881; padding: .6rem .8rem; border-radius: 6px; margin: .75rem 0; }
</style></head><body>${body}</body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
    },
  });
}

function loginPage(message) {
  return page('Sign in', `<h1>Carson Chaos Controller ops</h1>
${message ? `<p class="bad">${esc(message)}</p>` : ''}
<form method="post" action="/ops/login">
  <p><label>Ops token<br><input type="password" name="token" autocomplete="current-password" autofocus></label></p>
  <button type="submit">Sign in</button>
</form>`);
}

export const size = (n) => (n < 1024 ? `${n} bytes` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`);
const pct = (n, of) => `${n < of / 1000 && n > 0 ? '<0.1' : (100 * n / of).toFixed(1)}%`;

async function dashboard(env, flash) {
  // Opening /ops counts as the first request after a deploy: pending updates apply now.
  if (env.DB) await schemaReady(env.DB);
  const h = await healthCheck(env);
  const migrations = h.d1.reachable ? await migrationStatus(env.DB) : [];
  const pending = migrations.filter((m) => m.state === 'pending').length;
  const drifted = migrations.some((m) => m.state === 'drifted');
  const behind = drifted || pending > 0;

  const apiState = !h.d1.bound
    ? '<p class="bad">No database yet, so the API is off. See "Set up hosting" in docs/setup.md.</p>'
    : !h.d1.reachable ? '<p class="bad">The database is not reachable, so the API is answering 503.</p>'
      : drifted ? '<p class="bad">The API is paused: a database update has drifted (see below).</p>'
        : behind ? '<p class="bad">The API is paused. Database updates apply by themselves on the first request after a deploy, so one still pending here failed. Tap Apply pending to run it again and see the error, then tell Claude.</p>'
          : '<p class="ok">Database is up to date. The API is working.</p>';
  const migrationRows = migrations.map((m) => `<tr><td><code>${esc(m.id)}</code></td><td>${esc(m.name)}</td>
    <td class="${m.state === 'applied' ? 'ok' : m.state === 'pending' ? 'pending' : 'bad'}">${esc(m.state)}</td>
    <td class="muted">${esc(m.applied_at ?? '—')}</td></tr>`).join('');
  const reqTone = h.requestsToday > FREE.requestsPerDay * 0.8 ? 'bad' : '';
  const freeRows = h.d1.reachable ? `<tr><td>API requests today (UTC) / free per day</td><td class="${reqTone}">${esc((h.requestsToday ?? 0).toLocaleString('en-US'))} / ${FREE.requestsPerDay.toLocaleString('en-US')} (${pct(h.requestsToday ?? 0, FREE.requestsPerDay)})</td></tr>
  <tr><td>Database size / free</td><td>${h.databaseBytes == null ? '<span class="muted">not reported</span>' : `${esc(size(h.databaseBytes))} / 5 GB (${pct(h.databaseBytes, FREE.databaseBytes)})`}</td></tr>` : '';
  const countRows = Object.entries(h.counts).map(([t, n]) => `<tr><td><code>${esc(t)}</code></td><td>${n === null ? '<span class="muted">no table</span>' : esc(n)}</td></tr>`).join('');
  return page('Ops', `<h1>Carson Chaos Controller ops</h1>
<form method="post" action="/ops/logout"><button type="submit">Sign out</button></form>
${flash ?? ''}
${apiState}
<h2>Database updates</h2>
${h.d1.reachable
    ? `<table><tr><th>id</th><th>name</th><th>state</th><th>applied</th></tr>${migrationRows}</table>
<form method="post" action="/ops/migrate"><button type="submit"${pending ? '' : ' disabled'}>Apply pending (${pending})</button></form>
${drifted ? '<p class="bad">A database update has drifted: its file no longer matches what was applied. The API stays paused until the file is put back. Tell Claude.</p>' : ''}
${migrations.some((m) => m.state === 'orphaned') ? '<p class="bad">A database update is orphaned: it was applied, but this version doesn\'t include it (the Worker was rolled back). The API still works. Deploy a version that includes it again.</p>' : ''}`
    : `<pre>${esc(h.d1.error ?? 'No database connected.')}</pre>`}
<h2>Health</h2>
<table>
  <tr><td>Database connected / reachable</td><td>${yesNo(h.d1.bound)} / ${yesNo(h.d1.reachable)}</td></tr>
  ${SECRETS.map((k) => `<tr><td>Secret <code>${k}</code> set</td><td>${yesNo(h.secrets[k])}</td></tr>`).join('')}
  <tr><td>Database version</td><td>${esc(h.schemaVersion ?? 'none')}</td></tr>
</table>
${freeRows ? `<h2>Free plan</h2><table>${freeRows}</table>
<p class="muted">Requests for the app's own pages and pictures are free and don't count. Over the daily limit, the API stops until midnight UTC.</p>` : ''}
${countRows ? `<h2>Rows</h2><table>${countRows}</table><p class="muted">Counts only. Records are locked on the phones; this page can't read them.</p>` : ''}`);
}

// ---------- routing ----------
export async function handleOps(request, env) {
  try {
    return await route(request, env);
  } catch (err) {
    return page('Something went wrong', `<h1>Something went wrong</h1><div class="note">The action did not complete. This is what the database reported:</div>
<pre>${esc(String(err?.message ?? err))}</pre><p><a href="/ops">Back to ops</a></p>`, 500);
  }
}

async function route(request, env) {
  const url = new URL(request.url);
  if (!env.OPS_TOKEN) {
    return page('Not set up', `<h1>Carson Chaos Controller ops</h1><div class="note"><strong>OPS_TOKEN is not set.</strong>
      In the Cloudflare dashboard open <strong>Workers &amp; Pages → chaos-controller → Settings → Variables and Secrets</strong>,
      tap <strong>Add</strong>, and add <code>OPS_TOKEN</code> as a <em>Secret</em>. This page stays closed until it is set.</div>`, 503);
  }
  if (url.pathname === '/ops/login' && request.method === 'POST') {
    const form = await request.formData();
    if (!timingSafeEqual(String(form.get('token') ?? ''), env.OPS_TOKEN)) return loginPage('That token did not match.');
    return new Response(null, { status: 303, headers: {
      location: '/ops',
      'set-cookie': `${COOKIE}=${await mintCookie(env.OPS_TOKEN)}; Path=/ops; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`,
    } });
  }

  if (!(await cookieValid(env.OPS_TOKEN, readCookie(request, COOKIE)))) return loginPage(null);

  if (url.pathname === '/ops/logout' && request.method === 'POST') {
    return new Response(null, { status: 303, headers: { location: '/ops', 'set-cookie': `${COOKIE}=; Path=/ops; HttpOnly; Secure; SameSite=Strict; Max-Age=0` } });
  }
  if (url.pathname === '/ops' && request.method === 'GET') return dashboard(env, null);
  if (url.pathname === '/ops/migrate' && request.method === 'POST') {
    if (!env.DB) return dashboard(env, '<p class="bad">No database yet.</p>');
    const { log, halted } = await applyPending(env.DB);
    if (!log.length) return dashboard(env, '<p>Nothing pending.</p>');
    const flash = log.map((e) => e.ok
      ? `<p class="ok">Applied <code>${esc(e.id)}</code> ${esc(e.name)}: ${esc(e.statements)} statements.</p>`
      : `<p class="bad">Failed on <code>${esc(e.id)}</code> ${esc(e.name)}. Nothing from this migration was applied. Tell Claude what it says below.</p>
         <pre>${esc(e.error)}</pre>
         <details><summary>${esc(e.statements)} statements in this migration</summary><pre>${esc(e.statementList.map((s, i) => `${String(i + 1).padStart(3)}  ${s};`).join('\n\n'))}</pre></details>`).join('');
    return dashboard(env, flash + (halted ? '<p class="bad">Stopped. Later migrations were not tried.</p>' : ''));
  }
  return page('Not found', '<h1>Not found</h1><p><a href="/ops">Back to ops</a></p>', 404);
}
