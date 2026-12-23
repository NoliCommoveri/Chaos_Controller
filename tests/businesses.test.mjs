// Businesses: which charge belongs to which, one list however many phones add to it, names shown everywhere, Kids can
// see as a move to the other key, deleting with a replacement, restoring, backup, and Eating Out nights, on real phones
// against the real Worker. Plan: docs/plan/13-businesses-and-locations.md, docs/sessions/S07d-businesses.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../worker/src/bank.js';
import * as k from '../public/js/core/family-keys.js';
import { matcher } from '../public/js/core/businesses.js';
import { add, start } from './phones.mjs';

const M = globalThis.CC.charges, id = (d) => d.phone.me.member, all = async (...ds) => { for (const d of ds) await d.sync(); };
let n = 0;
const next = async (env, ...ds) => { await check(env, await env.DB.prepare('SELECT * FROM bank_connection').first(), Date.now() + 1000 * ++n); await all(...ds); };
const line = async (d, l) => (await d.tx.list()).find((t) => t.line === l);
const cat = async (d, name) => (await d.tx.categories()).find((c) => c.name === name).id;
const biz = async (d, name) => (await d.businesses.list()).find((b) => b.name === name);
const B = (name, more = {}) => ({ name, words: [name.toUpperCase()], online: [], kids: true, ...more });
const D = '2030-01-10';

async function family() {
  const x = await start(), ray = await add(x.jen, x.env, 'adult', 'Ray'), lyra = await add(x.jen, x.env, 'kid', 'Lyra'), { jen } = x;
  await jen.bank.connect(x.banks.token);
  await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen), id(ray)] });
  await all(jen, ray, lyra);
  return { ...x, ray, lyra, send: async (...lines) => { for (const [l, amount = -10, more = []] of lines) x.banks.accounts[0].transactions.push(x.banks.tx('b' + ++n, amount, l, 0, ...more)); await next(x.env, jen, ray, lyra); } };
}

test('a charge takes the business whose descriptor it contains, the longest when several do', () => {
  const list = [{ id: 'w', words: ['WALMART', 'WM SUPERCENTER'], online: ['WALMART.COM'] }, { id: 's', words: ['SHELL'] }, { id: 'o', words: ['SHELL OIL'] }, { id: 'a', words: ['ACE'] }];
  const of = (...lines) => M.match(list, lines)?.id;
  assert.deepEqual(['WAL-MART #1234', 'WALMART.COM 8009666546', 'POS WM SUPERCENTER #5521 ANYTOWN'].map((l) => of(l)), ['w', 'w', 'w']);
  assert.deepEqual([of('SHELL OIL 5744'), of('SHELL SERVICE'), of('PALACE CAFE'), of('ACE HARDWARE'), of('KROGER')], ['o', 's', undefined, 'a', undefined]);
  assert.equal(of('CARD 8812', 'SHELL OIL 57'), 'o', 'by any wording it has had');
  assert.equal(M.match([{ id: 'b', words: ['TARGET'] }, { id: 'a', words: ['TARGET'] }], ['TARGET 1']).id, 'a', 'the same on every phone');
  assert.equal(M.tooShort(M.descriptors('walmart, wm')), 'WM');
  // One in use comes before an archived one, whatever their descriptors
  const rows = [{ id: '1', body: { active: false, words: ['TARGET STORE'] } }, { id: '2', body: { words: ['TARGET'] } }, { id: '3', body: { active: false, gone: { state: 'deleted' }, words: ['COSTCO'] } }], m = matcher(rows);
  assert.deepEqual([m(['TARGET STORE 9']), m(['COSTCO 1'])], ['2', undefined]);
});

