// The bank connection, from SimpleFIN's answer to the accounts on each phone, against the real Worker: connecting,
// checking on time, what's locked, adding and hiding accounts, two adults' phones doing the same work, pending
// charges that post, who can see what, and a removed phone. Plan: docs/plan/03-money.md (SimpleFIN)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import { fakeSimplefin } from '../tools/fake-simplefin.mjs';
import worker from '../worker/src/index.js';
import { newSetupCode } from '../worker/src/family.js';
import { NOW_GAP, bankHealth, check, runBankCheck } from '../worker/src/bank.js';
import { claimUrlOf } from '../worker/src/lib/simplefin.js';
import { memoryDb } from '../public/js/core/idb.js';
import { createPhone } from '../public/js/core/phone.js';
import { createStore } from '../public/js/core/store.js';
import { createApi, createFamily } from '../public/js/core/family.js';
import { createPeople } from '../public/js/core/people.js';
import { createMoney } from '../public/js/core/money.js';
import { createBank, guessKind } from '../public/js/core/bank.js';
import { createBackup } from '../public/js/core/backup.js';

await import('../public/js/shared/ui.js'); await import('../public/js/shared/views-accounts.js');

const is = (code) => (e) => e.code === code;
function device(env) {
  const db = memoryDb(), d = { db };
  d.phone = createPhone({ db, rounds: 1000 });
  d.api = createApi({ base: 'https://x', token: () => d.phone.me?.token, fetch: (url, o) => worker.fetch(new Request(url, o), env) });
  d.family = createFamily({ db, phone: d.phone, api: d.api });
  d.store = createStore({ db, phone: d.phone, api: d.api, family: d.family });
  d.people = createPeople({ store: d.store, family: d.family });
  d.money = createMoney({ store: d.store, family: d.family });
  d.bank = createBank({ db, phone: d.phone, api: d.api, family: d.family, store: d.store, money: d.money });
  d.backup = createBackup({ db, phone: d.phone, family: d.family, store: d.store, people: d.people });
  d.sync = async () => { await d.store.sync(); if (await d.bank.refresh()) await d.store.sync(); await d.bank.load(); return d; };
  d.begin = async () => { await d.store.start(); await d.family.refresh(); await d.store.sync(); return d; };
  d.named = async () => Object.fromEntries((await d.money.accounts()).map((a) => [a.name, a]));
  return d;
}
async function start(more = {}) {
  const banks = fakeSimplefin(), env = { DB: fakeD1(), OPS_TOKEN: 'ops', BANK_KEY: 'k'.repeat(40), bankFetch: banks.fetch, ...more };
  await worker.fetch(new Request('https://x/api/health'), env);
  const jen = device(env);
  await jen.family.setUp('111111', await jen.family.make(), await newSetupCode(env));
  await jen.begin();
  await jen.people.addMe(jen.phone.me.member, { name: 'Jen', birthday: '1984-04-12', color: 'p6' });
  await jen.store.sync();
  return { env, jen, banks };
}
async function add(by, env, role, name) {
  const id = await by.people.add({ role, name, birthday: '2014-06-14', color: 'p4' }), { member } = await by.store.get(id);
  await by.store.sync();
  const d = device(env);
  await by.family.openAdding(); await d.family.ask();
  await by.family.approve(await by.family.waiting(), member);
  await d.family.finishJoin('222222', await d.family.approved());
  return d.begin();
}
const row = (env) => env.DB.prepare('SELECT * FROM bank_connection').first();
const id = (d) => d.phone.me.member;

test('only SimpleFIN over https is ever contacted', () => {
  for (const u of ['http://bridge.simplefin.org/x', 'https://simplefin.org.evil.com/x', 'https://a:b@bridge.simplefin.org/x', 'nonsense']) assert.equal(claimUrlOf(btoa(u)), null, u);
  assert.equal(claimUrlOf(btoa('https://beta-bridge.simplefin.org/claim/1')), 'https://beta-bridge.simplefin.org/claim/1');
});

