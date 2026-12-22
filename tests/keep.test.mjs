// Archiving, deleting and restoring accounts and people, accounts added by hand, and matching a bank account to one
// already here, against the real Worker. Plan: docs/plan/10-write-rules-and-history.md (Archiving and deleting)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../worker/src/bank.js';
import { add, start } from './phones.mjs';

const id = (d) => d.phone.me.member;
const person = async (d, name) => (await d.store.rows('person')).find((r) => r.body.name === name);
const child = async (d, name, role = 'kid') => { const p = await d.people.add({ role, name, birthday: '2014-06-14', color: 'p4' }); await d.store.sync(); return d.store.get(p).then((r) => ({ id: p, member: r.member })); };
const list = async (d) => (await d.keep.list()).map((e) => `${e.state} ${e.name}`);
let n = 0;
const next = async (env, d, at = 0) => { await check(env, await env.DB.prepare('SELECT * FROM bank_connection').first(), Date.now() + 1000 * ++n + at); await d.sync(); };

test('an account added by hand keeps its typed balance, with what is owed as owed', async () => {
  const { jen } = await start();
  await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen)], bank: 120.5 });
  const card = await jen.money.addTyped({ name: 'Store Card', kind: 'card', owners: [id(jen)], bank: 40 });
  await jen.money.addTyped({ name: '401(k)', kind: 'retirement', type: '401(k)', asOf: '2026-12-01', owners: [id(jen)], bank: 9000 });
  let a = await jen.named();
  assert.deepEqual([a.Gifts.after, a['Store Card'].after, a['401(k)'].asOf], [120.5, 40, '2026-12-01']);
  await jen.money.change(card, { name: 'Store Card', kind: 'card', owners: [id(jen)], bank: 12.34 });
  assert.equal((await jen.store.get(card)).balance, -1234);
  await jen.money.change(card, { name: 'Shop Card', kind: 'card', owners: [id(jen)] });
  a = await jen.named();
  assert.equal(a['Shop Card'].bank, 12.34, 'a change without a balance leaves it');
});

test('an account from the bank is only archived; it stays quiet, and comes back with what it missed', async () => {
  const { env, jen, banks } = await start(), ray = await add(jen, env, 'adult', 'Ray');
  await jen.bank.connect(banks.token);
  const acct = await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  await jen.sync(); await ray.sync();
  assert.deepEqual(await jen.keep.can('account', acct), { archive: true, del: false });
  await jen.keep.remove({ kind: 'account', id: acct }, 'archived'); await jen.sync();
  banks.accounts[0].balance = '5'; banks.accounts[0].transactions.push(banks.tx('t8', -3, 'NEW ONE', 0));
  await next(env, jen); await ray.sync();
  for (const d of [jen, ray]) {
    assert.deepEqual([(await d.money.accounts()).length, d.bank.waiting().some((a) => a.id === 'A1'), d.bank.attention()], [0, false, []]);
    assert.equal((await d.store.rows('transaction')).length, 3, 'nothing new saved to it');
    assert.deepEqual(await list(d), ['archived Checking']);
  }
  await ray.keep.restore({ kind: 'account', id: acct }); await ray.bank.again(); await ray.sync(); await jen.sync();
  const { Checking } = await jen.named();
  assert.equal(Checking.bank, 5);
  assert.equal((await jen.store.rows('transaction')).length, 4);
  assert.deepEqual(await list(jen), []);
});

test('deleted is kept 30 days, then gone on every phone and the server; undo and restore bring it back whole', async () => {
  const { env, jen } = await start(), ray = await add(jen, env, 'adult', 'Ray');
  const acct = await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen), id(ray)], bank: 20 }), was = await jen.store.get(acct), item = { kind: 'account', id: acct };
  assert.deepEqual(await jen.keep.can('account', acct), { archive: true, del: true });
  jen.today = ray.today = '2026-12-01';
  const undo = await jen.keep.remove(item, 'deleted');
  assert.deepEqual(await list(jen), ['deleted Gifts']);
  await undo();
  assert.deepEqual(await jen.store.get(acct), was);
  await jen.keep.remove(item, 'archived');
  await (await jen.keep.toDeleted(item))();
  assert.deepEqual(await list(jen), ['archived Gifts']);
  await jen.keep.toDeleted(item); await jen.sync(); await ray.sync();
  assert.deepEqual((await ray.keep.list()).map((e) => [e.state, e.left, e.by]), [['deleted', 30, 'Jen']]);
  await ray.keep.restore(item); await ray.sync(); await jen.sync();
  assert.equal((await jen.named()).Gifts.bank, 20);
  await jen.keep.remove(item, 'deleted'); await jen.sync(); await ray.sync();
  jen.today = ray.today = '2026-12-30';
  assert.equal(await jen.keep.expire(), 0);
  jen.today = ray.today = '2026-12-31';
  assert.deepEqual([await jen.keep.expire(), await ray.keep.expire()], [1, 1]);
  await jen.sync(); await ray.sync(); await jen.sync();
  for (const d of [jen, ray]) { assert.deepEqual(await list(d), []); assert.equal(await d.store.waiting(), 0); }
  assert.equal((await env.DB.prepare('SELECT ct FROM records WHERE id = ?1').bind(acct).first()).ct, null);
});

