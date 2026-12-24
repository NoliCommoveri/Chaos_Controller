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
for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'pay.js', 'view.js', 'bill-pay.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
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

test('Household Balance adds up the adults\' checking accounts only, posted plus pending', () => {
  const v = view(data, 'jen');
  const want = data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => adults.has(o))).reduce((n, a) => n + ctx.CC.pending(data, a).after, 0);
  assert.strictEqual(v.household, Math.round(want * 100) / 100);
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
  // A bank whose balance already has pending charges in it: they aren't counted twice, and a deposit still adds (decision 177)
  const { bank, outs: charge, after } = pending(ch, { ...acct, netted: true });
  assert.deepStrictEqual([bank, charge, after], [125, 25, 100]);
  assert.strictEqual(pending(d, { ...acct, netted: true }).after, 125);
  assert.deepStrictEqual([pending(ch, { ...card, netted: true }).bank, pending(ch, { ...card, netted: true }).after], [75, 100]);
  // Account rows use the same figure
  const src = fs.readFileSync(path.join(dir, 'pages', 'accounts.js'), 'utf8');
  assert.ok(/\['retirement', 'loan', 'cash'\]\.includes\(a\.kind\) \? \{ ins: 0, outs: 0, after: a\.bank \} : CC\.pending\(CC\.data, a\)/.test(src) && /amt: ui\.money\(a\.after\)/.test(fs.readFileSync(path.join(dir, '../../js/shared/views-accounts.js'), 'utf8')), 'account rows show posted plus pending');
});

test('adults see everything', () => {
  const v = view(data, 'ray');
  assert.strictEqual(v.accounts.length, data.accounts.length);
  assert.strictEqual(v.bills.length, data.bills.length);
  assert.strictEqual(v.subs.length, data.subs.length);
  assert.strictEqual(v.retailers.length, data.businesses.filter((b) => b.retailer).length);
});

test('kids\' Bills due this month adds up only what they can see', () => {
  const k = view(data, 'lyra'), a = view(data, 'jen');
  assert.ok(k.billsDue < a.billsDue);
  assert.strictEqual(k.billsDue, Math.round(k.dueThisMonth.reduce((n, x) => n + x.amount, 0) * 100) / 100);
});

