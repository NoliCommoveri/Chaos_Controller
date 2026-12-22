// Archive, delete and restore in the prototype: what uses a record is settled before it goes, past payments keep
// the account they were paid from, money records are deleted only when nothing points at them, and every step undoes.
// Plan: docs/plan/10-write-rules-and-history.md ("Archiving and deleting"), decisions 148-152
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'public', 'prototype', 'js');
function load() {
  const ctx = vm.createContext({});
  for (const f of ['data.js', 'pay.js', 'data-phone.js', 'view.js', 'bill-pay.js', 'records.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
  const { CC } = ctx, { data, records: R } = CC;
  const get = (list, id) => data[list].find((x) => x.id === id);
  return { CC, data, R, get, acct: (id) => ({ kind: 'account', rec: get('accounts', id) }) };
}
const plain = (x) => JSON.parse(JSON.stringify(x));
const pick = (refs, v) => refs.map((ref) => ({ ref, v }));

test('an account lists the active bills, subscriptions, promotions, rewards and jobs that use it', () => {
  const { R, data, acct } = load();
  const { active, past } = R.uses(data, acct('a5'));
  assert.deepStrictEqual(plain(active.map((r) => `${r.by.kind} ${r.by.rec.id}`)).sort(), ['bill b10', 'bill b3', 'bill b8', 'job j1', 'job j3', 'promo pr2']);
  assert.ok(past > 0);
});

test('replacing an archived account leaves every past payment naming it', () => {
  const { CC, R, data, get, acct } = load();
  const before = plain(get('bills', 'b1').history);
  assert.ok(before.every((h) => h[2] === 'a1'));
  R.remove(data, acct('a1'), 'archived', 'jen', pick(R.uses(data, acct('a1')).active, 'a3'));
  assert.strictEqual(get('bills', 'b1').account, 'a3');
  assert.deepStrictEqual(plain(get('bills', 'b1').history), before);
  assert.strictEqual(CC.find(data, 'account', 'a1').name, 'Checking');
  assert.ok(!CC.view(data, 'jen').accounts.some((a) => a.id === 'a1'));
  assert.ok(CC.view(data, 'jen').transactions.some((t) => t.account === 'a1'));
});

test('everything can be archived with what uses it, and undone exactly', () => {
  const { R, data, acct } = load();
  const was = plain(data);
  const active = R.uses(data, acct('a4')).active, choices = active.map((ref) => ({ ref, v: ref.too ? 'too' : 'none' }));
  const undo = R.remove(data, acct('a4'), 'archived', 'jen', choices, active.filter((r) => r.too).map((r) => r.by));
  assert.ok(!data.subs.some((s) => s.account === 'a4' && !s.canceled));
  undo();
  assert.deepStrictEqual(plain(data), was);
});

test('restoring brings back what was archived along with it, and names what is missing', () => {
  const { R, data, get } = load();
  const job = { kind: 'job', rec: get('jobs', 'j3') };
  const planned = R.uses(data, job).active;
  assert.ok(planned.length > 1 && planned.every((r) => r.by.kind === 'shift'));
  const n = data.shiftLog.length;
  R.remove(data, job, 'archived', 'ray', pick(planned, 'too'), planned.map((r) => r.by));
  assert.strictEqual(data.shiftLog.length, n - planned.length);
  const shift = data.removed.find((e) => e.kind === 'shift');
  assert.deepStrictEqual(plain(R.missing(data, shift).map((r) => r.to)), ['job']);
  R.restore(data, R.entryOf(data, 'job', 'j3'));
  assert.strictEqual(data.shiftLog.length, n);
  assert.ok(data.jobs.some((j) => j.id === 'j3'));
});

test('dropping a deposit account leaves one account with the remainder', () => {
  const { R, data, get, acct } = load();
  const ref = R.uses(data, acct('a3')).active.find((r) => r.by.kind === 'job');
  ref.set(null);
  assert.deepStrictEqual(plain(get('jobs', 'j2').deposits), [{ account: 'a2', kind: 'amount', value: 150 }, { account: 'a1', kind: 'rest' }]);
});

test('money records are deleted only when nothing points at them; bank transactions never', () => {
  const { R, data, get } = load();
  const can = (kind, rec, parent) => R.canDelete(data, { kind, rec, parent });
  for (const a of ['a1', 'a5', 'a14']) assert.ok(!can('account', get('accounts', a)), a);
  assert.ok(!can('bill', get('bills', 'b1')));
  assert.ok(!can('sub', get('subs', 's1')));
  assert.ok(!can('job', get('jobs', 'j1')));
  assert.ok(!can('site', 'Lakeside Mall', get('jobs', 'j3')));
  assert.ok(!can('transaction', get('transactions', 't2')));
  assert.ok(can('transaction', get('transactions', 't27')));
  assert.ok(can('sub', get('subs', 's3')));
  assert.ok(can('limit', data.limits[0]));
  data.accounts.push({ id: 'new', name: 'Duplicate', kind: 'checking', owners: ['jen'], bank: 0 });
  assert.ok(can('account', get('accounts', 'new')));
});

test('a typed cash transaction moves the balance out and back', () => {
  const { R, data, get } = load();
  const undo = R.remove(data, { kind: 'transaction', rec: get('transactions', 't27') }, 'archived', 'lyra');
  assert.strictEqual(get('accounts', 'a18').bank, 17.25);
  undo();
  assert.strictEqual(get('accounts', 'a18').bank, 37.25);
});

test('deleted records last 30 days; archived ones stay', () => {
  const { R, data } = load();
  data.today = '2027-01-10'; R.expire(data);
  assert.ok(data.removed.some((e) => e.state === 'deleted'));
  data.today = '2027-01-11'; R.expire(data);
  assert.ok(!data.removed.some((e) => e.state === 'deleted'));
  assert.ok(data.removed.length > 0);
});

test("kids never see an archived adult account's transactions", () => {
  const { CC, R, data, get, acct } = load();
  R.remove(data, acct('a3'), 'archived', 'jen', pick(R.uses(data, acct('a3')).active, 'a1'));
  assert.ok(!CC.view(data, 'lyra').transactions.some((t) => t.account === 'a3'));
  assert.ok(get('bills', 'b9').account === 'a1');
});

test('half-month and monthly schedules work out the next checks', () => {
  const { CC } = load();
  const next = (e, from, to, paid) => plain(CC.pay.nextByMonth(e, { from, to, paid }, '2026-12-19', 2));
  assert.deepStrictEqual(next('Twice a month', '2026-11-16', '2026-11-30', '2026-12-05'), [['2026-12-01', '2026-12-15', '2026-12-20'], ['2026-12-16', '2026-12-31', '2027-01-05']]);
  assert.deepStrictEqual(next('Monthly', '2026-11-01', '2026-11-30', '2026-11-30'), [['2026-12-01', '2026-12-31', '2026-12-31'], ['2027-01-01', '2027-01-31', '2027-01-31']]);
});

test('a shift restored after its site was archived names the site to replace or restore', () => {
  const { R, data, get } = load();
  const j = get('jobs', 'j3'), shift = { kind: 'shift', rec: get('shiftLog', 's11') };
  R.remove(data, shift, 'archived', 'ray');
  const site = { kind: 'site', rec: 'Lakeside Mall', parent: j };
  R.remove(data, site, 'archived', 'ray', pick(R.uses(data, site).active, 'First Street Bank'));
  const e = R.entryOf(data, 'shift', 's11'), [ref] = R.missing(data, e);
  assert.strictEqual(ref.to, 'site');
  assert.strictEqual(R.entryOf(data, ref.to, ref.id).rec, 'Lakeside Mall');
  R.restore(data, e, [{ ref, v: 'too' }], [R.entryOf(data, ref.to, ref.id)]);
  assert.ok(j.sites.includes('Lakeside Mall') && data.shiftLog.some((s) => s.id === 's11'));
});
