// Moving an account, its transactions and all their history between an adult and a kid, and with a role change, against
// the real Worker: what each phone has afterwards, and that it happens whole or not at all.
// Plan: docs/plan/09-keys-and-phones.md (When a record changes keys)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import { check } from '../worker/src/bank.js';
import * as k from '../public/js/core/family-keys.js';
import { add, start } from './phones.mjs';

const id = (d) => d.phone.me.member, is = (code) => (e) => e.code === code;
const all = async (...ds) => { for (const d of ds) await d.sync(); };
const past = async (d, rec) => { const { versions } = await d.api(`/api/history?id=${rec}`); return Promise.all(versions.map((v) => k.openRecord(d.phone.rings, v))); };
const table = async (env, sql) => (await env.DB.prepare(sql).all()).results;
const counts = async (env) => (await env.DB.prepare('SELECT (SELECT COUNT(*) FROM move_parts) AS parts, (SELECT COUNT(*) FROM moves) AS moves').first());
const tx = (d, account, owners, key, n, more = {}) => d.store.put('transaction', key, { v: 1, source: 'bank', active: true, account, line: `STORE ${n}`, amount: -n, date: '2026-12-01', pending: false, category: 'set', ...more }, { owners });
// An adult's account with a changed balance and two transactions, one of them changed
async function family() {
  const x = await start(), ray = await add(x.jen, x.env, 'adult', 'Ray'), lyra = await add(x.jen, x.env, 'kid', 'Lyra'), jen = x.jen;
  const acct = await jen.money.addTyped({ name: 'Savings', kind: 'savings', owners: [id(jen)], bank: 10 });
  const t1 = await tx(jen, acct, [id(jen)], 'money', 1), t2 = await tx(jen, acct, [id(jen)], 'money', 2);
  await all(jen);
  await jen.money.change(acct, { name: 'Savings', kind: 'savings', owners: [id(jen)], bank: 20 });
  await jen.store.put('transaction', 'money', { ...(await jen.store.get(t1)), line: 'CHANGED' }, { id: t1, owners: [id(jen)] });
  await all(jen, ray, lyra);
  return { ...x, ray, lyra, acct, t1, t2 };
}
test('to a kid and back: each phone has the account, its transactions and their history, or none of it', async () => {
  const { env, jen, ray, lyra, acct, t1 } = await family();
  assert.equal((await lyra.store.rows('account')).length, 0);
  await jen.money.change(acct, { owners: [id(jen), id(lyra)] }); await all(ray, lyra);
  for (const d of [jen, ray, lyra]) {
    assert.deepEqual([(await d.named()).Savings.bank, (await d.named()).Savings.owners], [20, [id(jen), id(lyra)]]);
    assert.equal((await d.store.rows('transaction')).length, 2);
    assert.deepEqual((await past(d, acct)).map((b) => b.balance), [2000, 1000]);
    assert.deepEqual((await past(d, t1)).map((b) => b.line), ['CHANGED', 'STORE 1']);
  }
  await jen.money.change(acct, { name: 'Mine', owners: [id(jen)] }); await all(ray, lyra);
  for (const d of [jen, ray]) { assert.equal((await d.named()).Mine.bank, 20); assert.deepEqual((await past(d, acct)).map((b) => b.balance), [2000, 2000, 1000]); assert.equal((await d.store.rows('transaction')).length, 2); }
  assert.deepEqual((await lyra.db.all('records')).filter((r) => !['person', 'category'].includes(r.kind)), [], 'nothing left on her phone, locked or not');
  await assert.rejects(past(lyra, acct), is('not_found'));
  assert.deepEqual(await table(env, "SELECT DISTINCT key_name FROM records WHERE kind NOT IN ('person', 'category') UNION SELECT DISTINCT key_name FROM history"), [{ key_name: 'money' }].map((x) => Object.assign(Object.create(null), x)));
  // A later change tells a kid's phone nothing
  await jen.money.change(acct, { name: 'Mine 2', owners: [id(jen)] }); await jen.sync();
  assert.deepEqual((await lyra.api('/api/sync', { cursor: await lyra.db.get('meta', 'cursor'), changes: [] })).changes, []);
  assert.equal((await counts(env)).parts, 0);
});

