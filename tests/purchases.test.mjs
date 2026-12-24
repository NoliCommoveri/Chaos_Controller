// Purchases logged before the bank sends them: counted once before, during and after they're paired, which charge each
// takes, what adults look over, and what a kid's phone does, on real phones against the real Worker.
// Plan: docs/plan/03-money.md (Purchases logged before the bank sends them)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../worker/src/bank.js';
import { localDay } from '../public/js/core/people.js';
import { add, start } from './phones.mjs';
for (const f of ['ui', 'views-home']) await import(`../public/js/shared/${f}.js`);

const P = globalThis.CC.purchases, H = globalThis.CC.views.home, id = (d) => d.phone.me.member;
const day = (ago) => localDay(Date.now() - ago * 864e5);
let n = 0;
const next = async (env, ...ds) => { await check(env, await env.DB.prepare('SELECT * FROM bank_connection').first(), Date.now() + 1000 * ++n); for (const d of ds) await d.sync(); };
const p = (id, date, amount, more) => ({ id, account: 'a', date, amount, logged: true, business: 'b', ...more });
const c = (id, date, amount, more) => ({ id, account: 'a', date, amount, bank: true, business: 'b', line: 'STORE 12', ...more });
const found = (...items) => Object.fromEntries(P.find(items));

test('a charge pairs with the same business, within $1, from the day of the purchase to 3 days later', () => {
  const at = '2026-12-30';
  for (const [charge, want] of [[c('c', at, -20), 1], [c('c', at, -21), 1], [c('c', at, -19), 1], [c('c', at, -21.01), 0], [c('c', '2027-01-02', -20), 1], [c('c', '2027-01-03', -20), 0], [c('c', '2026-12-29', -20), 0],
    [c('c', at, -20, { business: 'other' }), 0], [c('c', at, -20, { account: 'z' }), 0], [c('c', at, 20), 0]]) assert.deepEqual(found(p('p', at, -20), charge), want ? { p: 'c' } : {}, JSON.stringify(charge));
  assert.deepEqual(found(p('p', at, -20, { business: undefined, name: "Joe's Pizza" }), c('c', at, -20, { business: undefined, line: 'SQ *JOES PIZZA 0412' })), { p: 'c' }, 'not on the list: by its name');
  assert.deepEqual(found(p('p', at, -20, { logged: false }), c('c', at, -20)), {});
});

test('two purchases at one business on one day take the closest charge each, and no charge is taken twice', () => {
  const at = '2026-12-10';
  assert.deepEqual(found(p('p1', at, -20), p('p2', at, -20.5), c('c1', at, -20.5), c('c2', at, -20)), { p1: 'c2', p2: 'c1' });
  assert.deepEqual(found(p('p1', at, -20), p('p2', at, -20), c('c1', at, -20)), { p1: 'c1' });
  assert.deepEqual([...P.pairs([p('p2', at, -20, { charge: 'c1' }), p('p1', at, -20, { charge: 'c1' }), c('c1', at, -20)])], [['p1', 'c1']], 'two phones pairing at once agree');
  assert.deepEqual([...P.pairs([p('p1', at, -20, { charge: 'x' }), c('c1', at, -20, { from: 'x' })])], [['p1', 'c1']], 'the posted one takes over from the pending one');
  assert.deepEqual(found(p('p1', at, -20, { apart: ['x'] }), c('c1', at, -20, { from: 'x' })), {}, 'said not to be the pending one, nor the posted one');
});

test('a charge further off is possible; one with none is unmatched once the bank data is from a later day', () => {
  const at = '2026-12-10', r = (asOf, ...items) => P.review(items, () => asOf);
  assert.deepEqual(r(at, p('p', at, -32), c('c', '2026-12-11', -38.5)), { possible: [{ id: 'p', charge: 'c' }], unmatched: [] });
  assert.deepEqual(r(at, p('p', at, -32)), { possible: [], unmatched: [] }, 'the same day');
  assert.deepEqual(r(undefined, p('p', at, -32)), { possible: [], unmatched: [] }, 'an account the banks send nothing for');
  assert.deepEqual(r('2026-12-11', p('p', at, -32)), { possible: [], unmatched: ['p'] });
  assert.deepEqual(r('2026-12-11', p('p', at, -32, { kept: true })), { possible: [], unmatched: [] });
  assert.deepEqual(r('2026-12-11', p('p', at, -32, { apart: ['c'] }), c('c', at, -38.5)), { possible: [], unmatched: ['p'] });
});