test('charges show their business and its category; a new descriptor, a name and a category reach earlier ones', async () => {
  const { jen, ray, lyra, send } = await family();
  await send(['WAL-MART #1234'], ['WALMART.COM 800'], ['WM SUPERCENTER 5']);
  const undo = await jen.businesses.add(B('Walmart', { category: await cat(jen, 'Shopping') })); await all(jen, ray, lyra);
  for (const d of [jen, ray]) assert.deepEqual([(await line(d, 'WAL-MART #1234')).name, (await line(d, 'WALMART.COM 800')).name, (await line(d, 'WM SUPERCENTER 5')).name, (await line(d, 'WAL-MART #1234')).cat], ['Walmart', 'Walmart', 'WM SUPERCENTER 5', 'Shopping']);
  assert.deepEqual([await jen.tx.settle(), await ray.tx.settle()], [0, 0], 'nothing left to do');
  const w = await biz(jen, 'Walmart');
  await jen.businesses.change(w.id, { ...w, name: 'Walmart Stores', words: ['WALMART', 'WM SUPERCENTER'], category: await cat(jen, 'Gas') }); await all(jen, ray);
  assert.deepEqual(await Promise.all(['WAL-MART #1234', 'WM SUPERCENTER 5'].map(async (l) => { const t = await line(ray, l); return [t.name, t.cat]; })), [['Walmart Stores', 'Gas'], ['Walmart Stores', 'Gas']]);
  // An adult's pick on the charge wins
  await ray.tx.pick((await line(ray, 'WAL-MART #1234')).id, { category: await cat(ray, 'Dining'), similar: false });
  assert.equal((await line(ray, 'WAL-MART #1234')).cat, 'Dining');
  await undo();
  assert.deepEqual([(await line(jen, 'WALMART.COM 800')).name, (await jen.businesses.list()).length], ['WALMART.COM 800', 0]);
});

test('a pending charge keeps its business when it posts under other wording', async () => {
  const { env, jen, ray, banks } = await family(), [a1] = banks.accounts;
  await jen.businesses.add(B('Shell', { words: ['SHELL OIL'] })); await all(jen, ray);
  assert.equal((await line(jen, 'SHELL OIL')).name, 'Shell');
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p1'), banks.tx('t3', -20.5, 'AUTHORIZED 8812', 0)];
  await next(env, ray, jen);
  for (const d of [jen, ray]) assert.equal((await line(d, 'AUTHORIZED 8812')).name, 'Shell');
});

test('two phones adding the same one save one, even when they differ on who sees it', async () => {
  const { jen, ray, lyra } = await family();
  await jen.businesses.add(B('Taco Bell', { phone: '555-0100' })); await ray.businesses.add(B("TACO-BELL", { kids: false, web: 'tacobell.com', words: ['TACO BELL'] }));
  await all(jen, ray, jen, ray, lyra);
  const [a, b, c] = [await jen.businesses.list(), await ray.businesses.list(), await lyra.businesses.list()];
  assert.equal(a.length, 1); assert.deepEqual(a, b); assert.deepEqual(a, c);
  assert.deepEqual([await jen.store.waiting(), await ray.store.waiting()], [0, 0]);
});

test('Kids can see off takes it and its history off a kid\'s phone; their charge shows the bank\'s wording', async () => {
  const { env, jen, lyra, ray, banks } = await family(), [, , , a4] = banks.accounts;
  await jen.bank.add('A4', { name: 'Lyra Savings', kind: 'savings', owners: [id(lyra)] });
  a4.transactions.push(banks.tx('k1', -9, 'MAPLE CLINIC 12', 1)); await next(env, jen, ray, lyra);
  await jen.businesses.add(B('Maple Family', { words: ['MAPLE CLINIC'] })); await all(jen, lyra);
  assert.equal((await line(lyra, 'MAPLE CLINIC 12')).name, 'Maple Family');
  const m = await biz(jen, 'Maple Family'), undo = await jen.businesses.change(m.id, { ...m, kids: false, phone: '555-0101' }); await all(jen, ray, lyra);
  const t = await line(lyra, 'MAPLE CLINIC 12');
  assert.deepEqual([t.name, t.business, (await lyra.businesses.list()).length, (await lyra.db.all('records')).filter((r) => r.kind === 'business').length], ['MAPLE CLINIC 12', undefined, 0, 0]);
  await assert.rejects(lyra.api(`/api/history?id=${m.id}`), (e) => e.code === 'not_found');
  assert.deepEqual([(await biz(ray, 'Maple Family')).phone, (await biz(ray, 'Maple Family')).kids], ['555-0101', false]);
  const { versions } = await ray.api(`/api/history?id=${m.id}`);
  assert.equal((await k.openRecord(ray.phone.rings, versions[0])).name, 'Maple Family');
  await undo(); await all(jen, lyra);
  assert.deepEqual([(await line(lyra, 'MAPLE CLINIC 12')).name, (await biz(lyra, 'Maple Family')).phone], ['Maple Family', undefined]);
  await assert.rejects(lyra.store.move(async () => [{ id: m.id, key: 'money', owners: [], body: { name: 'x' } }]), 'a kid can\'t move one');
  await jen.store.put('category', 'kidsMoney', { v: 1, name: 'X' }, { id: 'cat-x-000000' }); await jen.sync();
  await assert.rejects(jen.store.move(async () => [{ id: 'cat-x-000000', key: 'money', owners: [], body: {} }]), (e) => e.code === 'bad_request', 'nothing else moves this way');
  await assert.rejects(jen.store.move(async () => [{ id: m.id, key: 'family', owners: [], body: {} }]), (e) => e.code === 'bad_request');
});