// Pay estimates from the shift log (decisions 76-80)
test('a check counts confirmed and planned shifts, not past shifts waiting to be confirmed', () => {
  const j = data.jobs.find((x) => x.id === 'j3');
  const [dec24, jan7] = pay.checks(j, data);
  assert.deepStrictEqual([dec24.paid, dec24.confirmed, dec24.planned, dec24.toConfirm, dec24.gross], ['2026-12-24', 26.5, 0, 1, 457.13]);
  // Dec 22 is a special assignment: 4 hours at $2.00/hr extra
  assert.deepStrictEqual([jan7.confirmed, jan7.planned, jan7.gross], [8.5, 24, 568.63]);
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

test("a special assignment adds its differential, and overtime is paid on the week's average rate with it", () => {
  const d = JSON.parse(JSON.stringify(data));
  const j = d.jobs.find((x) => x.id === 'j3');
  // 44 hours in one Thu-Wed week, 11 of them on a $3/hr special assignment
  d.shiftLog = [0, 1, 2, 3].map((i) => ({ id: 't' + i, job: 'j3', date: pay.add('2026-12-17', i), start: '08:00', end: '19:00', confirmed: true, ...(i === 0 ? { extra: 3 } : {}) }));
  const k = pay.check(j, j.checks[1], d);
  const straight = 44 * 17.25 + 11 * 3;
  assert.deepStrictEqual([k.regular, k.overtime, k.gross], [40, 4, Math.round((straight + 0.5 * (straight / 44) * 4) * 100) / 100]);
});

test('a pay schedule sample works out the next checks and its wording', () => {
  const j = data.jobs.find((x) => x.id === 'j3');
  assert.deepStrictEqual(pay.next(j.every, j.sample, data.today).map((k) => k[2]), j.paydays);
  assert.strictEqual(pay.describe(j.every, j.sample), 'Thu–Wed weeks · paid 8 days after');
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

test('Accounts: adults filter and group by kind, highest balance first, folding on All; kids keep their own view (decisions 70, 108)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js', '../../js/shared/ui.js', '../../js/shared/views-accounts.js', 'pages/accounts.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC;
  const render = (who, st = {}) => CC.pages.accounts.render({ v: CC.view(CC.data, who), data: CC.data, st, ui: CC.ui });
  const heads = (h) => [...h.matchAll(/<h2 class="grp">([A-Za-z]+)/g)].map((m) => m[1]);
  const ids = (h) => [...h.matchAll(/data-id="(a\d+)"/g)].map((m) => m[1]);
  const html = render('jen');
  // All: Checking and Savings open, then Kids, Cash, Cards, Loans and Retirement folded with counts and totals (decisions 108-109, 132-133)
  assert.deepStrictEqual(heads(html), ['New', 'Checking', 'Savings'], 'accounts nobody has added come first (decision 156)');
  assert.ok(!heads(render('lyra')).includes('New'), 'adults only');
  assert.deepStrictEqual([...html.matchAll(/data-af="([a-z]+)"/g)].map((m) => m[1]), ['kids', 'cash', 'card', 'loan', 'retirement']);
  assert.ok(ids(html).every((id) => ['checking', 'savings'].includes(CC.data.accounts.find((a) => a.id === id).kind) && CC.data.accounts.find((a) => a.id === id).owners.every((o) => adults.has(o))), 'folded groups closed');
  assert.match(html, /id="af-kids"[\s\S]*?grp-total/, 'Kids shows its total');
  assert.strictEqual(heads(render('jen', { aOpen: { kids: true, cash: true, card: true, loan: true, retirement: true } })).length, 3);
  assert.strictEqual([...render('jen', { aOpen: { card: true } }).matchAll(/data-act="acct"/g)].length > ids(html).length, true);
  assert.deepStrictEqual(heads(render('jen', { acctKind: 'card' })), ['Cards'], 'a kind chip lists it open');
  assert.deepStrictEqual([...html.matchAll(/data-chip="acctKind" data-v="([a-z]+)"/g)].map((m) => m[1]), ['all', 'checking', 'savings', 'cash', 'card', 'loan', 'retirement', 'kids']);
  const bal = (a) => (['retirement', 'loan', 'cash'].includes(a.kind) ? a.bank : CC.pending(CC.data, a).after);
  for (const kind of ['checking', 'savings', 'cash', 'card', 'loan', 'retirement', 'kids']) {
    const got = ids(render('jen', { acctKind: kind })).map((id) => CC.data.accounts.find((a) => a.id === id));
    assert.ok(got.length > 0, kind);
    for (let i = 1; i < got.length; i++) assert.ok(bal(got[i - 1]) >= bal(got[i]), `${kind} order`);
  }
  // Cash envelopes (decision 132): adults' cash in Cash with its total, a kid's piggy bank in Kids, never in Household Balance
  const cashIds = ids(render('jen', { acctKind: 'cash' }));
  assert.ok(cashIds.length > 0 && cashIds.every((id) => CC.data.accounts.find((a) => a.id === id).kind === 'cash'));
  assert.match(render('jen', { acctKind: 'cash' }), /grp-total/);
  assert.ok(ids(render('jen', { acctKind: 'kids' })).some((id) => CC.data.accounts.find((a) => a.id === id).kind === 'cash'), 'piggy bank in Kids');
  assert.ok(ids(render('lyra')).some((id) => CC.data.accounts.find((a) => a.id === id).kind === 'cash'), 'a kid sees their piggy bank');
  for (const kid of kidsWithLogin) assert.ok(ids(render(kid)).every((id) => CC.data.accounts.find((a) => a.id === id).owners.some((o) => !adults.has(o))), kid);
});

test('loan bills and parts: loan account payments recorded, a business charge descriptor finds a part from any account (decisions 71-74, 186)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
  const { CC } = c2, d = CC.data, bill = (id) => d.bills.find((b) => b.id === id);
  for (const b of d.bills.filter((x) => x.toAccount)) assert.ok(['loan', 'card'].includes(d.accounts.find((a) => a.id === b.toAccount).kind), b.id);
  // Mortgage: paid in full on its loan account, so it was marked paid by itself, once
  const m = bill('b6');
  assert.strictEqual(m.paid, '2026-12-01');
  assert.strictEqual(m.due, '2027-01-01');
  assert.strictEqual(m.history.filter(([day]) => day === '2026-12-01').length, 1);
  assert.strictEqual(CC.billPayments(d).auto.length, 0, 'a payment is never used twice');
  // Car loan: Ray's part landed on the loan account (recorded), Jen's part is in joint checking (found)
  const car = bill('b7');
  assert.strictEqual(CC.billPaidSoFar(car), 189.24);
  assert.strictEqual(CC.billLeft(car), 200);
  assert.ok(!car.paid);
  const v = CC.view(d, 'jen');
  assert.deepStrictEqual([...v.billFound.b7.map((t) => t.id)], ['t18'], "Ray's checking charge is the same money as the loan payment");
  assert.ok(!v.dueThisMonth.some((x) => x.id === 'b7'), 'nothing left once the found part is counted');
  for (const kid of kidsWithLogin) assert.deepStrictEqual(Object.keys(CC.view(d, kid).billFound), [], kid);
  // Recording the found part pays it in full: both parts go to History with their accounts
  const t18 = d.transactions.find((t) => t.id === 't18');
  assert.strictEqual(CC.recordPart(d, car, { date: t18.date, amount: 200, account: 'a1', tx: 't18' }), true);
  assert.strictEqual(car.due, '2027-01-20');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(car.history.slice(0, 2))), [['2026-12-18', 200, 'a1'], ['2026-12-16', 189.24, 'a5']]);
  assert.ok(!CC.billPayments(d).found.b7);
  // A part from another account isn't found while its charge isn't the business's; once a descriptor covers it, it is
  const e = bill('b1'), t = { id: 'x1', date: '2026-12-19', account: 'a3', line: 'EL CO WEB', amount: -50 };
  const d2 = { ...d, transactions: [...d.transactions, t] };
  assert.ok(!CC.billPayments(d2).found.b1);
  const co = CC.businessOf(e), words = co.words;
  co.words = [...words, 'EL CO'];
  assert.strictEqual(CC.billPayments(d2).found.b1[0].id, 'x1');
  co.words = words;
  // The usual account paying exactly what's left is found without a name
  const d3 = { ...d, transactions: [...d.transactions, { ...t, account: 'a1', line: 'WEB PMT', amount: -124.17 }] };
  assert.strictEqual(CC.billPayments(d3).found.b1[0].id, 'x1');
});