test('a person is archived only without a phone, never by themselves, and deleted only when nothing names them', async () => {
  const { env, jen } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await child(jen, 'Lyra');
  await jen.sync();
  const can = async (name) => { const r = await person(jen, name); return jen.keep.can('person', r.id); };
  assert.equal((await can('Jen')).archive, false);
  assert.equal((await can('Ray')).archive, false);
  assert.deepEqual(await can('Lyra'), { archive: true, del: true });
  await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [lyra.member], bank: 5 });
  assert.equal((await can('Lyra')).del, false);
  await jen.family.remove(ray.phone.me.phone); await jen.family.refresh();
  assert.equal((await can('Ray')).archive, true);
});

test('archiving a person settles what they own', async () => {
  const { env, jen } = await start(), talia = await child(jen, 'Talia'), lyra = await child(jen, 'Lyra');
  const joint = await jen.money.addTyped({ name: 'Lyra Savings', kind: 'savings', owners: [lyra.member, id(jen)], bank: 50 });
  const own = await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [lyra.member], bank: 5 });
  const both = await jen.money.addTyped({ name: 'Shared', kind: 'cash', owners: [lyra.member, talia.member], bank: 7 });
  await jen.store.sync();
  const item = { kind: 'person', id: lyra.id }, uses = await jen.keep.uses('person', lyra.id), at = (x) => uses.find((r) => r.id === x);
  assert.deepEqual([joint, own, both].map((x) => [at(x).options.map((o) => o.label), at(x).none, at(x).too]), [[['Talia'], true, false], [['Jen', 'Talia'], false, true], [['Jen'], true, false]]);
  const undo = await jen.keep.remove(item, 'archived', [{ ref: at(joint), v: talia.member }, { ref: at(own), v: 'too' }, { ref: at(both), v: 'none' }], [{ kind: 'account', id: own }]);
  let a = await jen.named();
  assert.deepEqual([a['Lyra Savings'].owners, a.Shared.owners, a.Piggy], [[talia.member, id(jen)], [talia.member], undefined]);
  assert.deepEqual((await jen.people.list()).map((p) => p.name), ['Jen', 'Talia']);
  await undo();
  a = await jen.named();
  assert.deepEqual([a['Lyra Savings'].owners, a.Piggy.owners, a.Shared.owners], [[lyra.member, id(jen)], [lyra.member], [lyra.member, talia.member]]);
  await jen.keep.remove(item, 'archived', [{ ref: at(joint), v: talia.member }, { ref: at(both), v: 'none' }], [{ kind: 'account', id: own }]);
  // The account alone asks about its owner; the person brings back what went with them
  assert.deepEqual((await jen.keep.missing('account', own)).map((r) => [r.name, r.options.map((o) => o.label)]), [['Lyra', ['Jen', 'Talia']]]);
  await jen.keep.restore(item);
  assert.ok((await jen.named()).Piggy);
  await jen.store.sync();
  assert.equal(await jen.store.waiting(), 0, 'the server took every change');
  assert.equal((await env.DB.prepare("SELECT COUNT(*) AS n FROM records WHERE kind = 'account' AND key_name = 'money'").first()).n, 0);
});

test('a bank account matched to one here goes on in it, and nothing is saved twice', async () => {
  const { env, jen, banks } = await start(), ray = await add(jen, env, 'adult', 'Ray');
  await jen.bank.connect(banks.token);
  const acct = await jen.bank.add('A1', { name: 'Household', kind: 'checking', owners: [id(jen), id(ray)] });
  const typed = await jen.money.addTyped({ name: 'Old Loan', kind: 'loan', owners: [id(jen)], bank: 15000 });
  const cash = await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen)], bank: 1 });
  await jen.sync(); await ray.sync();
  assert.deepEqual(jen.bank.open(await jen.money.accounts()).map((a) => a.id), [typed]);
  // A new token, and every number is different
  banks.used = false;
  for (const a of banks.accounts) { a.id = 'N' + a.id; a.transactions = a.transactions.map((t) => ({ ...t, id: 'n' + t.id })); }
  banks.accounts[0].transactions.push(banks.tx('n5', -9, 'NEW STORE', 0));
  await jen.bank.connect(banks.token); await jen.sync(); await ray.sync();
  assert.ok(jen.bank.waiting().some((a) => a.id === 'NA1'));
  assert.deepEqual(jen.bank.open(await jen.money.accounts()).map((a) => a.id).sort(), [acct, typed].sort());
  await jen.bank.match('NA1', acct); await jen.bank.match('NA5', typed);
  await jen.sync(); await ray.sync(); await next(env, jen); await ray.sync();
  for (const d of [jen, ray]) {
    const a = await d.named();
    assert.deepEqual([a.Household.bank, a.Household.outs, a.Household.owners.length, a['Old Loan'].bank], [2430.17, 20.5, 2, 14382.4]);
    assert.deepEqual((await d.store.rows('transaction')).map((t) => t.body.line).sort(), ['KROGER 114', 'NEW STORE', 'PAYROLL MAPLE CLINIC', 'SHELL OIL']);
    assert.ok(!d.bank.waiting().some((x) => ['NA1', 'NA5'].includes(x.id)));
    assert.deepEqual([d.bank.feeds(typed), d.bank.feeds(cash), await d.store.waiting()], [true, false, 0]);
  }
});

