// /ops: closed until OPS_TOKEN is set (and says where to set it), signed in with the token, applies
// pending updates when opened, shows health and free-plan use with counts only, and Apply pending
// shows a failure's error. Plan: CLAUDE.md rule 1, docs/sessions/S06a-hosting.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import worker from '../worker/src/index.js';

const go = (env, path, { method = 'GET', form, cookie } = {}) => {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  const body = form ? new URLSearchParams(form) : undefined;
  return worker.fetch(new Request('https://chaos.example' + path, { method, headers, body, redirect: 'manual' }), env);
};
async function signIn(env) {
  const res = await go(env, '/ops/login', { method: 'POST', form: { token: env.OPS_TOKEN } });
  assert.equal(res.status, 303);
  return res.headers.get('set-cookie').split(';')[0];
}

test('/ops stays closed until OPS_TOKEN is set, and says where to set it', async () => {
  const res = await go({ DB: fakeD1() }, '/ops');
  assert.equal(res.status, 503);
  assert.match(await res.text(), /Workers &amp; Pages → chaos-controller → Settings → Variables and Secrets/);
});

test('/ops needs the token; a wrong one or a forged cookie is refused', async () => {
  const env = { DB: fakeD1(), OPS_TOKEN: 'opstoken' };
  assert.match(await (await go(env, '/ops')).text(), /Ops token/);
  assert.match(await (await go(env, '/ops/login', { method: 'POST', form: { token: 'nope' } })).text(), /did not match/);
  assert.match(await (await go(env, '/ops', { cookie: 'ops_session=9999999999.abc' })).text(), /Ops token/);
  assert.match(await signIn(env), /^ops_session=\d+\.[0-9a-f]{64}$/);
});

test('opening /ops applies new migrations by itself, then shows health and the free plan', async () => {
  const env = { DB: fakeD1(), OPS_TOKEN: 'opstoken' };
  const cookie = await signIn(env);
  const res = await go(env, '/ops', { cookie });
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  const html = await res.text();
  assert.match(html, /Database is up to date/);
  assert.match(html, /0001<\/code><\/td><td>usage<\/td>\s*<td class="ok">applied/);
  assert.match(html, /Apply pending \(0\)/);
  assert.match(html, /Secret <code>OPS_TOKEN<\/code> set<\/td><td><span class="ok">yes/);
  assert.match(html, /API requests today \(UTC\) \/ free per day<\/td><td class="">0 \/ 100,000/);
  assert.doesNotMatch(html, /<script/);
});

test('with no database /ops says where to start', async () => {
  const env = { OPS_TOKEN: 'opstoken' };
  const html = await (await go(env, '/ops', { cookie: await signIn(env) })).text();
  assert.match(html, /No database yet/);
});

test('Apply pending shows the error of a failed update and lands nothing', async () => {
  const db = fakeD1();
  const realBatch = db.batch;
  let fail = true;
  db.batch = async (list) => { if (fail) throw new Error('no such table: nowhere'); return realBatch(list); };
  const env = { DB: db, OPS_TOKEN: 'opstoken' };
  const cookie = await signIn(env);
  let html = await (await go(env, '/ops', { cookie })).text();
  assert.match(html, /The API is paused/);
  html = await (await go(env, '/ops/migrate', { method: 'POST', cookie })).text();
  assert.match(html, /Failed on <code>0001<\/code>/);
  assert.match(html, /no such table: nowhere/);
  fail = false;
  html = await (await go(env, '/ops/migrate', { method: 'POST', cookie })).text();
  assert.match(html, /Applied <code>0001<\/code> usage/);
});

test('signing out clears the cookie', async () => {
  const env = { DB: fakeD1(), OPS_TOKEN: 'opstoken' };
  const res = await go(env, '/ops/logout', { method: 'POST', cookie: await signIn(env) });
  assert.match(res.headers.get('set-cookie'), /Max-Age=0/);
});