test('a part paid leaves the bill due with what is left (decision 74)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
  const { CC } = c2, d = CC.data, b = d.bills.find((x) => x.id === 'b8');
  assert.strictEqual(CC.recordPart(d, b, { date: '2026-12-19', amount: 20, account: 'a5' }), false);
  assert.strictEqual(CC.billLeft(b), 12.5);
  assert.strictEqual(CC.daysOverdue(b, d.today), 7, 'still overdue until paid in full');
  assert.strictEqual(CC.view(d, 'jen').dueThisMonth.find((x) => x.id === 'b8').amount, 12.5);
  assert.strictEqual(CC.recordPart(d, b, { date: '2026-12-19', amount: 12.5, account: 'a1' }), true);
  assert.strictEqual(CC.daysOverdue(b, d.today), 0);
  assert.strictEqual(b.due, '2027-01-12');
});

test('an unpaid bill past its due date shows days overdue and still counts as due (decision 73)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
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

test('card bills: any payment marks them paid; History shows the account the money left (decision 75)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
  const { CC } = c2, d = CC.data, bill = (id) => d.bills.find((b) => b.id === id);
  // Ray paid $300 of $640.18: the card's own account shows it, so it's paid, from his checking
  const r = bill('b10');
  assert.strictEqual(r.paid, '2026-12-17');
  assert.strictEqual(r.due, '2027-01-24');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.history[0])), ['2026-12-17', 300, 'a5']);
  assert.ok(r.usedTx.includes('t23') && r.usedTx.includes('t24'), 'both sides of the payment are used');
  // The mortgage came out of joint checking
  assert.strictEqual(bill('b6').history[0][2], 'a1');
  // Jen's card: a part found in her checking marks it paid when recorded, whatever the amount
  const j = bill('b9');
  const d2 = { ...d, transactions: [...d.transactions, { id: 'x9', date: '2026-12-19', account: 'a3', line: 'CARDMEMBER SERV ONLINE', amount: -100, pending: true }] };
  const f = CC.billPayments(d2).found.b9;
  assert.strictEqual(f[0].id, 'x9');
  assert.strictEqual(CC.recordPart(d2, j, { date: '2026-12-19', amount: 100, account: 'a3', tx: 'x9' }), true);
  assert.strictEqual(j.due, '2027-01-22');
  // A charge on the card itself is never a payment of its bill
  const d3 = { ...d, transactions: [...d.transactions, { id: 'x8', date: '2026-12-19', account: 'a4', line: 'CARDMEMBER SERV FEE', amount: -5 }] };
  assert.ok(!(CC.billPayments(d3).found.b9 || []).some((t) => t.id === 'x8'));
});