async function family() {
  const x = await start(), ray = await add(x.jen, x.env, 'adult', 'Ray'), lyra = await add(x.jen, x.env, 'kid', 'Lyra');
  await x.jen.bank.connect(x.banks.token);
  x.joint = await x.jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(x.jen), id(ray)] });
  x.card = await x.jen.bank.add('A2', { name: 'Card', kind: 'card', owners: [id(x.jen)] });
  x.kids = await x.jen.bank.add('A4', { name: 'Kids Savings', kind: 'savings', owners: [id(lyra), id(x.jen)] });
  await x.jen.businesses.add({ name: 'Target', words: ['TARGET'], online: [], kids: true });
  x.target = (await x.jen.businesses.list())[0].id;
  x.a1 = x.banks.accounts[0]; x.dining = (await x.jen.tx.categories()).find((k) => k.name === 'Dining').id;
  for (const d of [x.jen, ray, lyra]) await d.sync();
  x.buy = (d, account, amount, ago = 0, more = {}) => d.tx.add({ business: x.target, kind: 'spending', amount, date: day(ago), account, category: x.dining, ...more });
  return { ...x, ray, lyra };
}
const after = async (d, name) => (await d.named())[name].after;
const rows = async (d) => (await d.tx.list()).filter((t) => t.logged || t.purchase || /TARGET/.test(t.line ?? ''));
const asOf = (d) => { const m = new Map(d.bank.dates().filter((x) => x.account && x.at).map((x) => [x.account, localDay(x.at)])); return (a) => m.get(a); };

test('counted once before, while pending and after posting, on every adult\'s phone', async () => {
  const { env, jen, ray, joint, a1, banks, buy } = await family(), before = await after(jen, 'Checking');
  await buy(jen, joint, -30); await jen.sync(); await ray.sync();
  for (const d of [jen, ray]) assert.equal(await after(d, 'Checking'), before - 30);
  assert.equal((await jen.named()).Checking.logged, 30);
  // The line on Household Balance takes it off too
  const past = H.past(jen.money.counted(await jen.money.accounts()), await jen.tx.list(), day(0));
  assert.equal(Math.round((past.trend.at(-1) - past.trend.at(-2)) * 100), -5050, 'with the pending $20.50');
  a1.transactions.push(banks.tx('p9', -30, 'TARGET 0012', 0, true)); await next(env, jen, ray, jen);
  for (const d of [jen, ray]) { const [t, ...rest] = await rows(d); assert.deepEqual([rest.length, t.pending, t.name, t.cat, t.amount, t.purchase.amount], [0, true, 'Target', 'Dining', -30, -30]); assert.equal(await after(d, 'Checking'), before - 30); }
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p9'), banks.tx('t9', -30, 'POS TARGET 0012 DAYTON OH', 0)]; a1.balance = String(before + 20.5 - 30);
  await next(env, ray, jen, ray);
  for (const d of [jen, ray]) { const [t, ...rest] = await rows(d); assert.deepEqual([rest.length, t.pending, t.purchase?.amount], [0, false, -30]); assert.equal(await after(d, 'Checking'), Math.round((before - 30) * 100) / 100); }
  assert.deepEqual(await jen.businesses.links((await rows(jen))[0].business), [['Transactions', 1]]);
});

test('a card\'s amount owed goes up; a balance that already includes pending charges still counts a logged one', async () => {
  const { jen, joint, card, buy } = await family(), owed = await after(jen, 'Card'), a = (await jen.named()).Checking;
  await buy(jen, card, -10); assert.equal(Math.round((await after(jen, 'Card') - owed) * 100), 1000);
  await jen.money.change(joint, { owners: a.owners, netted: true });
  const was = await after(jen, 'Checking'); await buy(jen, joint, -10);
  assert.equal(Math.round((await after(jen, 'Checking') - was) * 100), -1000);
});

test('one the bank sent before it was typed pairs right away; changed, archived or deleted, the balance follows', async () => {
  const { env, jen, joint, a1, banks, buy } = await family();
  a1.transactions.push(banks.tx('t9', -30, 'TARGET 0012', 0)); await next(env, jen);
  const before = await after(jen, 'Checking');
  await buy(jen, joint, -30.4); assert.equal(await after(jen, 'Checking'), before); assert.equal((await rows(jen)).length, 1);
  const one = await buy(jen, joint, -12); assert.equal(Math.round((await after(jen, 'Checking') - before) * 100), -1200);
  await jen.tx.change(one, { business: undefined, name: 'Lunch', kind: 'spending', amount: -15, date: day(0), account: joint, category: null });
  assert.equal(Math.round((await after(jen, 'Checking') - before) * 100), -1500);
  const undo = await jen.keep.remove({ kind: 'transaction', id: one, name: 'Lunch' }, 'deleted', [], []);
  assert.equal(await after(jen, 'Checking'), before);
  if (typeof undo === 'function') { await undo(); assert.equal(Math.round((await after(jen, 'Checking') - before) * 100), -1500); }
});