test('connecting: refused without BANK_KEY, with a bad or used token, and from a kid; nothing readable is kept', async () => {
  const off = await start({ BANK_KEY: undefined });
  await assert.rejects(off.jen.bank.connect(off.banks.token), is('bank_off'));
  const { env, jen, banks } = await start(), lyra = await add(jen, env, 'kid', 'Lyra');
  await assert.rejects(jen.bank.connect('hello'), is('bad_token'));
  for (const [path, body] of [['/api/bank'], ['/api/bank/connect', { token: banks.token }], ['/api/bank/check', {}], ['/api/bank/disconnect', {}]]) await assert.rejects(lyra.api(path, body), is('not_allowed'));
  await jen.bank.connect(banks.token);
  assert.equal(jen.bank.state().status, 'ok');
  await assert.rejects(jen.bank.connect(banks.token), is('token_used'));
  assert.equal((await row(env)).status, 'ok', 'a refused token leaves the connection as it was');
  const kept = JSON.stringify([await row(env), await env.DB.prepare('SELECT * FROM bank_snapshot').first(), await jen.db.all('meta')]);
  for (const s of ['user:pass', 'KROGER', 'Quicksilver', '2430']) assert.ok(!kept.includes(s), s);
});

test('new accounts wait until added or hidden; balances, pending and kids\' accounts land where they belong', async () => {
  const { env, jen, banks } = await start(), lyra = await add(jen, env, 'kid', 'Lyra');
  await jen.bank.connect(banks.token);
  assert.deepEqual(jen.bank.waiting().map((a) => [a.id, a.kind]), [['A1', 'checking'], ['A2', 'card'], ['A3', 'checking'], ['A5', 'loan'], ['A4', 'savings'], ['A6', 'checking'], ['A7', 'retirement']]);
  await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  await jen.bank.add('A2', { name: 'Card', kind: 'card', owners: [id(jen)] });
  await jen.bank.add('A5', { name: 'Car', kind: 'loan', owners: [id(jen)] });
  await jen.bank.add('A4', { name: 'Lyra Savings', kind: 'savings', owners: [id(lyra), id(jen)] });
  await jen.bank.hide('A6');
  await jen.sync();
  assert.deepEqual([jen.bank.waiting().map((a) => a.id), jen.bank.hidden().map((a) => a.id)], [['A3', 'A7'], ['A6']]);
  const a = await jen.named();
  assert.deepEqual([a.Checking.bank, a.Checking.outs, a.Checking.after], [2430.17, 20.5, 2409.67]);
  assert.deepEqual([a.Card.bank, a.Card.outs, a.Card.after], [1243.67, 12, 1255.67]);
  assert.equal(a.Car.after, 14382.4);
  assert.deepEqual(a['Lyra Savings'].owners, [id(lyra), id(jen)], 'the owner chosen first stays first');
  assert.equal((await jen.store.rows('transaction')).length, 6, 'the same bank id on two accounts is two transactions');
  await lyra.sync();
  assert.deepEqual(Object.keys(await lyra.named()), ['Lyra Savings']);
  assert.equal((await lyra.store.rows('transaction')).length, 1);
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM records WHERE key_name = 'kidsMoney'").first()).n, 2);
  await jen.bank.hide('A6', false);
  assert.deepEqual(jen.bank.hidden(), []);
});

test('two adults\' phones save one record each, and a posted charge replaces its pending one', async () => {
  const { env, jen, banks } = await start(), ray = await add(jen, env, 'adult', 'Ray');
  await jen.bank.connect(banks.token);
  await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen), id(ray)] });
  await jen.sync(); await ray.sync();
  const before = (await env.DB.prepare('SELECT COUNT(*) AS n FROM history').first()).n;
  assert.equal(await ray.store.waiting(), 0);
  const [a1] = banks.accounts;
  a1.balance = '2409.67';
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p1'), banks.tx('t3', -20.5, 'SHELL OIL 552', 0)];
  await check(env, await row(env), Date.now() + 1000);
  // Both take the same answer before either has sent anything
  await jen.bank.refresh(); await ray.bank.refresh();
  await jen.store.sync(); await ray.store.sync(); await jen.store.sync();
  for (const d of [jen, ray]) {
    const { Checking } = await d.named();
    assert.deepEqual([Checking.bank, Checking.outs, Checking.after], [2409.67, 0, 2409.67]);
    assert.deepEqual((await d.store.rows('transaction')).map((t) => t.body.line).sort(), ['KROGER 114', 'PAYROLL MAPLE CLINIC', 'SHELL OIL 552']);
    assert.equal(await d.store.waiting(), 0);
  }
  assert.equal((await env.DB.prepare('SELECT COUNT(*) AS n FROM history').first()).n - before, 2, 'the balance and the pending charge, once each');
});

