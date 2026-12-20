// The Worker's front door: the address opens the prototype until the app's first screens, files
// come from public/, /api/health says whether the database is ready, and the API answers 503
// (not set up, or maintenance) rather than guessing. Plan: docs/sessions/S06a-hosting.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import worker from '../worker/src/index.js';

const go = (env, path) => worker.fetch(new Request('https://chaos.example' + path), env);

test('the address opens the prototype', async () => {
  const res = await go({}, '/');
  assert.equal(res.status, 302);
  assert.equal(res.headers.get('location'), 'https://chaos.example/prototype/');
});

test('everything outside /api/ and /ops is a file from public/', async () => {
  const env = { ASSETS: { fetch: async (r) => new Response('file ' + new URL(r.url).pathname) } };
  assert.equal(await (await go(env, '/prototype/')).text(), 'file /prototype/');
});

test('with no database the API says it is not set up', async () => {
  assert.deepEqual(await (await go({}, '/api/health')).json(), { ok: true, sync: false, maintenance: false });
  const res = await go({}, '/api/anything');
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { error: 'sync_not_set_up' });
});

test('a database whose update failed answers 503 maintenance', async () => {
  const db = fakeD1();
  db.batch = async () => { throw new Error('boom'); };
  const env = { DB: db };
  assert.deepEqual(await (await go(env, '/api/health')).json(), { ok: true, sync: false, maintenance: true });
  const res = await go(env, '/api/anything');
  assert.equal(res.status, 503);
  assert.equal(res.headers.get('retry-after'), '300');
});

test('API requests are counted per day for /ops', async () => {
  const env = { DB: fakeD1() };
  await go(env, '/api/health');
  await go(env, '/api/nothing-here');
  const day = new Date().toISOString().slice(0, 10);
  assert.equal((await env.DB.prepare('SELECT requests FROM api_usage WHERE day = ?1').bind(day).first()).requests, 2);
});