test('older typed transactions, other kinds, and accounts with a typed balance leave balances alone', async () => {
  const { jen, joint, buy } = await family(), before = await after(jen, 'Checking'), owners = [id(jen)];
  const old = await jen.store.put('transaction', 'money', { v: 1, source: 'typed', active: true, name: 'Old', kind: 'spending', amount: -5000, date: day(0), account: joint }, { owners: (await jen.store.rows('account')).find((a) => a.id === joint).owners });
  await buy(jen, joint, 20, 0, { kind: 'income' });
  const own = await jen.money.addTyped({ name: 'Own', kind: 'checking', owners, bank: 100 }); await buy(jen, own, -20);
  assert.deepEqual([await after(jen, 'Checking'), await after(jen, 'Own')], [before, 100]);
  await jen.tx.change(old, { name: 'Old', kind: 'spending', amount: -60, date: day(0), account: joint, category: null });
  assert.equal(await after(jen, 'Checking'), before, 'nor once changed');
});

test('old bank data raises no flag; newer data does; an answer holds on both phones and can be undone', async () => {
  const { env, jen, ray, joint, a1, banks, buy } = await family(), at = (ago) => { a1['balance-date'] = Math.floor((Date.now() - ago * 864e5) / 1000); };
  at(2); const one = await buy(jen, joint, -32, 2); await next(env, jen, ray);
  assert.deepEqual((await jen.tx.purchases.review(asOf(jen))).unmatched, []);
  at(0); await next(env, jen, ray);
  for (const d of [jen, ray]) assert.deepEqual((await d.tx.purchases.review(asOf(d))).unmatched, [one]);
  const back = await jen.tx.purchases.keep(one); assert.deepEqual((await jen.tx.purchases.review(asOf(jen))).unmatched, []);
  await back(); assert.deepEqual((await jen.tx.purchases.review(asOf(jen))).unmatched, [one]);
  // A tip: offered, declined, then chosen by hand
  a1.transactions.push(banks.tx('t9', -38.5, 'TARGET 0012', 1)); await next(env, jen, ray, jen);
  const r = await ray.tx.purchases.review(asOf(ray)), charge = r.possible[0].charge;
  assert.deepEqual([r.possible[0].id, r.unmatched], [one, []]);
  await ray.tx.purchases.part(one, charge); await ray.sync(); await jen.sync();
  assert.deepEqual(await jen.tx.purchases.review(asOf(jen)), { possible: [], unmatched: [one] });
  assert.deepEqual((await jen.tx.purchases.choices(one))[0], charge);
  await jen.tx.purchases.match(one, charge); await jen.sync(); await ray.sync();
  const [t, ...rest] = await rows(ray); assert.deepEqual([rest.length, t.amount, t.purchase.amount], [0, -38.5, -32]);
  await ray.tx.purchases.part(one, t.id); await ray.sync(); await jen.sync();
  assert.equal((await rows(jen)).length, 2, 'separated, and not paired again by itself');
});

test('two phones pairing at once leave one pair, and a split follows the charge', async () => {
  const { env, jen, ray, joint, a1, banks, buy, dining, target } = await family();
  const gas = (await jen.tx.categories()).find((k) => k.name === 'Gas').id;
  await buy(jen, joint, -30, 0, { parts: [{ category: dining, amount: 10 }, { category: gas, amount: 20 }] }); await buy(ray, joint, -30);
  a1.transactions.push(banks.tx('t9', -30.5, 'TARGET 0012', 0));
  await next(env); await Promise.all([jen.sync(), ray.sync()]); for (const d of [jen, ray, jen, ray]) await d.sync();
  const [a, b] = [await rows(jen), await rows(ray)];
  assert.deepEqual(a.map((t) => [t.id, t.purchase?.id]).sort(), b.map((t) => [t.id, t.purchase?.id]).sort());
  assert.equal(a.length, 2);
  assert.ok(target);
  const paired = a.find((t) => t.purchase);
  if (paired.parts) assert.deepEqual(paired.parts.map((x) => x.amount), [10, 20.5]);
});

test('a kid\'s purchase lowers their balance at once, and an adult\'s phone pairs it', async () => {
  const { env, jen, lyra, kids, banks, buy } = await family(), before = await after(lyra, 'Kids Savings'), a4 = banks.accounts.find((a) => a.id === 'A4');
  await buy(lyra, kids, -8); assert.equal(await after(lyra, 'Kids Savings'), before - 8);
  a4.transactions.push(banks.tx('t10', -8, 'TARGET 0012', 0)); a4.balance = String(before - 8);
  await lyra.sync(); await next(env, jen, lyra);
  assert.equal(await after(lyra, 'Kids Savings'), before - 8);
  const [t, ...rest] = await rows(lyra); assert.deepEqual([rest.length, t.purchase.amount], [0, -8]);
  assert.equal(await lyra.tx.purchases.pair(), 0);
});
