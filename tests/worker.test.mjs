// The Worker, its self-applying migrations and /ops. Plan: docs/plan/01-architecture.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import worker from '../worker/src/index.js';
import { applyPending, migrationStatus, schemaIsCurrent } from '../worker/src/migrate.js';
import { splitStatements } from '../worker/src/lib/sql.js';
import { MAX_TRIES } from '../worker/src/ops.js';

const go = (env, path, { method = 'GET', form, cookie, origin } = {}) => worker.fetch(new Request('https://chaos.example' + path, {
  method, body: form && new URLSearchParams(form), redirect: 'manual',
  headers: { ...(cookie && { Cookie: cookie }), ...(origin && { Origin: origin }) },
}), env);
const fresh = () => ({ DB: fakeD1(), OPS_TOKEN: 'opstoken' });
const signIn = async (env) => {
  const res = await go(env, '/ops/login', { method: 'POST', form: { token: env.OPS_TOKEN } });
  assert.equal(res.status, 303);
  return res.headers.get('set-cookie').split(';')[0];
};
const drift = async (env) => { await applyPending(env.DB); await env.DB.prepare("UPDATE _migrations SET checksum = 'x'").run(); };
const breakIt = (env) => env.DB.prepare('CREATE VIEW rate_limits AS SELECT 1 AS key').run()
  .then(() => env.DB.prepare("CREATE TABLE _migrations (id TEXT PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL, checksum TEXT NOT NULL CHECK (checksum = 'never'))").run());

test('the first request after a deploy applies pending migrations', async () => {
  const env = fresh();
  assert.deepEqual(await (await go(env, '/api/health')).json(), { ok: true, database: true, maintenance: false });
  assert.equal(await schemaIsCurrent(env.DB), true);
  assert.deepEqual((await applyPending(env.DB)).log, []);
  assert.equal((await go(env, '/api/nothing')).status, 404);
});

test('without a database the API says so and /ops still opens', async () => {
  const env = { OPS_TOKEN: 'opstoken' };
  assert.equal((await go(env, '/api/records')).status, 503);
  assert.match(await (await go(env, '/ops', { cookie: await signIn(env) })).text(), /No database is connected/);
});

test('a drifted migration pauses the API and is never applied over', async () => {
  const env = fresh();
  await drift(env);
  const res = await go(env, '/api/records');
  assert.equal(res.status, 503);
  assert.equal((await res.json()).error, 'maintenance');
  assert.match(await (await go(env, '/ops', { cookie: await signIn(env) })).text(), /has drifted/);
});

test('a failing migration lands nothing and stops the ones after it', async () => {
  const db = fakeD1();
  const { log, halted } = await applyPending(db, [
    { id: '0001', name: 'good', sql: 'CREATE TABLE a (x TEXT);' },
    { id: '0002', name: 'bad', sql: 'CREATE TABLE b (x TEXT); INSERT INTO nowhere VALUES (1);' },
    { id: '0003', name: 'later', sql: 'CREATE TABLE c (x TEXT);' }]);
  assert.equal(halted, true);
  assert.deepEqual(log.map((l) => [l.id, l.ok]), [['0001', true], ['0002', false]]);
  const names = (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results.map((r) => r.name);
  assert.ok(names.includes('a') && !names.includes('b') && !names.includes('c'));
});

test('an orphaned migration does not pause the API', async () => {
  const db = fakeD1(), one = { id: '0001', name: 'one', sql: 'CREATE TABLE a (x TEXT);' };
  await applyPending(db, [one, { id: '0002', name: 'two', sql: 'CREATE TABLE b (x TEXT);' }]);
  assert.equal((await migrationStatus(db, [one]))[1].state, 'orphaned');
  assert.equal(await schemaIsCurrent(db, [one]), true);
});

test('statements split on semicolons, but not inside strings or comments', () => {
  assert.deepEqual(splitStatements("CREATE TABLE a (x TEXT DEFAULT 'a;b'); -- c;d\nCREATE TABLE b (y TEXT);"),
    ["CREATE TABLE a (x TEXT DEFAULT 'a;b')", 'CREATE TABLE b (y TEXT)']);
});

test('/ops stays closed until OPS_TOKEN is set', async () => {
  const res = await go({ DB: fakeD1() }, '/ops');
  assert.equal(res.status, 503);
  assert.match(await res.text(), /Variables and Secrets/);
});

test('/ops refuses a wrong token, a forged or expired cookie, and forms from other sites', async () => {
  const env = fresh();
  assert.equal((await go(env, '/ops/login', { method: 'POST', form: { token: 'nope' } })).status, 401);
  for (const cookie of ['ops_session=9999999999.abc', 'ops_session=1.abc', 'ops_session=']) {
    assert.match(await (await go(env, '/ops', { cookie })).text(), /Ops token/);
    assert.match(await (await go(env, '/ops/migrate', { method: 'POST', cookie })).text(), /Ops token/);
  }
  assert.equal((await go(env, '/ops/migrate', { method: 'POST', cookie: await signIn(env), origin: 'https://evil.example' })).status, 403);
});

test('/ops stops guessing after too many tries, and keeps no address', async () => {
  const env = fresh();
  for (let i = 0; i < MAX_TRIES; i++) assert.equal((await go(env, '/ops/login', { method: 'POST', form: { token: 'nope' } })).status, 401);
  assert.equal((await go(env, '/ops/login', { method: 'POST', form: { token: 'opstoken' } })).status, 429);
  assert.match((await env.DB.prepare('SELECT key FROM rate_limits').first()).key, /^ops:[0-9a-f]{32}$/);
  await env.DB.prepare('UPDATE rate_limits SET window_start = 1').run();
  await signIn(env);
});

test('/ops shows migrations, counts and size against what the plan includes, and runs no script', async () => {
  const env = fresh();
  const cookie = await signIn(env);
  const real = env.DB.prepare;
  env.DB.prepare = (sql) => { const s = real(sql); return /sqlite_master/.test(sql) ? { ...s, all: async () => ({ ...(await s.all()), meta: { size_after: 5e7 } }) } : s; };
  const res = await go(env, '/ops', { cookie });
  const html = await res.text();
  assert.match(html, /Database is up to date/);
  assert.match(html, /50\.00 MB of 5 GB \(1\.0%\)/);
  assert.match(html, /Apply pending \(0\)/);
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
});

test('when a migration fails, sign-in still works and Apply pending shows the error', async (t) => {
  const env = fresh();
  t.mock.method(console, 'error', () => {});
  await breakIt(env);
  assert.equal((await go(env, '/api/records')).status, 503);
  const cookie = await signIn(env);
  assert.match(await (await go(env, '/ops', { cookie })).text(), /A migration failed/);
  assert.match(await (await go(env, '/ops/migrate', { method: 'POST', cookie })).text(), /Failed on <code>0001<\/code>[\s\S]*CHECK constraint/);
});