test('an account changed on one phone while the other takes a new balance keeps both changes', async () => {
  const { env, jen, banks } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await add(jen, env, 'kid', 'Lyra');
  await jen.bank.connect(banks.token);
  const acct = await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  await jen.sync(); await ray.sync();
  await jen.money.change(acct, { name: 'Household', kind: 'checking', owners: [id(jen), id(ray)] });
  banks.accounts[0].balance = '9.5';
  await check(env, await row(env), Date.now() + 1000);
  await ray.sync(); await jen.store.sync(); await ray.sync(); await jen.sync();
  for (const d of [jen, ray]) {
    const { Household } = await d.named();
    assert.deepEqual([Household.bank, Household.owners], [9.5, [id(jen), id(ray)]]);
    assert.ok((await d.store.rows('transaction')).every((t) => t.owners.length === 2));
  }
  await assert.rejects(jen.money.change(acct, { name: 'x', kind: 'checking', owners: [id(lyra)] }), is('other_key'));
});

test('checks run when due, at most every 15 minutes by hand; an empty or failed answer keeps the last one', async () => {
  const { env, jen, banks } = await start();
  await jen.bank.connect(banks.token);
  assert.equal(await runBankCheck(env), null, 'not due yet');
  await assert.rejects(jen.bank.check(), is('too_soon'));
  const due = (await row(env)).next_check_at;
  assert.ok(due > Date.now() && due <= Date.now() + 10 * 36e5);
  const full = banks.accounts;
  banks.accounts = [];
  assert.equal(await runBankCheck(env, due), 'failed');
  banks.accounts = full; banks.down = 402;
  assert.equal(await runBankCheck(env, (await row(env)).next_check_at), 'renew');
  assert.ok((await env.DB.prepare('SELECT * FROM bank_snapshot').first()).fetched_at < due);
  banks.down = 403;
  assert.equal(await runBankCheck(env, (await row(env)).next_check_at), 'disabled');
  const asked = banks.asked;
  assert.equal(await runBankCheck(env, due * 2), null, 'waits to be connected again');
  await env.DB.prepare('UPDATE bank_connection SET last_check_at = ?1, check_day = ?2, checks_today = 20').bind(Date.now() - NOW_GAP, new Date().toISOString().slice(0, 10)).run();
  await assert.rejects(jen.bank.check(), is('too_many_today'));
  assert.equal(banks.asked, asked);
  await jen.bank.disconnect();
  assert.equal(await row(env), null);
  assert.deepEqual([jen.bank.state().connected, jen.bank.waiting()], [false, []]);
});

test('a bank wanting a sign-in, and an account that stopped updating, need attention', async () => {
  const { jen, banks } = await start();
  banks.errlist = [{ code: 'con.auth', msg: 'Authentication failed', conn_id: 'c2' }, { code: 'act.failed', msg: 'Try again later', conn_id: 'c1' }];
  banks.accounts[4]['balance-date'] -= 3 * 86400;
  await jen.bank.connect(banks.token);
  assert.equal(jen.bank.state().status, 'warning');
  assert.deepEqual(jen.bank.attention().map((x) => x.name), ['Capital One - Ray'], 'an account nobody added is not watched');
  await jen.bank.add('A5', { name: 'Car', kind: 'loan', owners: [id(jen)] });
  assert.deepEqual(jen.bank.attention().map((x) => x.name), ['Capital One - Ray', 'Auto Loan']);
});

test('removing an adult\'s phone changes the drop box, and the next check opens with the new one', async () => {
  const { env, jen, banks } = await start(), ray = await add(jen, env, 'adult', 'Ray');
  await jen.bank.connect(banks.token);
  await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  await jen.sync();
  await jen.family.remove(ray.phone.me.phone);
  assert.equal(await env.DB.prepare('SELECT * FROM bank_snapshot').first(), null);
  banks.accounts[0].balance = '1';
  assert.equal(await runBankCheck(env), 'ok');
  await jen.sync();
  assert.equal((await jen.named()).Checking.bank, 1);
});

