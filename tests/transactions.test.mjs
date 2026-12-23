// Transactions: categories from the bank's wording and from what adults picked, pending charges that post under new
// wording, transfers and money between an adult and a kid, and ones typed in, on real phones against the real Worker.
// Plan: docs/plan/03-money.md (Transactions), docs/sessions/S07c-transactions.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALIKE, CATEGORIES, became, clear, kindFor, learned, similar } from '../public/js/core/categorize.js';
import { check } from '../worker/src/bank.js';
import { split } from '../public/js/core/transactions.js';
import { add, start } from './phones.mjs';

const id = (d) => d.phone.me.member;
let n = 0;
const next = async (env, ...ds) => { await check(env, await env.DB.prepare('SELECT * FROM bank_connection').first(), Date.now() + 1000 * ++n); for (const d of ds) await d.sync(); };
const by = async (d) => Object.fromEntries((await d.tx.list()).map((t) => [t.name, t]));
const cat = async (d, name) => (await d.tx.categories()).find((c) => c.name === name).id;
const cash = (d, account, amount, more = {}) => d.tx.add({ name: 'Cash', kind: amount < 0 ? 'spending' : 'income', amount, date: '2026-12-20', account, category: null, ...more });

test('charge lines from one place match, and different ones do not', () => {
  for (const [a, b] of [['WM SUPERC', 'WM SUPERCENTER #1234 ANYTOWN OH'], ['WAL-MART #1234', 'WALMART 5521'], ['KROGER 114', 'KROGER #220 CINCINNATI OH'], ['SQ *JOES PIZZA', 'JOES PIZZA 0412 DAYTON OH'],
    ['POS DEBIT SHELL OIL 5744', 'SHELL OIL ANYTOWN OH'], ['TST* TACO BELL', 'TACO BELL 0333'], ["SAM'S CLUB", 'SAMSCLUB #6512'], ['PENDING - NETFLIX', 'NETFLIX.COM'], ['AMAZON MKTPL*2K3', 'AMAZON MKTPLACE PMTS'],
    ["MCDONALD'S F1234", 'MCDONALDS 88'], ['7-ELEVEN 332', '7-ELEVEN 9'], ['76', '76'], ['PURCHASE 12/18 CITY WATER', 'CITY WATER']]) assert.ok(similar(a, b) >= ALIKE && similar(b, a) >= ALIKE, `${a} | ${b}`);
  for (const [a, b] of [['AMAZON PRIME*22', 'AMAZON MKTPL*2K3'], ['AMAZON.COM', 'AMAZON PRIME'], ['SHELL OIL 55', 'MARATHON PETRO 21'], ['COSTCO GAS #1', 'COSTCO WHSE #1'], ['PAYMENT THANK YOU', 'ONLINE PAYMENT'],
    ['CITY OF ANYTOWN WATER', 'CITY OF ANYTOWN TRASH'], ['ZELLE TO JOHN SMITH', 'ZELLE TO JANE DOE'], ['CHECK 1001', 'CHECK 1002'], ['CAPITAL ONE MOBILE PMT', 'CAPITAL GRILLE'], ['', 'KROGER']]) assert.ok(similar(a, b) < ALIKE && similar(b, a) < ALIKE, `${a} | ${b}`);
});

test('the clear ones are recognized, and nothing else is guessed', () => {
  for (const [line, amount, kind, want] of [['PAYROLL MAPLE CLINIC', 1, 'checking', 'Direct Deposit'], ['MAPLE CLINIC DIRECT DEP', 1, 'checking', 'Direct Deposit'], ['MONTHLY MAINTENANCE FEE', -1, 'checking', 'Fees & Interest'],
    ['INTEREST PAID', 1, 'savings', 'Fees & Interest'], ['PAYMENT THANK YOU', 1, 'card', 'Card Payment'], ['CARDMEMBER SERV WEB PYMT', -1, 'checking', 'Card Payment'], ['CAPITAL ONE MOBILE PMT', -1, 'checking', 'Card Payment'],
    ['CORNERSTONE MTG PAYMENT', -1, 'checking', 'Loan Payment'], ['PAYMENT RECEIVED', 1, 'loan', 'Loan Payment'], ['TRANSFER TO SAV X123', -1, 'checking', 'Transfer'], ['ATM WITHDRAWAL 5TH ST', -1, 'checking', 'Transfer'],
    ['MOBILE DEPOSIT', 1, 'checking', 'Deposit'], ['KROGER 114', -1, 'checking', null], ['COFFEE HOUSE', -1, 'card', null], ['ZELLE TRANSFER TO JOHN', -1, 'checking', null], ['AMAZON.COM', 1, 'card', null]]) assert.equal(clear({ line, amount, kind }), want, line);
});

