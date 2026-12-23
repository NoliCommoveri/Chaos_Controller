// Household Balance: which accounts count, and the month's change and 30 days worked back through the transactions, on
// real phones against the real Worker. Plan: docs/plan/03-money.md (Accounts, owners and balances)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, start } from './phones.mjs';
for (const f of ['ui', 'views-home']) await import(`../public/js/shared/${f}.js`);
const H = globalThis.CC.views.home, id = (d) => d.phone.me.member;
const tx = (date, amount, more) => ({ account: 'a', date, amount, ...more });

test('the change and the line go back through the transactions', () => {
  const a = [{ id: 'a', after: 100 }, { id: 'b', after: 50.1 }];
  const p = H.past(a, [tx('2026-12-22', -20.1), tx('2026-12-01', 60), tx('2026-11-30', 5), tx('2026-11-22', 7), tx('2026-10-01', 900), tx('2026-12-10', 40, { account: 'other' }), tx('2026-12-10', 40, { typed: true })], '2026-12-22');
  assert.deepEqual([p.balance, p.change, p.trend.length], [150.1, 39.9, 31]);
  assert.deepEqual([p.trend[30], p.trend[29], p.trend[9], p.trend[8], p.trend[7], p.trend[0]], [150.1, 170.2, 170.2, 110.2, 105.2, 105.2]);
  assert.match(H.balance(p), /class="up">↑ \+\$39\.90<\/span> this month/);
  assert.match(H.balance(H.past(a, [tx('2026-12-02', -12)], '2026-12-22')), /class="down">↓ −\$12\.00<\/span> this month/);
  assert.match(H.balance(H.past(a, [], '2026-12-22')), />\$0\.00 this month/);
  assert.equal(H.past(a, [tx('2026-12-23', -5)], '2026-12-22').change, -5, 'a date ahead is in the balance already');
  assert.equal(H.past(a, [tx('2026-12-31', -5), tx('2027-01-01', 8)], '2027-01-01').change, 8, 'a new month starts over');
  // Across a clock change the days still step by one
  assert.deepEqual(H.past(a, [tx('2026-11-01', -1), tx('2026-10-31', -2)], '2026-11-02').trend.slice(-4), [153.1, 151.1, 150.1, 150.1]);
});

test('only checking that adults alone own counts; adding one moves the balance, not the month\'s change past its own', async () => {
  const { env, jen, banks } = await start(), lyra = await add(jen, env, 'kid', 'Lyra');
  const names = async (d) => d.money.counted(await d.money.accounts()).map((a) => a.name).sort();
  assert.deepEqual(await names(jen), []);
  await jen.bank.connect(banks.token);
  await jen.bank.add('A1', { name: 'Checking', kind: 'checking', owners: [id(jen)] });
  const add1 = (name, kind, owners, bank) => jen.money.addTyped({ name, kind, owners, bank });
  await add1('Savings', 'savings', [id(jen)], 10); await add1('Card', 'card', [id(jen)], 10); await add1('Cash', 'cash', [id(jen)], 10);
  await add1('Lyra Checking', 'checking', [id(lyra), id(jen)], 10); const second = await add1('Second', 'checking', [id(jen)], 200); await jen.sync(); await lyra.sync();
  assert.deepEqual([await names(jen), await names(lyra)], [['Checking', 'Second'], []]);
  const past = async () => H.past(jen.money.counted(await jen.money.accounts()), await jen.tx.list(), '2026-12-22');
  const both = await past();
  await jen.keep.remove({ kind: 'account', id: second, name: 'Second' }, 'archived', [], []);
  const one = await past();
  assert.deepEqual([await names(jen), Math.round((both.balance - one.balance) * 100), both.change - one.change], [['Checking'], 20000, 0]);
});