test('a backup brings an account back with its transactions and its bank, listed as one thing', async () => {
  const a = await start();
  await a.jen.bank.connect(a.banks.token);
  await a.jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(a.jen)] });
  await a.jen.sync(); await a.jen.family.refresh();
  const { text } = await a.jen.backup.make();
  // A pending charge since replaced isn't offered back
  a.banks.accounts[0].transactions = a.banks.accounts[0].transactions.filter((t) => t.id !== 'p1');
  await check(a.env, await row(a.env), Date.now() + 1000); await a.jen.sync();
  assert.deepEqual((await a.jen.backup.open(a.jen.backup.parse(text))).items, []);
  const b = await start(), code = await (async () => { const c = a.jen.family.showCode(); await a.jen.family.useCode(c); return c; })();
  const { text: later } = await a.jen.backup.make();
  const got = await b.jen.backup.open(b.jen.backup.parse(later), code);
  assert.deepEqual(got.items.map((r) => r.kind), ['account']);
  assert.equal(await b.jen.backup.restore(got, new Set(got.items.map((r) => r.id))), 1);
  await b.jen.bank.connect(b.banks.token); await b.jen.sync();
  assert.ok(!b.jen.bank.waiting().some((x) => x.id === 'A1'));
  assert.deepEqual((await b.jen.store.rows('transaction')).map((t) => t.body.line).sort(), ['KROGER 114', 'PAYROLL MAPLE CLINIC', 'SHELL OIL'], 'no doubles');
});

test('/ops shows a value for BANK_KEY only until it is set, and never an account', async () => {
  const page = async (env) => {
    const login = await worker.fetch(new Request('https://x/ops/login', { method: 'POST', body: new URLSearchParams({ token: 'ops' }) }), env);
    return (await worker.fetch(new Request('https://x/ops', { headers: { Cookie: login.headers.get('set-cookie').split(';')[0] } }), env)).text();
  };
  assert.match(await page((await start({ BANK_KEY: undefined })).env), /BANK_KEY secret is not set/);
  const { env, jen, banks } = await start();
  await jen.bank.connect(banks.token);
  const html = await page(env);
  assert.doesNotMatch(html, /secret is not set|Capital One|Quicksilver/);
  assert.match(html, /Accounts in the last answer<\/td><td>7/);
});

test('a failed or empty check says why, in the app and on /ops, and a lost account is named', async () => {
  const { env, jen, banks } = await start(), V = globalThis.CC.views.accounts;
  const next = async () => { await env.DB.prepare('UPDATE bank_connection SET next_check_at = 0').run(); await runBankCheck(env, Date.now() + 1000 * ++n); await jen.sync(); return jen.bank.state(); };
  let n = 0, s;
  const full = banks.accounts;
  banks.accounts = [];
  await jen.bank.connect(banks.token);
  s = jen.bank.state();
  assert.deepEqual([s.accounts, V.status(s), V.why(s.codes)], [0, 'No Accounts Received', 'SimpleFIN’s response held no accounts']);
  banks.accounts = full; s = await next();
  assert.deepEqual([s.accounts, V.status(s), V.why(s.codes)], [7, 'Connected', '']);
  await jen.bank.add('A1', { name: 'Household', kind: 'checking', owners: [id(jen)] });
  banks.accounts = full.slice(1); banks.errlist = [{ code: 'act.failed', msg: 'Try again later', account_id: 'A2' }, { code: 'gen.api', msg: 'Slow down' }];
  s = await next();
  assert.equal(V.why(s.codes), '', 'an account SimpleFIN could not read is no failure');
  assert.deepEqual(jen.bank.attention(), [{ name: 'Household', missing: true }]);
  assert.deepEqual(jen.bank.messages(), [{ name: 'Quicksilver Card', msg: 'Try again later', code: 'act.failed' }, { name: 'SimpleFIN', msg: 'Slow down', code: 'gen.api' }]);
  banks.accounts = []; s = await next();
  assert.deepEqual([s.accounts, s.status, V.why(s.codes)], [0, 'failed', 'SimpleFIN’s response held no accounts']);
  assert.equal((await bankHealth(env)).kept, 6);
  banks.down = 503; s = await next();
  assert.deepEqual([s.status, V.why(s.codes)], ['failed', 'SimpleFIN returned error 503']);
  const real = env.bankFetch;
  env.bankFetch = async () => { throw new TypeError('network'); }; s = await next();
  assert.equal(V.why(s.codes), 'SimpleFIN did not respond');
  env.bankFetch = async () => new Response('<html>'); s = await next();
  assert.equal(V.why(s.codes), 'SimpleFIN’s response could not be read');
  env.bankFetch = real; env.BANK_KEY = 'z'.repeat(40); s = await next();
  assert.deepEqual([V.status(s), V.why(s.codes)], ['Reconnect Required', 'BANK_KEY does not match this connection']);
});