test('more than one upload holds, and every record is told to every phone', async () => {
  const { jen, ray, lyra, acct } = await family();
  for (let n = 0; n < 1100; n++) await tx(jen, acct, [id(jen)], 'money', 100 + n);
  await all(jen);
  await jen.money.change(acct, { owners: [id(lyra)] }); await all(lyra, ray);
  for (const d of [lyra, ray]) assert.deepEqual([(await d.store.rows('transaction')).filter((t) => t.key === 'kidsMoney').length], [1102]);
  await jen.money.change(acct, { owners: [id(jen)] }); await all(lyra, ray);
  assert.deepEqual([(await lyra.store.rows('transaction')).length, (await ray.store.rows('transaction')).filter((t) => t.key === 'money').length], [0, 1102]);
});

test('older keys: what was saved before a phone was removed moves too', async () => {
  const { env, jen, ray, lyra, acct, t1 } = await family(), talia = await add(jen, env, 'kid', 'Talia');
  await jen.family.remove(ray.phone.me.phone); await jen.sync();
  await jen.money.change(acct, { owners: [id(lyra)] }); await all(lyra, talia);
  assert.deepEqual((await past(talia, t1)).map((b) => b.line), ['CHANGED', 'STORE 1']);
});

test('stopped partway: nothing has changed anywhere, and the parts are cleared after a day', async () => {
  const { env, jen, ray, lyra, acct } = await family();
  const before = JSON.stringify(await table(env, 'SELECT id, hlc, key_name, ct FROM records ORDER BY id')), post = jen.net.answer;
  jen.net.answer = (path, next) => { if (path === '/api/move/finish') throw new Error('no signal'); return next(); };
  await assert.rejects(jen.money.change(acct, { owners: [id(lyra)] }), is('offline'));
  jen.net.answer = post;
  await all(jen, ray, lyra);
  assert.equal(JSON.stringify(await table(env, 'SELECT id, hlc, key_name, ct FROM records ORDER BY id')), before);
  assert.equal((await lyra.store.rows('account')).length, 0);
  assert.equal((await jen.named()).Savings.owners.length, 1);
  assert.ok((await counts(env)).parts > 0);
  await env.DB.prepare('UPDATE move_parts SET created_at = created_at - 90000000').run();
  await worker.scheduled({}, env);
  assert.equal((await counts(env)).parts, 0);
  // The answer to the last step lost: asked again, it's done once
  let lost = 0;
  jen.net.answer = async (path, next) => { const r = await next(); if (path === '/api/move/finish' && !lost++) throw new Error('no signal'); return r; };
  await jen.money.change(acct, { owners: [id(lyra)] }); await all(lyra);
  assert.deepEqual([(await past(lyra, acct)).length, lost], [2, 2]);
});

test('changed by the other adult at the last moment: started again, and both changes are kept', async () => {
  const { env, jen, ray, lyra, acct, t2 } = await family();
  let once = 0;
  jen.net.answer = async (path, next) => {
    if (path === '/api/move/finish' && !once++) { await ray.money.change(acct, { name: 'Vacation', owners: [id(jen)] }); await ray.store.put('transaction', 'money', { ...(await ray.store.get(t2)), line: 'RAY' }, { id: t2, owners: [id(jen)] }); await ray.store.sync(); }
    return next();
  };
  await jen.money.change(acct, { owners: [id(jen), id(lyra)] }); await all(ray, lyra);
  for (const d of [jen, ray, lyra]) { assert.deepEqual((await d.named()).Vacation.owners, [id(jen), id(lyra)]); assert.equal((await d.store.get(t2)).line, 'RAY'); }
  assert.equal(once, 2);
  // Both moving it at once: whoever finishes second starts from the first
  await Promise.all([jen.money.change(acct, { owners: [id(jen)] }), ray.money.change(acct, { owners: [id(ray)] })]);
  await all(jen, ray, lyra, jen);
  assert.deepEqual((await jen.named()).Vacation.owners, (await ray.named()).Vacation.owners);
  assert.equal((await lyra.store.rows('account')).length, 0);
  assert.deepEqual([await jen.store.waiting(), await ray.store.waiting()], [0, 0]);
  assert.equal((await table(env, "SELECT 1 FROM records WHERE key_name = 'kidsMoney' AND kind != 'category'")).length, 0);
});