test('the closest wording wins, the newest of two alike, and a refund never follows its charge', () => {
  const pick = (line, category, at, amount = -1) => ({ lines: [line], amount, category, at });
  const picks = [pick('COSTCO GAS #1', 'gas', 1), pick('COSTCO WHSE #1', 'shop', 2), pick('KROGER 1', 'a', 3), pick('KROGER 2', 'b', 4), pick('KROGER 3', 'c', 1)];
  assert.equal(learned(picks, { line: 'COSTCO GAS #88', amount: -9 }), 'gas');
  assert.equal(learned(picks, { line: 'KROGER 114', amount: -9 }), 'b');
  assert.equal(learned(picks, { line: 'KROGER 114', amount: 9 }), null);
  assert.equal(learned(picks, { line: 'SPEEDWAY', amount: -9 }), null);
});

test('a posted charge finds its pending one through a new wording, a new amount or both', () => {
  const g = (i, line, amount, pick, date = '2026-12-10') => ({ id: i, line, amount, date, pick: pick && [{ category: pick }] }), f = (i, line, amount, date = '2026-12-11') => ({ id: i, line, amount, date });
  const got = (a, b) => Object.fromEntries([...became(a, b)].map(([x, y]) => [x, y.id]));
  assert.deepEqual(got([g('p', 'AUTH 8841', -2000)], [f('x', 'JOES PIZZA', -2000)]), { x: 'p' }, 'the amount');
  assert.deepEqual(got([g('p', 'SQ *JOES PIZZA', -2000)], [f('x', 'JOES PIZZA 0412 DAYTON OH', -2400)]), { x: 'p' }, 'a tip');
  assert.deepEqual(got([g('p', 'SHELL OIL', -100)], [f('x', 'SHELL OIL 5744', -4210)]), { x: 'p' }, 'a gas hold');
  assert.deepEqual(got([g('p', 'KROGER', -2000)], [f('x', 'SPEEDWAY', -2100)]), {});
  assert.deepEqual(got([g('p', 'KROGER', -2000)], [f('x', 'KROGER', 2000)]), {}, 'a refund');
  assert.deepEqual(got([g('p', 'KROGER', -2000)], [f('x', 'KROGER', -2000, '2026-12-20')]), {}, 'too late');
  assert.deepEqual(got([g('p', 'KROGER', -2000), g('q', 'KROGER', -3000)], [f('x', 'KROGER 1', -3000), f('y', 'KROGER 1', -2000)]), { x: 'q', y: 'p' });
  assert.deepEqual(got([g('p', 'AUTH 1', -500, 'a'), g('q', 'AUTH 2', -500, 'b')], [f('x', 'STORE', -500)]), {}, 'two alike with different categories');
  assert.deepEqual(got([g('p', 'AUTH 1', -500, 'a'), g('q', 'AUTH 2', -500, 'a')], [f('x', 'STORE', -500)]), { x: 'p' });
});

async function family() {
  const x = await start(), ray = await add(x.jen, x.env, 'adult', 'Ray'), lyra = await add(x.jen, x.env, 'kid', 'Lyra');
  await x.jen.bank.connect(x.banks.token);
  x.joint = await x.jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(x.jen), id(ray)] });
  await x.jen.sync(); await ray.sync(); await lyra.sync();
  return { ...x, ray, lyra };
}

