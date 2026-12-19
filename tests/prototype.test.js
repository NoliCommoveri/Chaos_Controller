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
  const want = data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => adults.has(o))).reduce((n, a) => n + ctx.CC.pending(data, a).after, 0);
  assert.strictEqual(v.household, Math.round(want * 100) / 100);
  assert.strictEqual(data.householdTrend[data.householdTrend.length - 1], v.household);
  assert.ok(!data.accounts.filter((a) => a.kind !== 'checking').some((a) => v.household === a.bank));
});

test('pending deposits add and pending charges subtract (decision 66)', () => {
  const { pending } = ctx.CC;
  const checking = data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => adults.has(o)));
  const all = checking.map((a) => pending(data, a));
  // The sample data has both kinds pending, so both directions are checked
  assert.ok(all.some((p) => p.ins > 0), 'a pending deposit');
  assert.ok(all.some((p) => p.outs > 0), 'a pending charge');
  for (const a of checking) {
    const tx = data.transactions.filter((t) => t.account === a.id && t.pending);
    const want = a.bank + tx.filter((t) => t.amount > 0).reduce((n, t) => n + t.amount, 0) - tx.filter((t) => t.amount < 0).reduce((n, t) => n - t.amount, 0);
    assert.strictEqual(pending(data, a).after, Math.round(want * 100) / 100, a.id);
  }
  const posted = checking.reduce((n, a) => n + a.bank, 0);
  const ins = all.reduce((n, p) => n + p.ins, 0), outs = all.reduce((n, p) => n + p.outs, 0);
  assert.strictEqual(view(data, 'jen').household, Math.round((posted + ins - outs) * 100) / 100);
  // A pending deposit on its own raises the balance; a pending charge on its own lowers it
  const acct = { id: 'x', kind: 'checking', bank: 100 };
  const d = { transactions: [{ account: 'x', pending: true, amount: 25 }] };
  const ch = { transactions: [{ account: 'x', pending: true, amount: -25 }] };
  assert.strictEqual(pending(d, acct).after, 125);
  assert.strictEqual(pending(ch, acct).after, 75);
  // On a card (amount owed), a pending charge raises what's owed and a pending credit lowers it
  const card = { id: 'x', kind: 'card', bank: 100 };
  assert.strictEqual(pending(ch, card).after, 125);
  assert.strictEqual(pending(d, card).after, 75);
  // Account rows use the same figure
  const src = fs.readFileSync(path.join(dir, 'pages', 'accounts.js'), 'utf8');
  assert.ok(/shownBal = \(a\) => \(a\.kind === 'retirement' \|\| a\.kind === 'loan' \? a\.bank : CC\.pending\(CC\.data, a\)\.after\)/.test(src) && /amt: ui\.money\(shownBal\(a\)\)/.test(src), 'account rows show posted plus pending');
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

test('retirement accounts: adults only, never in Household Balance (decisions 67-69)', () => {
  const ret = data.accounts.filter((a) => a.kind === 'retirement');
  assert.ok(ret.length > 0);
  for (const a of ret) assert.ok(a.owners.every((o) => adults.has(o)), a.id);
  for (const kid of kidsWithLogin) assert.ok(!view(data, kid).accounts.some((a) => a.kind === 'retirement'), kid);
  const v = view(data, 'jen');
  assert.strictEqual(v.accounts.filter((a) => a.kind === 'retirement').length, ret.length);
  const checking = data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => adults.has(o))).reduce((n, a) => n + ctx.CC.pending(data, a).after, 0);
  assert.strictEqual(v.household, Math.round(checking * 100) / 100);
});