test('a change waiting on the other adult\'s phone goes onto the moved record, both ways', async () => {
  const { jen, ray, lyra, acct, t1 } = await family();
  for (const owners of [[id(jen), id(lyra)], [id(jen)]]) {
    const name = `Ray ${owners.length}`;
    await ray.money.change(acct, { name, owners: (await ray.named())[Object.keys(await ray.named())[0]].owners });
    await ray.store.put('transaction', (await ray.store.known()).get(t1).key, { ...(await ray.store.get(t1)), line: name }, { id: t1, owners: (await ray.store.known()).get(t1).owners });
    await jen.money.change(acct, { owners });
    await all(ray, jen, lyra);
    for (const d of owners.length > 1 ? [jen, ray, lyra] : [jen, ray]) { assert.deepEqual((await d.named())[name].owners, owners); assert.equal((await d.store.get(t1)).line, name); }
    assert.equal(await ray.store.waiting(), 0);
  }
  // He changed who owns it, she moved it first: hers stays, his name for it is kept
  await ray.money.change(acct, { name: 'Shared', owners: [id(jen), id(ray)] });
  await jen.money.change(acct, { owners: [id(lyra)] }); await all(ray, jen, lyra);
  for (const d of [jen, ray, lyra]) assert.deepEqual((await d.named()).Shared.owners, [id(lyra)]);
  assert.equal(await ray.store.waiting(), 0);
});

test('a transaction saved under the old key during the move follows its account', async () => {
  const { env, jen, ray, lyra, acct } = await family();
  await tx(ray, acct, [id(jen)], 'money', 7);
  await jen.money.change(acct, { owners: [id(lyra)] });
  await all(ray, jen, lyra);
  assert.deepEqual((await lyra.store.rows('transaction')).map((t) => t.owners.join()), Array(3).fill(id(lyra)));
  await tx(ray, acct, [id(lyra)], 'kidsMoney', 8);
  await jen.money.change(acct, { owners: [id(jen)] });
  await all(ray, jen, lyra);
  assert.equal((await lyra.store.rows('transaction')).length, 0);
  assert.equal((await jen.store.rows('transaction')).filter((t) => t.key === 'money').length, 4);
  assert.equal((await table(env, "SELECT 1 FROM records WHERE key_name = 'kidsMoney' AND kind != 'category'")).length, 0);
});

test('a bank account moves and the banks go on; a pending charge dropped before comes back under the new key', async () => {
  const { env, jen, banks } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await add(jen, env, 'kid', 'Lyra');
  let n = 0;
  const next = async (d) => { await check(env, await env.DB.prepare('SELECT * FROM bank_connection').first(), Date.now() + 1000 * ++n); await d.sync(); };
  await jen.bank.connect(banks.token);
  const acct = await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  await all(jen, ray, lyra);
  const was = banks.accounts[0].transactions, pending = was.filter((t) => t.pending);
  assert.ok(pending.length);
  banks.accounts[0].transactions = was.filter((t) => !t.pending); await next(ray); await all(jen);
  await jen.money.change(acct, { owners: [id(lyra)] });
  banks.accounts[0].transactions = was; await next(ray); await all(jen, lyra, ray);
  for (const d of [jen, ray, lyra]) { assert.equal((await d.store.rows('transaction')).length, was.length); assert.equal(await d.store.waiting(), 0); }
  await jen.money.change(acct, { owners: [id(jen)] }); await next(ray); await all(jen, lyra);
  assert.deepEqual([(await lyra.store.rows('transaction')).length, (await jen.store.rows('transaction')).length], [0, was.length]);
});

test('a kid with accounts becomes an adult, and back: what they own follows, and what they share with a kid stays', async () => {
  const { env, jen, ray, lyra, acct, t1 } = await family(), talia = await add(jen, env, 'kid', 'Talia');
  await jen.money.change(acct, { owners: [id(lyra)] });
  await jen.money.addTyped({ name: 'Both', kind: 'cash', owners: [id(lyra), id(talia)], bank: 3 });
  await all(jen, ray, lyra, talia);
  const unsent = await ray.money.addTyped({ name: 'New', kind: 'cash', owners: [id(lyra)], bank: 4 }); // made before he hears of it
  await jen.money.setRole(id(lyra), 'adult');
  await all(ray, jen, lyra, talia);
  assert.equal(lyra.phone.me.role, 'adult');
  assert.deepEqual(Object.keys(await talia.named()), ['Both']);
  for (const d of [jen, ray, lyra]) { assert.deepEqual(Object.keys(await d.named()).sort(), ['Both', 'New', 'Savings']); assert.deepEqual((await past(d, t1)).map((b) => b.line).at(-1), 'STORE 1'); }
  assert.equal((await jen.store.known()).get(unsent).key, 'money');
  assert.equal(await ray.store.waiting(), 0);
  await jen.money.setRole(id(lyra), 'adult'); // already done: nothing happens
  await assert.rejects(jen.money.setRole(id(lyra), 'kid'), is('has_phone'));
  await jen.family.remove(lyra.phone.me.phone);
  await jen.money.setRole(id(lyra), 'kid'); await all(ray, talia);
  assert.deepEqual(Object.keys(await talia.named()).sort(), ['Both', 'New', 'Savings']);
  assert.deepEqual((await past(talia, acct)).map((b) => b.balance).at(-1), 1000);
});