test('one list of categories, however many phones start it; bank charges arrive with theirs', async () => {
  const { jen, ray, lyra } = await family();
  for (const d of [jen, ray, lyra]) assert.deepEqual((await d.tx.categories()).map((c) => [c.name, c.group, c.icon]), CATEGORIES);
  const t = await by(ray);
  assert.deepEqual(['KROGER 114', 'PAYROLL MAPLE CLINIC', 'SHELL OIL'].map((k) => [t[k].cat, t[k].kind, t[k].amount]), [['Other', 'spending', -54.2], ['Direct Deposit', 'income', 1450], ['Other', 'spending', -20.5]]);
  assert.deepEqual(await by(lyra), {}, 'an adult\'s transactions never reach a kid\'s phone');
  assert.deepEqual([await jen.tx.settle(), await ray.tx.settle(), await lyra.tx.settle()], [0, 0, 0], 'nothing left to do');
});

test('a category picked while pending stays when it posts with other wording and amount, and is used from then on', async () => {
  const { env, jen, ray, banks } = await family(), [a1] = banks.accounts;
  const gas = await cat(jen, 'Gas'), undo = await jen.tx.pick((await by(jen))['SHELL OIL'].id, { category: await cat(jen, 'Dining') });
  await undo();
  assert.equal((await by(jen))['SHELL OIL'].cat, 'Other');
  await jen.tx.pick((await by(jen))['SHELL OIL'].id, { category: gas }); await jen.sync(); await ray.sync();
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p1'), banks.tx('t3', -41.1, 'POS PURCHASE SHELL OIL 5744 DAYTON OH', 0)];
  await next(env, ray, jen, ray);
  for (const d of [jen, ray]) { const t = await by(d); assert.equal(t['POS PURCHASE SHELL OIL 5744 DAYTON OH'].cat, 'Gas'); assert.equal(t['SHELL OIL'], undefined); assert.equal(Object.keys(t).length, 3); }
  a1.transactions.push(banks.tx('p2', -1, 'SHELL OIL', 0, true), banks.tx('t4', -30, 'SHELL OIL 999 TROY OH', 0));
  await next(env, jen, ray);
  assert.deepEqual([(await by(ray))['SHELL OIL'].cat, (await by(ray))['SHELL OIL 999 TROY OH'].cat], ['Gas', 'Gas']);
  // A correction is used for later ones and leaves earlier ones as they were
  await jen.tx.pick((await by(jen))['SHELL OIL 999 TROY OH'].id, { category: await cat(jen, 'Shopping') }); await jen.sync();
  a1.transactions.push(banks.tx('t5', -12, 'SHELL OIL 1', 0));
  await next(env, jen);
  assert.deepEqual([(await by(jen))['SHELL OIL 1'].cat, (await by(jen))['SHELL OIL'].cat], ['Shopping', 'Gas']);
});

test('a category for one charge only stays on it, through posting, and is never used for the next', async () => {
  const { env, jen, ray, banks } = await family(), [a1] = banks.accounts, C = async (n) => cat(jen, n);
  await jen.tx.pick((await by(jen))['KROGER 114'].id, { category: await C('Shopping') });
  await jen.tx.pick((await by(jen))['SHELL OIL'].id, { category: await C('Dining'), similar: false }); await jen.sync();
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p1'), banks.tx('t3', -20.5, 'SHELL OIL 5744', 0), banks.tx('t4', -8, 'SHELL OIL 12', 0), banks.tx('t5', -80, 'KROGER 220', 0)];
  await next(env, jen, ray);
  let t = await by(ray);
  assert.deepEqual([t['SHELL OIL 5744'].cat, t['SHELL OIL 5744'].once, t['SHELL OIL 12'].cat, t['KROGER 220'].cat], ['Dining', true, 'Other', 'Shopping']);
  // The one-time category doesn't replace what similar charges get
  await jen.tx.pick(t['KROGER 220'].id, { category: await C('Utility'), similar: false }); await jen.sync();
  a1.transactions.push(banks.tx('t6', -9, 'KROGER 7', 0)); await next(env, jen);
  assert.equal((await by(jen))['KROGER 7'].cat, 'Shopping');
});