test('a check splits across its deposit accounts: amounts, then percents, then the remainder (decision 82)', () => {
  const lines = [{ account: 'a1', kind: 'percent', value: 40 }, { account: 'a3', kind: 'rest' }, { account: 'a2', kind: 'amount', value: 150 }];
  assert.deepStrictEqual(pay.split(lines, 1310).map((d) => [d.account, d.amount]), [['a1', 524], ['a3', 636], ['a2', 150]]);
  // More set aside than the check holds: nothing goes below $0
  assert.deepStrictEqual(pay.split([{ account: 'a2', kind: 'amount', value: 500 }, { account: 'a1', kind: 'percent', value: 50 }, { account: 'a3', kind: 'rest' }], 400).map((d) => d.amount), [400, 0, 0]);
  assert.deepStrictEqual([pay.share(lines[0]), pay.share(lines[1]), pay.share({ kind: 'amount', value: 1500 })], ['40%', 'Remainder', '$1,500.00']);
  for (const j of data.jobs) assert.strictEqual(j.deposits.filter((d) => d.kind === 'rest').length, 1, j.name);
});

test('Bills & Subscriptions: Suggestions and paid bills fold with counts (decision 107)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js', '../../js/shared/ui.js', '../../js/shared/views-accounts.js', 'pages/accounts.js', 'pages/bills.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC;
  const render = (who, st = {}) => CC.pages.bills.render({ v: CC.view(CC.data, who), data: CC.data, st, ui: CC.ui });
  const v = CC.view(CC.data, 'jen');
  const paid = v.bills.filter((b) => b.paid && b.due > CC.data.today);
  assert.ok(paid.length > 0 && v.suggestions.length > 0);
  const html = render('jen');
  assert.match(html, new RegExp(`data-bf="sug"[^>]*><span>Suggestions<span class="n">${v.suggestions.length}<`));
  assert.match(html, new RegExp(`data-bf="paid"[^>]*><span>Paid<span class="n">${paid.length}<`));
  assert.ok(!html.includes('data-yes='), 'Suggestions start folded');
  for (const b of paid) assert.ok(!html.includes(`data-id="${b.id}"`), `${b.id} folded under Paid`);
  const open = render('jen', { bOpen: { sug: true, paid: true } });
  assert.ok(open.includes('data-yes='));
  for (const b of paid) assert.ok(open.includes(`data-id="${b.id}"`), `${b.id} shown when Paid opens`);
  assert.ok(!render('jen', { tab: 'subs' }).includes('data-bf="paid"'), 'Paid folds only on the Bills tab');
});

test('online or in store: retailers carry online words or always online; charges say which (decision 111)', () => {
  const retailers = data.businesses.filter((b) => b.retailer);
  for (const r of retailers) assert.ok(!(r.alwaysOnline && (r.online || []).length), `${r.name}: always online needs no online words`);
  assert.ok(retailers.some((r) => r.alwaysOnline) && retailers.some((r) => (r.online || []).length));
  for (const t of data.transactions.filter((x) => x.where)) assert.ok(['online', 'store'].includes(t.where), t.id);
});