test('deleting one gives its charges and nights to another; restored, it takes its own charges back', async () => {
  const { jen, ray, lyra, send } = await family();
  await jen.businesses.add(B('Taco Bell')); await jen.businesses.add(B('Tacobell Inc', { words: ['TB ONLINE'] }));
  await send(['TB ONLINE 4'], ['TACO BELL 3']);
  const [a, b] = [await biz(jen, 'Taco Bell'), await biz(jen, 'Tacobell Inc')];
  await jen.dinner.set(D, { out: '', business: b.id }); await all(jen, ray, lyra);
  assert.deepEqual(await jen.businesses.links(b.id), [['Transactions', 1], ['Dinners', 1]]);
  assert.deepEqual((await jen.keep.uses('business', b.id)).map((r) => [r.what, r.none, r.options.map((o) => o.label)]), [['Eating Out', true, ['Taco Bell']]]);
  const go = async () => { const un = await jen.businesses.merge(b.id, a.id), back = await jen.keep.remove({ kind: 'business', id: b.id }, 'deleted'); await jen.businesses.after(); return async () => { await back(); await un(); await jen.businesses.after(); }; };
  const was = async () => [await jen.businesses.list(), (await jen.tx.list()).map((t) => t.name), (await jen.dinner.load()).nights], before = await was();
  await (await go())();
  assert.deepEqual(await was(), before, 'undone');
  await go(); await all(jen, ray, lyra);
  for (const d of [jen, ray]) assert.deepEqual([(await line(d, 'TB ONLINE 4')).name, (await d.dinner.load()).nights[D].place, (await d.businesses.list()).map((x) => [x.name, x.words])], ['Taco Bell', 'Taco Bell', [['Taco Bell', ['TACO BELL', 'TB ONLINE']]]]);
  assert.deepEqual((await ray.keep.list()).map((e) => [e.name, e.state]), [['Tacobell Inc', 'deleted']]);
  await ray.keep.restore({ kind: 'business', id: b.id }); await ray.businesses.after(); await all(ray, jen);
  assert.deepEqual([(await line(jen, 'TB ONLINE 4')).name, (await line(jen, 'TACO BELL 3')).name, (await biz(jen, 'Taco Bell')).words], ['Tacobell Inc', 'Taco Bell', ['TACO BELL']]);
});