test('a split adds up, still does when the amount changes on posting, and teaches nothing', async () => {
  const { env, jen, ray, banks } = await family(), [a1] = banks.accounts, [shop, dine, gas] = await Promise.all(['Shopping', 'Dining', 'Gas'].map((n) => cat(jen, n)));
  assert.deepEqual(split([{ category: 'a', amount: 500 }, { category: 'b', amount: 1 }], -2000), [{ category: 'a', amount: 500 }, { category: 'b', amount: 1500 }]);
  assert.equal(split([{ category: 'a', amount: 500 }, { category: 'b', amount: 1 }], -400), null, 'smaller than its first part: no longer split');
  assert.equal(split(undefined, -400), null);
  const undo = await jen.tx.pick((await by(jen))['SHELL OIL'].id, { category: shop, parts: [{ category: dine, amount: 8.1 }, { category: gas, amount: 12.4 }] }); await jen.sync(); await ray.sync();
  const parts = async (d, n) => { const t = (await by(d))[n]; return [t.amount, t.cat, t.kind, t.parts?.map((p) => [p.name, p.amount])]; };
  for (const d of [jen, ray]) assert.deepEqual(await parts(d, 'SHELL OIL'), [-20.5, 'Gas', 'spending', [['Dining', 8.1], ['Gas', 12.4]]]);
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p1'), banks.tx('t3', -25, 'SHELL OIL 5744', 0), banks.tx('t4', -8, 'SHELL OIL 12', 0)];
  await next(env, ray, jen);
  assert.deepEqual(await parts(jen, 'SHELL OIL 5744'), [-25, 'Gas', 'spending', [['Dining', 8.1], ['Gas', 16.9]]]);
  assert.deepEqual(await parts(jen, 'SHELL OIL 12'), [-8, 'Other', 'spending', undefined]);
  // Both adults at once: one or the other, never half of each
  const id3 = (await by(jen))['SHELL OIL 5744'].id;
  await jen.tx.pick(id3, { category: shop }); await ray.tx.pick(id3, { category: gas, parts: [{ category: dine, amount: 1 }, { category: gas, amount: 24 }] });
  await jen.sync(); await ray.sync(); await jen.sync();
  const [a, b] = [await parts(jen, 'SHELL OIL 5744'), await parts(ray, 'SHELL OIL 5744')];
  assert.deepEqual(a, b); assert.ok(a[3] ? a[1] === 'Gas' : a[1] === 'Shopping');
  // Typed ones split too
  const pig = await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen)], bank: 100 });
  const x = await cash(jen, pig, -30, { category: shop, parts: [{ category: shop, amount: 20 }, { category: dine, amount: 10 }] });
  assert.deepEqual([await parts(jen, 'Cash'), (await jen.named()).Gifts.bank], [[-30, 'Shopping', 'spending', [['Shopping', 20], ['Dining', 10]]], 70]);
  await jen.tx.change(x, { name: 'Cash', kind: 'spending', amount: -30, date: '2026-12-20', account: pig, category: dine });
  assert.deepEqual(await parts(jen, 'Cash'), [-30, 'Dining', 'spending', undefined]);
});

test('a picked category waits when the pending charge goes days before the posted one comes', async () => {
  const { env, jen, ray, banks } = await family(), [a1] = banks.accounts;
  await jen.tx.pick((await by(jen))['SHELL OIL'].id, { category: await cat(jen, 'Gas') }); await jen.sync();
  a1.transactions = a1.transactions.filter((t) => t.id !== 'p1');
  await next(env, jen, ray);
  assert.deepEqual([(await by(jen))['SHELL OIL'], (await jen.named()).Checking.outs, (await jen.keep.list()).length], [undefined, 0, 0], 'out of sight and out of the balance');
  a1.transactions.push(banks.tx('t3', -20.5, 'AUTHORIZED 8812', 0));
  await next(env, ray, jen);
  for (const d of [jen, ray]) { assert.equal((await by(d))['AUTHORIZED 8812'].cat, 'Gas'); assert.equal((await d.store.rows('transaction')).length, 3); }
});

