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
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'pay.js', 'data-phone.js', 'view.js', 'bill-pay.js', 'records.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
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
  assert.ok(!can('site', 'lakeside-mall', get('jobs', 'j3')));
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
  const site = { kind: 'site', rec: 'lakeside-mall', parent: j };
  R.remove(data, site, 'archived', 'ray', pick(R.uses(data, site).active, 'first-street'));
  const e = R.entryOf(data, 'shift', 's11'), [ref] = R.missing(data, e);
  assert.strictEqual(ref.to, 'site');
  assert.strictEqual(R.entryOf(data, ref.to, ref.id).rec, 'lakeside-mall');
  R.restore(data, e, [{ ref, v: 'too' }], [R.entryOf(data, ref.to, ref.id)]);
  assert.ok(j.sites.includes('lakeside-mall') && data.shiftLog.some((s) => s.id === 's11'));
});

// ---------- family records, places, providers and people (S06b-3 part 2) ----------
function loadAll() {
  const ctx = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'pay.js', 'data-phone.js', 'view.js', 'bill-pay.js', 'view-phone.js', 'family-data.js', 'family-view.js', 'records.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
  const { CC } = ctx, { data, records: R } = CC;
  return { CC, data, R, item: (kind, id, parent) => ({ kind, rec: R.KINDS[kind].list(data, parent).find((x) => x.id === id), ...(parent ? { parent } : {}) }) };
}
// What each link would be settled with: None where it's offered, else the first replacement, else it goes too
const settleAll = (refs) => refs.map((ref) => ({ ref, v: ref.none ? 'none' : ref.options.length ? ref.options[0].id : 'too' }));

test('a meal lists the coming nights that use it; past nights keep its name, even once it is gone for good', () => {
  const { CC, data, R, item } = loadAll();
  const night = data.dinners.find((d) => d.date === '2026-12-20'), was = plain(data);
  assert.deepStrictEqual(R.uses(data, item('meal', 'm1')).active.length, 0); // only a past night
  const { active } = R.uses(data, item('meal', 'm7'));
  assert.deepStrictEqual(plain(active.map((r) => r.by.rec.date)), ['2026-12-20']);
  const undo = R.remove(data, item('meal', 'm7'), 'deleted', 'jen', settleAll(active));
  assert.ok(!night.meal);
  undo();
  assert.deepStrictEqual(plain(data), was);
  R.remove(data, item('meal', 'm1'), 'deleted', 'jen');
  data.today = '2027-03-01'; R.expire(data);
  assert.ok(!data.removed.some((e) => e.rec.id === 'm1'));
  assert.strictEqual(CC.find(data, 'meal', 'm1').name, 'Spaghetti');
});

test('a provider lists its bills, loan accounts, locations and coming follow-ups', () => {
  const { data, R, item } = loadAll();
  const kinds = (id) => plain(R.uses(data, item('business', id)).active.map((r) => `${r.by.kind} ${r.by.rec.id}`)).sort();
  assert.deepStrictEqual(kinds('lakeshore'), ['bill b5', 'call c2', 'location lakeshore-harbor']);
  assert.deepStrictEqual(kinds('summit-auto'), ['account a15', 'call c1', 'location summit-plaza']); // its bill names the account
  assert.deepStrictEqual(kinds('cornerstone'), ['account a14', 'location cornerstone-keystone']);
  assert.deepStrictEqual(kinds('bright-smile'), ['location smile-maple']);
});

test('a person is archived only once their phone is removed, never by themselves, and deleted only with no records', () => {
  const { data, R, item } = loadAll();
  assert.ok(!R.canArchive(data, item('person', 'talia'), 'jen'));
  assert.ok(R.canArchive(data, item('person', 'bo'), 'jen'));
  data.phones = data.phones.filter((p) => p.who !== 'jen' && p.who !== 'talia');
  assert.ok(R.canArchive(data, item('person', 'talia'), 'jen'));
  assert.ok(!R.canArchive(data, item('person', 'jen'), 'jen'));
  assert.ok(R.canArchive(data, item('person', 'jen'), 'ray'));
  for (const p of data.people) assert.ok(!R.canDelete(data, { kind: 'person', rec: p }), p.id);
  data.people.push({ id: 'new', name: 'Typo', color: 'p1' });
  assert.ok(R.canDelete(data, item('person', 'new')));
  data.giftNotes.push({ id: 'gx', about: 'new', by: 'jen', text: 'Scarf', status: 'idea', date: data.today });
  assert.ok(!R.canDelete(data, item('person', 'new')));
});

