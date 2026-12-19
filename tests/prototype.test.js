// Checks the prototype's who-sees-what rules: kids never get an adult account, its transactions,
// adult-only bills, subscriptions or retailers, promotions, rewards, pay or payment accounts; paydays
// reach kids without amounts; Household Balance adds up only adults' checking (decision 49).
// Plan: docs/plan/04-family.md ("What kids see"), CLAUDE.md section 9
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'public', 'prototype', 'js');
const ctx = vm.createContext({});
for (const f of ['data.js', 'pay.js', 'view.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
const { data, view, pay } = ctx.CC;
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

test('Household Balance adds up the adults\' checking accounts only', () => {
  const v = view(data, 'jen');
  const want = data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => adults.has(o))).reduce((n, a) => n + a.bank, 0);
  assert.strictEqual(v.household, Math.round(want * 100) / 100);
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

// Pay estimates from the shift log (decisions 55-59)
test('a check counts confirmed and planned shifts, not past shifts waiting to be confirmed', () => {
  const j = data.jobs.find((x) => x.id === 'j3');
  const [dec24, jan7] = pay.checks(j, data);
  assert.deepStrictEqual([dec24.paid, dec24.confirmed, dec24.planned, dec24.toConfirm, dec24.gross], ['2026-12-24', 26.5, 0, 1, 457.13]);
  assert.deepStrictEqual([jan7.confirmed, jan7.planned, jan7.gross], [8.5, 24, 560.63]);
  assert.strictEqual(dec24.takeHome, Math.round(457.13 * (436.41 / 498.75) * 100) / 100);
});

test('overtime counts each job on its own, in its own work week', () => {
  const d = JSON.parse(JSON.stringify(data));
  const j = d.jobs.find((x) => x.id === 'j3');
  // 44 hours in the job's Thu-Wed week Dec 17-23: 4 over 40. Another job's hours that week don't count.
  d.shiftLog = [0, 1, 2, 3].map((i) => ({ id: 't' + i, job: 'j3', date: pay.add('2026-12-17', i), start: '08:00', end: '19:00', confirmed: true }));
  d.shiftLog.push({ id: 'x', job: 'j1', date: '2026-12-21', start: '07:00', end: '15:30', confirmed: true });
  const k = pay.check(j, j.checks[1], d);
  assert.deepStrictEqual([k.regular, k.overtime, k.gross], [40, 4, Math.round(17.25 * (40 + 6) * 100) / 100]);
});

test('a pay schedule sample works out the next checks and its wording', () => {
  const j = data.jobs.find((x) => x.id === 'j3');
  assert.deepStrictEqual(pay.next(j.every, j.sample, data.today).map((k) => k[2]), j.paydays);
  assert.strictEqual(pay.describe(j.every, j.sample), 'Thu–Wed weeks · paid 8 days after');
});