test('one phone picks while the other saves the posted charge: the pick is kept', async () => {
  const { env, jen, ray, banks } = await family(), [a1] = banks.accounts;
  await jen.tx.pick((await by(jen))['SHELL OIL'].id, { category: await cat(jen, 'Gas') }); // not sent yet
  a1.transactions = [...a1.transactions.filter((t) => t.id !== 'p1'), banks.tx('t3', -20.5, 'SHELL SERVICE STATION', 0)];
  await next(env, ray, jen, ray, jen);
  for (const d of [jen, ray]) { assert.equal((await by(d))['SHELL SERVICE STATION'].cat, 'Gas'); assert.equal((await d.tx.list()).length, 3); assert.equal(await d.store.waiting(), 0); }
  // Reworded under the same number
  a1.transactions.at(-1).description = 'SHELL 5744 TROY OH';
  await next(env, ray, jen);
  assert.equal((await by(jen))['SHELL 5744 TROY OH'].cat, 'Gas');
});

test('transfers between the family\'s own accounts are paired; between an adult and a kid it is spending and income, both ways', async () => {
  const { env, jen, ray, lyra, banks } = await family(), [a1, , a3, a4] = banks.accounts;
  await jen.bank.add('A3', { name: 'Ray Checking', kind: 'checking', owners: [id(ray)] });
  await jen.bank.add('A4', { name: 'Lyra Savings', kind: 'savings', owners: [id(lyra), id(jen)] });
  a1.transactions.push(banks.tx('o1', -200, 'WEB PMT 1', 2), banks.tx('o2', -15, 'TRANSFER TO SAV', 2), banks.tx('i3', 8, 'XFER FROM SAV', 1));
  a3.transactions.push(banks.tx('i1', 200, 'FROM CHK', 2));
  await next(env, jen);
  assert.equal((await by(jen))['TRANSFER TO SAV'].kind, 'transfer', 'its other side has not come yet');
  a4.transactions.push(banks.tx('i2', 15, 'TRANSFER FROM CHK', 1), banks.tx('o3', -8, 'TRANSFER TO CHK', 1));
  await next(env, ray, jen, lyra);
  const t = await by(jen), rows = await jen.store.rows('transaction'), line = (l) => rows.find((r) => r.body.line === l);
  assert.deepEqual(['WEB PMT 1', 'FROM CHK'].map((k) => [t[k].kind, t[k].cat]), [['transfer', 'Transfer'], ['transfer', 'Transfer']]);
  assert.equal(line('WEB PMT 1').body.transfer, line('FROM CHK').id);
  assert.deepEqual(['TRANSFER TO SAV', 'TRANSFER FROM CHK', 'TRANSFER TO CHK', 'XFER FROM SAV'].map((k) => [t[k].kind, t[k].cat]), [['spending', 'Other'], ['income', 'Deposit'], ['spending', 'Other'], ['income', 'Deposit']]);
  assert.deepEqual((await lyra.tx.list()).map((x) => [x.name, x.kind]).sort(), [['DEPOSIT', 'income'], ['TRANSFER FROM CHK', 'income'], ['TRANSFER TO CHK', 'spending']]);
  // A pick on one side stays
  await jen.tx.pick(t['TRANSFER TO SAV'].id, { category: await cat(jen, 'Transfer') }); await jen.tx.settle();
  assert.equal((await by(jen))['TRANSFER TO SAV'].kind, 'transfer');
});

test('between two kids it is spending and income, a parent on both or not; between accounts the same kid owns, a transfer', async () => {
  const { env, jen, lyra, banks } = await family(), talia = await add(jen, env, 'kid', 'Talia'), [, , a3, a4] = banks.accounts;
  const a5 = { ...a4, id: 'A5', name: 'Savings 5', transactions: [] }; banks.accounts.push(a5);
  await jen.bank.add('A3', { name: 'Talia Savings', kind: 'savings', owners: [id(talia), id(jen)] });
  await jen.bank.add('A4', { name: 'Lyra Savings', kind: 'savings', owners: [id(lyra), id(jen)] });
  await next(env, jen);
  await jen.bank.add('A5', { name: 'Shared', kind: 'savings', owners: [id(lyra), id(talia)] });
  a4.transactions.push(banks.tx('k1', -10, 'TRANSFER TO SAV 3', 1), banks.tx('k2', -33, 'TRANSFER TO SAV 5', 1));
  a3.transactions.push(banks.tx('k3', 10, 'TRANSFER FROM SAV 4', 1));
  a5.transactions.push(banks.tx('k4', 33, 'TRANSFER FROM LYRA', 1));
  await next(env, jen, lyra, talia);
  for (const d of [jen, lyra, talia]) {
    const t = await by(d);
    assert.deepEqual(['TRANSFER TO SAV 3', 'TRANSFER FROM SAV 4', 'TRANSFER TO SAV 5', 'TRANSFER FROM LYRA'].map((k) => [t[k].kind, t[k].cat]), [['spending', 'Other'], ['income', 'Deposit'], ['transfer', 'Transfer'], ['transfer', 'Transfer']]);
  }
});