test('archived: charges keep it, coming nights are settled; a category in use by one is only archived', async () => {
  const { jen, ray, send } = await family(), dining = await cat(jen, 'Dining');
  await jen.tx.saveCategory({ name: 'Snacks', group: 'spending', icon: 'coin' });
  const snacks = await cat(jen, 'Snacks');
  await jen.businesses.add(B('QuikTrip', { category: snacks })); await send(['QUIKTRIP 9']);
  const q = await biz(jen, 'QuikTrip');
  await jen.dinner.set(D, { out: '', business: q.id });
  assert.deepEqual(await jen.keep.can('category', snacks), { archive: true, del: false });
  const [ref] = await jen.keep.uses('category', snacks);
  assert.deepEqual([ref.name, ref.what], ['QuikTrip', 'Category']);
  const undo = await jen.keep.remove({ kind: 'category', id: snacks }, 'archived', [{ ref, v: dining }]);
  assert.equal((await line(jen, 'QUIKTRIP 9')).cat, 'Dining');
  await undo();
  assert.equal((await line(jen, 'QUIKTRIP 9')).cat, 'Snacks');
  await jen.keep.remove({ kind: 'business', id: q.id }, 'archived', (await jen.keep.uses('business', q.id)).map((r) => ({ ref: r, v: 'none' }))); await jen.businesses.after(); await all(jen, ray);
  assert.deepEqual([(await line(ray, 'QUIKTRIP 9')).name, (await ray.businesses.list()).length, (await ray.dinner.load()).nights[D].place], ['QuikTrip', 0, '']);
});

test('Eating Out: a typed place on the list later names the business, on every phone and under its new name', async () => {
  const { jen, ray, lyra } = await family(), night = async (d, on = D) => { const x = (await d.dinner.load()).nights[on]; return [x.out, x.place, x.business]; };
  await lyra.dinner.set(D, { out: 'olive garden' }); await jen.dinner.set('2026-01-05', { out: 'Olive Garden' }); await all(lyra, jen);
  assert.deepEqual(await night(jen), [true, 'olive garden', null]);
  await jen.businesses.add(B('Olive Garden')); await all(jen, ray, lyra);
  const o = await biz(jen, 'Olive Garden');
  for (const d of [jen, ray, lyra]) for (const on of [D, '2026-01-05']) assert.deepEqual(await night(d, on), [true, 'Olive Garden', o.id]);
  await jen.businesses.change(o.id, { ...o, name: 'The Olive Garden' }); await all(jen, lyra);
  assert.deepEqual(await night(lyra), [true, 'The Olive Garden', o.id]);
  assert.ok(await lyra.dinner.set(D, { out: 'Home of Pie' }), 'still theirs to change');
  assert.deepEqual(await night(lyra), [true, 'Home of Pie', null]);
  // One the kids can't see isn't named for them
  await jen.businesses.add(B('Total Wine', { kids: false })); await ray.dinner.set('2030-01-11', { out: 'Total Wine' }); await all(jen, ray, jen, lyra);
  assert.deepEqual(await night(lyra, '2030-01-11'), [true, 'Total Wine', null]);
});

test('one typed in names a business, and a backup brings one back with its charges', async () => {
  const { jen, lyra, send } = await family();
  await jen.businesses.add(B('Lakeside Books')); await send(['LAKESIDE BOOKS 1']);
  const l = await biz(jen, 'Lakeside Books'), jar = await jen.money.addTyped({ name: 'Jar', kind: 'cash', owners: [id(lyra)], bank: 50 }); await all(jen, lyra);
  await lyra.tx.add({ business: l.id, kind: 'spending', amount: -5, date: '2026-12-20', account: jar, category: null }); await all(lyra, jen);
  assert.deepEqual((await jen.tx.list()).filter((t) => t.typed).map((t) => [t.name, t.business]), [['Lakeside Books', l.id]]);
  const { text } = await jen.backup.make();
  await jen.store.remove(l.id); await jen.businesses.after(); await jen.sync();
  assert.equal((await line(jen, 'LAKESIDE BOOKS 1')).name, 'LAKESIDE BOOKS 1');
  const got = await jen.backup.open(jen.backup.parse(text));
  assert.deepEqual(got.items.map((r) => [r.kind, r.body.name]), [['business', 'Lakeside Books']]);
  await jen.backup.restore(got, new Set([l.id])); await jen.sync();
  assert.deepEqual([(await line(jen, 'LAKESIDE BOOKS 1')).name, (await biz(jen, 'Lakeside Books')).kids], ['Lakeside Books', true]);
});