test('Bank Promotions: paid fold under Earned with their count, missed under Missed (decision 115)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js', '../../js/shared/ui.js', '../../js/shared/views-accounts.js', 'pages/accounts.js', 'pages/promotions.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC, v = CC.view(CC.data, 'jen');
  const render = (st = {}) => CC.pages.promotions.render({ v, data: CC.data, st, ui: CC.ui });
  const paid = v.promos.filter((p) => p.status === 'paid'), missed = v.promos.filter((p) => p.status === 'missed');
  const html = render();
  assert.match(html, new RegExp(`data-prf="paid"[^>]*><span>Earned in <span class="nw">\\d{4}<span class="n">${paid.length}<`));
  assert.match(html, new RegExp(`data-prf="missed"[^>]*><span>Missed<span class="n">${missed.length}<`));
  for (const p of [...paid, ...missed]) assert.ok(!html.includes(`data-promo="${p.id}"`), `${p.id} folded`);
  const open = render({ prOpen: { paid: true, missed: true } });
  for (const p of [...paid, ...missed]) assert.ok(open.includes(`data-promo="${p.id}"`), `${p.id} shown`);
});

test('subscriptions from one company are told apart by who uses them (decision 146)', () => {
  const c2 = { Intl, Date, console, globalThis: null };
  c2.globalThis = c2;
  vm.createContext(c2);
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'view.js', 'bill-pay.js', '../../js/shared/ui.js', '../../js/shared/views-accounts.js', 'data-phone.js', 'pages/accounts.js', 'pages/bills.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC, v = CC.view(CC.data, 'jen');
  const html = CC.pages.bills.render({ v, data: CC.data, st: { tab: 'subs', moreSubs: true }, ui: CC.ui });
  for (const name of ['Claude', 'Xbox']) {
    const same = CC.data.subs.filter((s) => v.nameOf(s) === name);
    assert.strictEqual(same.length, 3);
    assert.strictEqual(new Set(same.map((s) => CC.usersText(v, s))).size, 3);
    for (const s of same) for (const id of s.users) assert.ok(html.split(`data-id="${s.id}"`)[1].split('</button>')[0].includes(v.person(id).name));
  }
  assert.ok(html.includes('Everyone'));
});

test('one list each: only a business holds a business\'s name, descriptors or phone, and only a location an address (decision 186)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-phone.js', 'data-businesses.js', 'family-data.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
  const d = JSON.parse(JSON.stringify(c2.CC.data)), ids = new Set(d.businesses.map((b) => b.id)), names = new Set(d.businesses.map((b) => b.name.toLowerCase()));
  const phones = new Set(d.businesses.map((b) => b.phone).filter(Boolean)), addresses = new Set(d.locations.map((l) => l.address).filter(Boolean)), found = [];
  // What the bank itself said, what a phone calls an app, and a deleted business in the backup
  const others = /^(bank\.|screen\.people\.\w+\.apps|subs\.\d+\.used$|backup\.items\.\d+\.(rec|location|details))/;
  const walk = (x, at) => {
    if (others.test(at)) return;
    if (typeof x === 'string') { if (!ids.has(x) && (names.has(x.toLowerCase()) || phones.has(x) || addresses.has(x))) found.push(`${at}: ${x}`); return; }
    if (!x || typeof x !== 'object') return;
    for (const [k, v] of Object.entries(x)) {
      if (['words', 'online'].includes(k) && Array.isArray(v)) found.push(`${at}.${k}`);
      if (k !== 'line' && !(at.startsWith('calls') && k === 'number')) walk(v, `${at}.${k}`); // the bank's own wording; the number called
    }
  };
  for (const [k, v] of Object.entries(d)) if (!['businesses', 'locations'].includes(k)) walk(v, k);
  assert.deepStrictEqual(found, []);
  for (const l of d.locations) assert.ok(!l.name || !names.has(l.name.toLowerCase()), l.id);
  for (const [k, list] of [['business', d.businesses], ['location', d.locations]]) assert.strictEqual(new Set(list.map((x) => x.id)).size, list.length, k);
});