test('categories are added, changed, archived and deleted; one in use only archived, and new charges skip it', async () => {
  const { env, jen, ray, lyra, banks } = await family(), [a1] = banks.accounts, names = async (d) => (await d.tx.categories()).map((c) => c.name);
  const can = async (n) => jen.keep.can('category', await cat(jen, n));
  // Both adults add the same one before either hears of the other's
  const pets = { name: 'Pets', group: 'spending', icon: 'paw' };
  await jen.tx.saveCategory(pets); await ray.tx.saveCategory(pets); await jen.sync(); await ray.sync(); await jen.sync(); await lyra.sync();
  for (const d of [jen, ray, lyra]) assert.deepEqual((await names(d)).filter((n) => ['Pets', 'Subscription', 'Direct Deposit'].includes(n)), ['Subscription', 'Pets', 'Direct Deposit'], 'after the starting ones of its group');
  // Renamed: every transaction in it says so, and its kind follows
  const petsId = await cat(jen, 'Pets'), shell = (await by(jen))['SHELL OIL'].id;
  await jen.tx.pick(shell, { category: petsId });
  const undo = await jen.tx.saveCategory({ name: 'Animals', group: 'transfer', icon: 'heart' }, petsId); await jen.sync(); await ray.sync();
  const look = async (d) => { const t = (await by(d))['SHELL OIL']; return [t.cat, t.icon, t.kind]; };
  assert.deepEqual(await look(ray), ['Animals', 'heart', 'transfer']);
  await undo(); assert.deepEqual(await look(jen), ['Pets', 'paw', 'spending']);
  // In use: archive only. What the app falls back on: neither. Unused: both.
  assert.deepEqual([await can('Pets'), await can('Dining')], [{ archive: true, del: false }, { archive: true, del: true }]);
  for (const n of ['Transfer', 'Deposit', 'Other']) assert.equal((await can(n)).archive, false);
  const back = await jen.keep.remove({ kind: 'category', id: petsId, name: 'Pets' }, 'archived'); await jen.sync(); await ray.sync();
  assert.ok(!(await names(ray)).includes('Pets')); assert.deepEqual(await look(ray), ['Pets', 'paw', 'spending'], 'keeps its name');
  assert.deepEqual((await jen.keep.list()).map((e) => [e.kind, e.name, e.icon]), [['category', 'Pets', 'paw']]);
  a1.transactions.push(banks.tx('c1', -9, 'SHELL OIL 88', 0)); await next(env, ray, jen);
  assert.equal((await by(jen))['SHELL OIL 88'].cat, 'Other');
  await back(); assert.ok((await names(jen)).includes('Pets'));
  // A clear wording whose category is gone still counts the same way
  for (const n of ['Direct Deposit', 'Card Payment']) await jen.keep.remove({ kind: 'category', id: await cat(jen, n), name: n }, 'archived');
  a1.transactions.push(banks.tx('c2', 900, 'PAYROLL NEW JOB', 0), banks.tx('c3', -75, 'CARDMEMBER SERV WEB PYMT', 0)); await next(env, jen);
  const t = await by(jen);
  assert.deepEqual([t['PAYROLL NEW JOB'].cat, t['PAYROLL NEW JOB'].kind, t['CARDMEMBER SERV WEB PYMT'].cat, t['CARDMEMBER SERV WEB PYMT'].kind], ['Deposit', 'income', 'Transfer', 'transfer']);
  // Deleted and past its 30 days, a starting one doesn't come back
  await jen.keep.remove({ kind: 'category', id: await cat(jen, 'Dining'), name: 'Dining' }, 'deleted'); jen.today = '2027-03-01'; await jen.keep.expire(); await jen.sync(); await jen.tx.settle();
  assert.ok(!(await names(jen)).includes('Dining')); await ray.sync(); assert.ok(!(await names(ray)).includes('Dining'));
  await (await jen.tx.saveCategory({ name: 'Dining', group: 'spending', icon: 'fork' }))(); assert.ok(!(await names(jen)).includes('Dining'), 'undo of an add');
});