test('Accounts: adults filter and group by kind, highest balance first; kids keep their own view (decision 70)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'view.js', 'ui.js', 'pages/accounts.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === 'ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC;
  const render = (who, st = {}) => CC.pages.accounts.render({ v: CC.view(CC.data, who), data: CC.data, st, ui: CC.ui });
  const heads = (h) => [...h.matchAll(/<h2 class="grp">([A-Za-z]+)/g)].map((m) => m[1]);
  const ids = (h) => [...h.matchAll(/data-id="(a\d+)"/g)].map((m) => m[1]);
  const html = render('jen');
  assert.deepStrictEqual(heads(html), ['Checking', 'Savings', 'Cards', 'Loans', 'Retirement', 'Kids']);
  assert.deepStrictEqual([...html.matchAll(/data-chip="acctKind" data-v="([a-z]+)"/g)].map((m) => m[1]), ['all', 'checking', 'savings', 'card', 'loan', 'retirement', 'kids']);
  const bal = (a) => (a.kind === 'retirement' || a.kind === 'loan' ? a.bank : CC.pending(CC.data, a).after);
  for (const kind of ['checking', 'savings', 'card', 'loan', 'retirement', 'kids']) {
    const got = ids(render('jen', { acctKind: kind })).map((id) => CC.data.accounts.find((a) => a.id === id));
    assert.ok(got.length > 0, kind);
    for (let i = 1; i < got.length; i++) assert.ok(bal(got[i - 1]) >= bal(got[i]), `${kind} order`);
  }
  for (const kid of kidsWithLogin) assert.ok(ids(render(kid)).every((id) => CC.data.accounts.find((a) => a.id === id).owners.some((o) => !adults.has(o))), kid);
});

test('loan bills: a payment on the loan account marks it paid; one in the paying account is "Payment found" (decisions 71-72)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'view.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
  const d = c2.CC.data, bill = (id) => d.bills.find((b) => b.id === id);
  for (const b of d.bills.filter((x) => x.loan)) {
    assert.strictEqual(d.accounts.find((a) => a.id === b.loan).kind, 'loan', b.id);
    assert.ok(d.accounts.find((a) => a.id === b.account), b.id);
  }
  // Mortgage: the loan account shows the payment, so it was marked paid by itself, once
  const m = bill('b6');
  assert.strictEqual(m.paid, '2026-12-01');
  assert.strictEqual(m.due, '2027-01-01');
  assert.strictEqual(m.history.filter(([day]) => day === '2026-12-01').length, 1);
  assert.strictEqual(c2.CC.billPayments(d).paid.length, 0, 'a payment is never used twice');
  // Car loan: only the checking account shows it, by statement name, so it waits for a tap
  const v = c2.CC.view(d, 'jen');
  assert.strictEqual(v.billFound.b7.id, 't18');
  assert.ok(!bill('b7').paid);
  assert.ok(!v.dueThisMonth.some((x) => x.id === 'b7'), 'a found payment is not counted as due again');
  for (const kid of kidsWithLogin) assert.deepStrictEqual(Object.keys(c2.CC.view(d, kid).billFound), [], kid);
  // Exact amount also finds it; another account's charge doesn't
  const t = { id: 'x1', date: '2026-12-19', account: 'a1', name: 'WEB PMT', amount: -124.17 };
  const d2 = { ...d, transactions: [...d.transactions, t] };
  assert.strictEqual(c2.CC.billPayments(d2).found.b1.id, 'x1');
  const d3 = { ...d, transactions: [...d.transactions, { ...t, account: 'a5' }] };
  assert.ok(!c2.CC.billPayments(d3).found.b1);
});

test('an unpaid bill past its due date shows days overdue and still counts as due (decision 73)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'view.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
  const { CC } = c2, d = CC.data, t = d.bills.find((b) => b.id === 'b8');
  assert.strictEqual(CC.daysOverdue(t, '2026-12-19'), 7);
  assert.strictEqual(CC.daysOverdue(t, '2026-12-12'), 0, 'due today is not overdue');
  assert.strictEqual(CC.daysOverdue({ ...t, paid: '2026-12-15', due: '2027-01-12' }, '2026-12-19'), 0, 'paid is not overdue');
  const v = CC.view(d, 'jen');
  const row = v.dueThisMonth.find((x) => x.id === 'b8');
  assert.ok(row && row.overdue === 7);
  assert.strictEqual(v.billsDue, Math.round(v.dueThisMonth.reduce((n, x) => n + x.amount, 0) * 100) / 100);
  const src = fs.readFileSync(path.join(dir, 'pages', 'bills.js'), 'utf8');
  assert.ok(src.includes("`${n} ${n === 1 ? 'day' : 'days'} overdue`"));
});