test('only what they share with another kid: the role still changes', async () => {
  const { env, jen } = await start(), lyra = await add(jen, env, 'kid', 'Lyra'), talia = await add(jen, env, 'kid', 'Talia');
  await jen.money.addTyped({ name: 'Both', kind: 'cash', owners: [id(lyra), id(talia)], bank: 3 }); await jen.sync();
  await jen.money.setRole(id(lyra), 'adult'); await all(lyra, talia);
  assert.deepEqual([lyra.phone.me.role, Object.keys(await talia.named())], ['adult', ['Both']]);
});

test('the server refuses a kid, a move that leaves history behind, and one under the wrong key', async () => {
  const { env, jen, lyra, acct } = await family(), r = await jen.db.get('records', acct), body = await jen.store.get(acct);
  for (const p of ['part', 'finish', 'history']) await assert.rejects(lyra.api(`/api/move/${p}`, { move: 'x', count: 1, items: [], ids: [] }), is('not_allowed'));
  const lock = async (key, owners) => (await k.lockRecord(jen.phone.rings, { id: acct, kind: 'account', key, owners }, body)).ct, hlc = `${Date.now() + 5000}-00000-x`;
  const send = async (move, items) => { await jen.api('/api/move/part', { move, items }); return jen.api('/api/move/finish', { move, count: 1 }); };
  const old = { id: acct, hlc: r.hlc, key: 'kidsMoney', ct: await lock('kidsMoney', r.owners) }, now = { id: acct, hlc, base: r.hlc, key: 'kidsMoney', owners: [id(lyra)], ct: await lock('kidsMoney', [id(lyra)]) };
  await assert.rejects(send('m1', [old, now]), is('look_again')); // its first version is missing
  const { versions } = await jen.api('/api/move/history', { ids: [acct] }), rest = versions.map((v) => ({ id: acct, hlc: v.hlc, key: 'kidsMoney', ct: v.ct }));
  await assert.rejects(send('m2', [old, ...rest, { ...now, owners: [id(jen)] }]), is('look_again')); // an adult's, under the kids' key
  await assert.rejects(send('m3', [{ ...old, key: 'money' }, ...rest, now]), is('bad_request'));
  await assert.rejects(send('m4', [old, ...rest, { ...now, base: `${Date.now() - 9e6}-00000-x` }]), is('look_again'));
  assert.deepEqual(await table(env, `SELECT key_name FROM records WHERE id = '${acct}'`).then((x) => x[0].key_name), 'money');
  assert.equal((await counts(env)).moves, 0);
  await send('m5', [old, ...rest, now]);
  assert.equal((await env.DB.prepare('SELECT key_name FROM records WHERE id = ?1').bind(acct).first()).key_name, 'kidsMoney');
});

test('Used By offers every owner; choices that open an adult\'s account to the kids are named; without a connection nothing changes', async () => {
  const { jen, ray, lyra, acct } = await family();
  await jen.money.change(acct, { owners: [id(ray)] });
  const second = await jen.money.addTyped({ name: 'Second', kind: 'cash', owners: [id(ray), id(jen)], bank: 1 });
  await jen.sync(); await jen.family.remove(ray.phone.me.phone); await jen.sync();
  const p = (await jen.store.rows('person')).find((r) => r.body.name === 'Ray').id, uses = await jen.keep.uses('person', p), at = (x) => uses.find((r) => r.id === x);
  assert.deepEqual(at(acct).options.map((o) => o.label), ['Jen', 'Lyra']);
  const choices = [{ ref: at(second), v: 'none' }, { ref: at(acct), v: id(lyra) }];
  assert.deepEqual(await jen.keep.opens(choices), [{ name: 'Savings', owners: [id(lyra)] }]);
  jen.net.answer = () => { throw new Error('no signal'); };
  await assert.rejects(jen.keep.remove({ kind: 'person', id: p }, 'archived', choices), is('offline'));
  assert.deepEqual([(await jen.named()).Second.owners, (await jen.store.get(p)).active !== false], [[id(ray), id(jen)], true]);
  jen.net.answer = (_, next) => next();
  const undo = await jen.keep.remove({ kind: 'person', id: p }, 'archived', choices); await all(lyra);
  assert.ok((await lyra.named()).Savings);
  await undo(); await all(jen, lyra);
  assert.deepEqual([(await jen.named()).Savings.owners, await lyra.named()], [[id(ray)], {}]);
});