test('typed cash moves the balance on every phone; two added at once both count; a typed balance is what it then says', async () => {
  const { jen, ray, lyra } = await family();
  const pig = await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [id(lyra)], bank: 20 }), gifts = await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen)], bank: 100 });
  await jen.sync(); await ray.sync(); await lyra.sync();
  await cash(lyra, pig, 5.25); await cash(jen, gifts, -30); await cash(ray, gifts, -10);
  await lyra.sync(); await ray.sync(); await jen.sync(); await ray.sync(); await lyra.sync();
  for (const d of [jen, ray]) { const a = await d.named(); assert.deepEqual([a.Piggy.after, a.Gifts.after], [25.25, 60]); }
  assert.deepEqual([(await lyra.named()).Piggy.bank, (await lyra.tx.list()).map((t) => t.by)], [25.25, [id(lyra)]]);
  const g = { name: 'Gifts', kind: 'cash', owners: [id(jen)] };
  await jen.money.change(gifts, { ...g, bank: 50 });
  assert.equal((await jen.named()).Gifts.bank, 50);
  await cash(jen, gifts, 1);
  await jen.money.change(gifts, { ...g, name: 'Presents' });
  assert.equal((await jen.named()).Presents.bank, 51);
  await jen.money.change(gifts, { ...g, kind: 'savings' });
  assert.equal((await jen.named()).Gifts.bank, 51, 'another kind keeps what it held');
  await jen.money.change(gifts, { ...g, bank: 51 }); await jen.sync();
  assert.equal((await jen.named()).Gifts.bank, 51);
});

test('typed ones change, move between accounts, and archive, delete and come back', async () => {
  const { jen, ray, lyra, joint } = await family();
  const pig = await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [id(lyra)], bank: 20 }), gifts = await jen.money.addTyped({ name: 'Gifts', kind: 'cash', owners: [id(jen)], bank: 100 });
  await jen.sync();
  const x = await cash(jen, gifts, -30), v = { name: 'Toy', kind: 'spending', amount: -12, date: '2026-12-21', category: await cat(jen, 'Shopping') };
  await jen.tx.change(x, { ...v, account: gifts });
  let a = await jen.named();
  assert.deepEqual([a.Gifts.bank, (await by(jen)).Toy.cat], [88, 'Shopping']);
  await jen.tx.change(x, { ...v, account: pig }); await lyra.sync(); await ray.sync(); // the other key
  a = await jen.named();
  assert.deepEqual([a.Gifts.bank, a.Piggy.bank, (await lyra.named()).Piggy.bank], [100, 8, 8]);
  await jen.tx.change(x, { ...v, account: joint }); await lyra.sync();
  assert.deepEqual([(await lyra.tx.list()).length, (await jen.named()).Checking.bank], [0, 2430.17]);
  await jen.tx.change(x, { ...v, account: gifts });
  const item = { kind: 'transaction', id: x };
  assert.deepEqual(await jen.keep.can('transaction', x), { archive: true, del: true });
  for (const state of ['archived', 'deleted']) {
    const undo = await jen.keep.remove(item, state);
    assert.deepEqual([(await jen.named()).Gifts.bank, (await jen.keep.list()).map((e) => [e.state, e.name])], [100, [[state, 'Toy']]]);
    await undo();
    assert.deepEqual([(await jen.named()).Gifts.bank, (await jen.keep.list()).length], [88, 0]);
  }
  await jen.keep.remove(item, 'archived'); await jen.sync(); await ray.sync(); await ray.keep.restore(item); await ray.sync(); await jen.sync();
  assert.equal((await jen.named()).Gifts.bank, 88);
  assert.deepEqual(await jen.keep.can('account', gifts), { archive: true, del: false }, 'an account with one on it is only archived');
  await jen.keep.remove({ kind: 'account', id: gifts }, 'archived');
  assert.equal((await by(jen)).Toy.account, gifts, 'one on an archived account stays in the list');
  await jen.keep.restore({ kind: 'account', id: gifts });
  await jen.keep.remove(item, 'deleted'); jen.today = '2099-01-01'; await jen.keep.expire();
  assert.equal(await jen.store.get(x), null);
});