test('two alike charges on one day stay two', async () => {
  const { env, jen, banks } = await start();
  await jen.bank.connect(banks.token);
  await jen.bank.add('A3', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  banks.accounts[2].transactions = [banks.tx('c1', -4, 'COFFEE', 1)]; await next(env, jen);
  banks.accounts[2].transactions.push(banks.tx('c2', -4, 'COFFEE', 1)); await next(env, jen); await next(env, jen);
  assert.equal((await jen.store.rows('transaction')).length, 2);
});

test('a backup keeps what was archived, and does not offer what was already deleted', async () => {
  const { jen } = await start();
  const one = await jen.money.addTyped({ name: 'One', kind: 'cash', owners: [id(jen)], bank: 1 }), two = await jen.money.addTyped({ name: 'Two', kind: 'cash', owners: [id(jen)], bank: 2 });
  await jen.keep.remove({ kind: 'account', id: one }, 'archived'); await jen.keep.remove({ kind: 'account', id: two }, 'deleted');
  await jen.sync(); await jen.family.refresh();
  const { text } = await jen.backup.make();
  await jen.store.remove(one); await jen.store.remove(two); await jen.sync();
  const got = await jen.backup.open(jen.backup.parse(text));
  assert.deepEqual(got.items.map((r) => r.body.name), ['One']);
  await jen.backup.restore(got, new Set([one]));
  assert.deepEqual(await list(jen), ['archived One']);
});

test('a kid\'s phone can neither archive nor delete an account or a person, and never sees an adult\'s', async () => {
  const { env, jen } = await start(), talia = await add(jen, env, 'kid', 'Talia'), kid = id(talia);
  const piggy = await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [kid], bank: 5 }), own = await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen)], bank: 9 });
  const me = (await jen.store.rows('person')).find((r) => r.body.member === kid).id;
  await jen.keep.remove({ kind: 'account', id: own }, 'archived'); await jen.sync(); await talia.sync();
  assert.deepEqual((await talia.store.rows('account')).map((r) => r.id), [piggy]);
  for (const x of [{ kind: 'account', id: piggy }, { kind: 'person', id: me }]) for (const f of [() => talia.keep.remove(x, 'archived'), () => talia.store.remove(x.id)]) { try { await f(); } catch { /* refused on the phone */ } try { await talia.store.sync(); } catch { /* refused by the server */ } }
  await jen.sync();
  assert.ok((await jen.named()).Piggy);
  assert.equal((await jen.store.get(me)).active !== false, true);
  assert.equal(await talia.keep.expire(), 0);
});

test('a kid\'s screen lists a shared account under the kid, whoever is listed first', async () => {
  await import('../public/js/shared/ui.js'); await import('../public/js/shared/views-accounts.js');
  const people = { j: { id: 'j', name: 'Jen', adult: true }, l: { id: 'l', name: 'Lyra', adult: false } };
  const html = globalThis.CC.views.accounts.screen({ adult: false, person: (x) => people[x], accounts: [{ id: 'a', name: 'Savings', kind: 'savings', owners: ['j', 'l'], after: 5 }] });
  assert.ok(html.includes('data-v="l"') && !html.includes('data-v="j"'));
});

test('people to pick are in the family\'s order, and the newest archived comes first', async () => {
  const { jen } = await start();
  for (const [name, birthday] of [['Bo', '2021-05-09'], ['Lyra', '2014-06-14'], ['Talia', '2015-08-22']]) await jen.people.add({ role: 'kid', name, birthday, color: 'p4' });
  const a = [];
  for (const name of ['Alpha', 'Beta', 'Alps']) a.push(await jen.money.addTyped({ name, kind: 'cash', owners: [id(jen)], bank: 1 }));
  const bo = await person(jen, 'Bo');
  await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [bo.body.member], bank: 5 });
  assert.deepEqual((await jen.keep.uses('person', bo.id))[0].options.map((o) => o.label), ['Jen', 'Lyra', 'Talia']);
  for (const x of a) await jen.keep.remove({ kind: 'account', id: x }, 'archived');
  assert.deepEqual(await list(jen), ['archived Alps', 'archived Beta', 'archived Alpha']);
});