test('archiving each person settles every link, leaves past records naming them, and undoes exactly', () => {
  for (const id of ['jen', 'ray', 'lyra', 'talia', 'bo', 'deja']) {
    const { CC, data, R, item } = loadAll();
    const was = plain(data), viewer = id === 'jen' ? 'ray' : 'jen';
    // What goes along is settled in turn, as the pop-ups do
    const choices = [], also = [], queue = [item('person', id)];
    while (queue.length) for (const c of settleAll(R.uses(data, queue.shift()).active.filter((r) => ![item('person', id), ...also].some((x) => R.same(x, r.by))))) {
      choices.push(c);
      if (c.v === 'too') { also.push(c.ref.by); queue.push(c.ref.by); }
    }
    const undo = R.remove(data, item('person', id), 'archived', viewer, choices.filter((c) => !also.some((x) => R.same(x, c.ref.by))), also);
    assert.strictEqual(R.uses(data, { kind: 'person', rec: CC.find(data, 'person', id) }).active.length, 0, id);
    for (const l of ['accounts', 'jobs', 'chores', 'bills', 'subs']) assert.ok(!data[l].some((x) => x.owner === id || (x.payer === id && !x.canceled) || (l === 'chores' && x.who === id) || x.owners?.includes(id)), `${id} ${l}`);
    // Every screen's data still works out, past days included
    const f = CC.familyView(data, viewer);
    for (let d = 1; d <= 31; d++) for (const x of f.itemsOn(`2026-12-${String(d).padStart(2, '0')}`)) x.who.forEach((w) => assert.ok(f.person(w).name));
    f.monthDots(2026, 11); f.choreKids.forEach((k) => f.allowance(k.id)); CC.viewPhone(data, viewer);
    assert.strictEqual(f.person(id).id, id);
    undo();
    assert.deepStrictEqual(plain(data), was, id);
  }
});

test('an archived business takes what waits on it along; its past logs and arrivals stay named', () => {
  const { CC, data, R, item } = loadAll();
  const undo = R.remove(data, item('business', 'quiktrip'), 'archived', 'jen', [], R.uses(data, item('business', 'quiktrip')).active.map((r) => r.by)); // its location goes too
  const pv = CC.viewPhone(data, 'jen'), at = (x) => x.business === 'quiktrip' || x.location === 'quiktrip-9';
  assert.ok(!pv.quickButtons.includes('quiktrip') && !CC.viewPhone(data, 'lyra').quickButtons?.includes('quiktrip'));
  assert.ok(!pv.arrivals.some((a) => at(a) && a.status === 'open') && !pv.unlogged.some(at) && !pv.matches.some((m) => m.log === 'q3'));
  assert.ok(pv.quickLogs.some(at));
  assert.strictEqual(CC.find(data, 'business', 'quiktrip').name, 'QuikTrip');
  undo();
  assert.ok(CC.viewPhone(data, 'jen').quickButtons.includes('quiktrip'));
});

test('deleting a business gives everything that names it another, descriptors included, and undoes exactly', () => {
  const { CC, data, R, item } = loadAll();
  const was = plain(data), sams = item('business', 'sams-club'), n = CC.view(data, 'jen').transactions.filter((t) => CC.businessOf(t)?.id === 'sams-club').length;
  assert.ok(n > 0 && R.links(data, 'sams-club').some(([k]) => k === 'Transactions'));
  const back = R.merge(data, 'sams-club', 'walmart'), undo = R.remove(data, sams, 'deleted', 'jen');
  assert.strictEqual(R.links(data, 'sams-club').length, 0);
  assert.ok(CC.find(data, 'business', 'walmart').words.includes("SAM'S CLUB"));
  assert.ok(!CC.view(data, 'jen').transactions.some((t) => t.line?.startsWith("SAM'S") && t.name !== 'Walmart'));
  assert.strictEqual(CC.find(data, 'location', 'sams-elm').business, 'walmart');
  R.restore(data, R.entryOf(data, 'business', 'sams-club'))(); // undone
  assert.ok(!data.businesses.some((b) => b.id === 'sams-club'));
  undo(); back();
  assert.deepStrictEqual(plain(data), was);
  R.merge(data, 'sams-club', 'walmart'); R.remove(data, sams, 'deleted', 'jen');
  R.restore(data, R.entryOf(data, 'business', 'sams-club'));
  assert.ok(CC.view(data, 'jen').transactions.some((t) => t.line?.startsWith("SAM'S") && t.name === "Sam's Club") && !CC.find(data, 'business', 'walmart').words.includes("SAM'S CLUB"), 'restored, it takes its descriptors back');

});