test('a kid changes and removes only what a kid typed, on accounts they own', async () => {
  const { env, jen, lyra } = await family(), talia = await add(jen, env, 'kid', 'Talia');
  await jen.bank.add('A4', { name: 'Lyra Savings', kind: 'savings', owners: [id(lyra), id(jen)] });
  const pig = await jen.money.addTyped({ name: 'Piggy', kind: 'cash', owners: [id(lyra)], bank: 20 });
  const hers = await cash(jen, pig, 1, { name: 'From Jen' });
  await jen.sync(); await lyra.sync(); await talia.sync();
  const saved = (await jen.named())['Lyra Savings'].id, mine = await cash(lyra, pig, 5, { name: 'Mine' });
  await lyra.sync(); await jen.sync(); await talia.sync();
  const refused = async (d) => (await d.db.all('records')).filter((r) => r.refused).length;
  // To another account she owns, which Jen owns too, and back
  const v = { name: 'Mine', kind: 'income', amount: 6, date: '2026-12-20', category: null };
  await lyra.tx.change(mine, { ...v, account: saved }); await lyra.sync(); await jen.sync();
  assert.deepEqual([(await by(jen)).Mine.account, (await jen.named()).Piggy.bank, await refused(lyra)], [saved, 21, 0]);
  await lyra.tx.change(mine, { ...v, account: pig }); await lyra.sync();
  await lyra.keep.remove({ kind: 'transaction', id: mine }, 'archived'); await lyra.sync(); await jen.sync();
  assert.deepEqual([(await jen.named()).Piggy.bank, (await jen.keep.list()).map((e) => [e.name, e.by, e.state])], [21, [['Mine', 'Lyra', 'archived']]]);
  await jen.keep.restore({ kind: 'transaction', id: mine }); await jen.sync(); await talia.sync();
  // Refused: a bank entry, one an adult typed, a sibling's account, and handing one to an account that isn't hers
  await lyra.tx.pick((await by(lyra)).DEPOSIT.id, { category: await cat(lyra, 'Other') }); await lyra.tx.change(hers, { ...v, account: pig }); await lyra.sync();
  assert.equal(await refused(lyra), 2);
  await cash(talia, pig, 3); await talia.tx.change(mine, { ...v, amount: 99, account: pig }); await talia.sync();
  assert.equal(await refused(talia), 2);
  await jen.sync();
  assert.deepEqual([(await jen.named()).Piggy.bank, (await by(jen)).DEPOSIT.cat], [27, 'Deposit']);
});

test('the prototype and the app start from the same categories, and sort alike', async () => {
  for (const f of ['ui', 'views', 'views-accounts', 'views-transactions']) await import(`../public/js/shared/${f}.js`);
  const X = globalThis.CC.views.transactions, t = (i, date, name, pending) => ({ id: i, date, name, pending });
  assert.deepEqual(X.CATS, CATEGORIES);
  for (const g of ['income', 'spending', 'transfer', 'fees', 'other', undefined]) for (const a of [1, -1]) assert.equal(X.kindFor(g, a), kindFor(g, a));
  assert.deepEqual(X.sorted([t('a', '2026-12-01', 'B'), t('b', '2026-12-02', 'Z'), t('c', '2026-12-02', 'Y', true), t('d', '2026-12-02', 'C')]).map((x) => x.id), ['c', 'd', 'b', 'a']);
});