test('an account an answer leaves out never goes away, and comes back with its new balance', async () => {
  const { env, jen, banks } = await start(), full = banks.accounts;
  let n = 0;
  const next = async (accounts) => { banks.accounts = accounts; await check(env, await row(env), Date.now() + 1000 * ++n); await jen.sync(); };
  await jen.bank.connect(banks.token);
  const acct = await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  await jen.bank.hide('A6'); await jen.sync();
  await next(full.slice(4, 5)); await next(full.slice(4, 5));
  // Saved elsewhere since: what's kept here never goes over it
  await jen.store.put('account', 'money', { ...(await jen.store.get(acct)), id: undefined, balance: 777 }, { id: acct, owners: [id(jen)] });
  jen.bank.forget(); await jen.bank.load(); // the app closed and opened again
  await next(full.slice(4, 5));
  assert.equal((await jen.named()).Checking.bank, 7.77);
  assert.equal((await jen.named()).Checking.outs, 20.5, 'its pending charge stays too');
  assert.deepEqual([jen.bank.waiting().map((a) => a.id).sort(), jen.bank.hidden().map((a) => a.id)], [['A2', 'A3', 'A4', 'A5', 'A7'], ['A6']]);
  assert.ok(!JSON.stringify(await jen.db.all('meta')).includes('Quicksilver'));
  await jen.bank.add('A2', { name: 'Card', kind: 'card', owners: [id(jen)] });
  assert.equal((await jen.named()).Card.outs, 12, 'added while it was left out, with its transactions');
  full[0].balance = '50'; await next(full);
  assert.deepEqual([(await jen.named()).Checking.bank, jen.bank.attention()], [50, []]);
  banks.used = false; banks.accounts = full.slice(0, 2);
  await jen.bank.connect(banks.token);
  assert.deepEqual(jen.bank.waiting(), [], 'a new connection starts over');
});

test('a phone that cannot open or load the answer says so, until it can', async () => {
  const { env, jen, banks } = await start();
  await jen.bank.connect(banks.token);
  assert.equal(jen.bank.fault(), null);
  const { data } = await env.DB.prepare('SELECT data FROM bank_snapshot').first(), set = (d, at) => env.DB.prepare('UPDATE bank_snapshot SET data = ?1, fetched_at = ?2').bind(d, at).run();
  await set(JSON.stringify({ ...JSON.parse(data), iv: 'AAAAAAAAAAAAAAAA' }), 5);
  await jen.bank.refresh();
  assert.equal(jen.bank.fault(), 'unopened');
  assert.equal(jen.bank.waiting().length, 7, 'the last good answer stays');
  await set(data, 6); await jen.bank.refresh();
  assert.equal(jen.bank.fault(), null);
  await env.DB.prepare('ALTER TABLE bank_connection RENAME TO away').run();
  await assert.rejects(jen.bank.refresh());
  assert.equal(jen.bank.fault(), 'server_error');
});

test('the kind offered first comes from the bank\'s name', () => {
  for (const [name, kind] of [['Platinum Checking', 'checking'], ['Discover Savings', 'savings'], ['Savor', 'card'], ['Harbor Credit Union Share', 'checking'], ['401(k) Plan', 'retirement'], ['Home Mortgage', 'loan']]) assert.equal(guessKind({ name, balance: 1 }), kind, name);
  assert.equal(guessKind({ name: 'XX4417', balance: -5 }), 'card');
});