test('deleting a location gives its arrivals, job sites and shifts another, and undoes exactly', () => {
  const { data, R, item } = loadAll();
  const was = plain(data), l = item('location', 'lakeside-mall');
  assert.ok(R.canDelete(data, l));
  assert.deepStrictEqual(plain(R.links(data, 'lakeside-mall')).map(([k]) => k), ['Job Sites', 'Shifts']);
  const back = R.merge(data, 'lakeside-mall', 'first-street'), undo = R.remove(data, l, 'deleted', 'jen');
  assert.ok(!JSON.stringify([data.jobs, data.shiftLog, data.arrivals]).includes('lakeside-mall'));
  assert.deepStrictEqual(plain(data.jobs.find((j) => j.id === 'j3').sites), ['first-street']);
  undo(); back();
  assert.deepStrictEqual(plain(data), was);
});

test('an archived gift note stays hidden from the person it is about', () => {
  const { data, R, item } = loadAll();
  R.remove(data, item('gift', 'g3'), 'archived', 'ray');
  assert.ok(R.kept(data, 'ray').some((e) => e.rec.id === 'g3'));
  assert.ok(!R.kept(data, 'jen').some((e) => e.rec.id === 'g3'));
});

test('kids change only the events, meals, entries and gift notes they added', () => {
  const { CC, data } = loadAll();
  const f = CC.familyView(data, 'talia');
  const ids = (list, can) => plain(list.filter(can).map((x) => x.id));
  assert.deepStrictEqual(ids(data.events, f.canChangePlan), ['e4']);
  assert.deepStrictEqual(ids(data.meals, f.canChangePlan), ['m7']);
  assert.deepStrictEqual(ids(f.giftNotes, f.canChangeNote), ['g2']);
  for (const a of data.activities) for (const l of a.entries) assert.strictEqual(f.canChangeLog(l), l.by === 'talia');
  assert.ok(CC.familyView(data, 'jen').giftNotes.every(CC.familyView(data, 'jen').canChangeNote));
});

test('what a kid already did this week stays earned when the chore is archived, deleted or given away (decision 153)', () => {
  const { CC, data, R, item } = loadAll();
  const al = (id) => plain(CC.familyView(data, 'jen').allowance(id));
  assert.deepStrictEqual(al('lyra'), { earned: 9, possible: 15 });
  for (const state of ['archived', 'deleted']) {
    const undo = R.remove(data, item('chore', 'c3'), state, 'jen');
    assert.deepStrictEqual(al('lyra'), { earned: 9, possible: 12.5 });
    undo();
  }
  const talia = al('talia'), ch = item('chore', 'c3').rec;
  Object.assign(ch, R.given(ch, 'talia'));
  assert.deepStrictEqual(al('lyra'), { earned: 9, possible: 12.5 });
  assert.deepStrictEqual(al('talia'), { earned: talia.earned, possible: talia.possible + 5 });
  data.today = '2026-12-21'; // the next week starts without them
  assert.strictEqual(R.remove(data, item('chore', 'c3'), 'archived', 'jen') && al('lyra').possible, 10);
});

test('a quick log can always be deleted, takes its waiting match along, and comes back exactly (decision 154)', () => {
  const { CC, data, R, item } = loadAll();
  const was = plain(data);
  for (const q of data.quickLogs) assert.ok(R.canDelete(data, { kind: 'quicklog', rec: q }), q.id);
  const undo = R.remove(data, item('quicklog', 'q3'), 'deleted', 'jen');
  assert.ok(!CC.viewPhone(data, 'jen').matches.some((m) => m.log === 'q3'));
  assert.ok(!CC.viewPhone(data, 'lyra').quickLogs.some((q) => q.id === 'q3'));
  undo();
  assert.deepStrictEqual(plain(data), was);
});

test('an activity goes with its entries and undoes; an entry of one that is gone brings it back too (decision 171)', () => {
  const { data, R, item } = loadAll(), was = plain(data), park = item('logType', 'park');
  const entry = item('log', 'lg7', park.rec), n = park.rec.entries.length;
  const undoEntry = R.remove(data, entry, 'archived', 'jen');
  assert.strictEqual(park.rec.entries.length, n - 1);
  assert.ok(R.canDelete(data, park));
  const undo = R.remove(data, park, 'archived', 'jen');
  assert.ok(!data.activities.includes(park.rec));
  const e = R.entryOf(data, 'log', 'lg7'), refs = R.missing(data, e);
  assert.deepStrictEqual(plain(refs.map((r) => [r.to, r.id, r.what])), [['logType', 'park', 'Activity']]);
  R.restore(data, e, [{ ref: refs[0], v: 'too' }], [R.entryOf(data, 'logType', 'park')])();
  undo(); undoEntry();
  assert.deepStrictEqual(plain(data), { ...was, removed: plain(data).removed });
});
