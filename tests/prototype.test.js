// Checks the prototype's who-sees-what rules: kids never get an adult account, its transactions,
// adult-only bills, subscriptions or retailers, promotions, rewards, pay or payment accounts; paydays
// reach kids without amounts; Household Balance adds up only adults' checking, posted plus pending (decisions 49, 66).
// Plan: docs/plan/04-family.md ("What kids see"), CLAUDE.md section 9
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'public', 'prototype', 'js');
const ctx = vm.createContext({});
for (const f of ['data.js', 'view.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
const { data, view } = ctx.CC;
const adults = new Set(data.people.filter((p) => p.adult).map((p) => p.id));
const kidsWithLogin = data.people.filter((p) => !p.adult && p.login).map((p) => p.id);

test('every login has a person color, and no two people share one', () => {
  const colors = data.people.map((p) => p.color);
  assert.strictEqual(new Set(colors).size, colors.length);
});

for (const kid of kidsWithLogin) {
  test(`${kid}: sees only kids' accounts and their transactions`, () => {
    const v = view(data, kid);
    assert.ok(v.accounts.length > 0);
    for (const a of v.accounts) assert.ok(a.owners.some((o) => !adults.has(o)), `adult account ${a.id}`);
    const ids = new Set(v.accounts.map((a) => a.id));
    for (const t of v.transactions) assert.ok(ids.has(t.account), `transaction ${t.id}`);
  });

  test(`${kid}: sees only bills, subscriptions and retailers marked Kids can see`, () => {
    const v = view(data, kid);
    for (const x of [...v.bills, ...v.subs, ...v.retailers]) assert.strictEqual(x.kids, true, x.name);
    for (const x of v.dueThisMonth) assert.strictEqual(x.kids, true, x.name);
  });

  test(`${kid}: no balances-based totals, promotions, rewards, pay or payment accounts`, () => {
    const v = view(data, kid);
    assert.strictEqual(v.household, null);
    assert.strictEqual(v.leftAfterBills, null);
    assert.deepStrictEqual([v.promos.length, v.rewards.length, v.jobs.length, v.suggestions.length], [0, 0, 0, 0]);
    assert.strictEqual(v.showPayment, false);
    for (const p of v.paydays) assert.strictEqual(p.amount, null);
  });
}

test('Household Balance adds up the adults\' checking accounts only, posted plus pending', () => {
  const v = view(data, 'jen');
  const want = data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => adults.has(o))).reduce((n, a) => n + a.bank + a.pending, 0);
  assert.strictEqual(v.household, Math.round(want * 100) / 100);
  assert.strictEqual(data.householdTrend[data.householdTrend.length - 1], v.household);
  assert.ok(!data.accounts.filter((a) => a.kind !== 'checking').some((a) => v.household === a.bank));
});

test('adults see everything', () => {
  const v = view(data, 'ray');
  assert.strictEqual(v.accounts.length, data.accounts.length);
  assert.strictEqual(v.bills.length, data.bills.length);
  assert.strictEqual(v.subs.length, data.subs.length);
  assert.strictEqual(v.retailers.length, data.retailers.length);
});

test('kids\' Bills due this month adds up only what they can see', () => {
  const k = view(data, 'lyra'), a = view(data, 'jen');
  assert.ok(k.billsDue < a.billsDue);
  assert.strictEqual(k.billsDue, Math.round(k.dueThisMonth.reduce((n, x) => n + x.amount, 0) * 100) / 100);
});
