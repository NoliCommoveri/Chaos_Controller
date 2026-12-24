// Checks who sees what on the prototype's More tab screens: kids never see adults' screen time, the waste
// view, places, arrivals, matching, quick log amounts, provider policy details or calls; adults see all.
// Also checks the waste view's total adds up its rows (decisions 59-61).
// Plan: docs/plan/06-phone-and-waste.md, docs/plan/04-family.md ("What kids see"), CLAUDE.md section 9
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'public', 'prototype', 'js');
const ctx = vm.createContext({});
for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'data-phone.js', 'view.js', 'bill-pay.js', 'view-phone.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
const { data, viewPhone } = ctx.CC;
const kids = data.people.filter((p) => !p.adult && p.login).map((p) => p.id);

for (const kid of kids) {
  test(`${kid}: screen time for kids only, own first`, () => {
    const v = viewPhone(data, kid);
    assert.strictEqual(v.screenIds[0], kid);
    for (const id of v.screenIds) assert.ok(!data.screen.people[id].adult, id);
  });

  test(`${kid}: no waste view, places, arrivals, matching, calls or phones`, () => {
    const v = viewPhone(data, kid);
    assert.strictEqual(v.waste, null);
    assert.deepStrictEqual([v.locations.length, v.arrivals.length, v.matches.length, v.unlogged.length, v.calls.length, v.phones.length], [0, 0, 0, 0, 0, 0]);
    assert.ok(v.limits.every((l) => l.kind === 'time'));
  });

  test(`${kid}: no notices about phones`, () => {
    data.phoneNotices.push({ id: 'n1', text: "Lyra's phone added", by: 'jen', date: data.today });
    assert.strictEqual(viewPhone(data, kid).phoneNotices.length, 0);
    assert.deepStrictEqual([viewPhone(data, 'jen').phoneNotices.length, viewPhone(data, 'ray').phoneNotices.length], [0, 1]);
    data.phoneNotices.length = 0;
  });

  test(`${kid}: quick logs without amounts or charges; providers without details`, () => {
    const v = viewPhone(data, kid);
    for (const q of v.quickLogs) assert.deepStrictEqual(Object.keys(q).sort(), ['business', 'date', 'id', 'who']);
    for (const p of v.providers) assert.strictEqual(p.details, undefined, p.name);
  });
}

test('adults see everyone\'s screen time and every provider detail and call', () => {
  const v = viewPhone(data, 'ray');
  assert.strictEqual(v.screenIds.length, Object.keys(data.screen.people).length);
  assert.strictEqual(v.calls.length, data.calls.length);
  assert.ok(v.providers.every((p) => p.details));
  assert.strictEqual(v.arrivals.length, data.arrivals.length);
});

test('waste total is the sum of its four rows', () => {
  const sum = (l) => l.reduce((n, x) => n + (x.total ?? x.amount), 0);
  const unused = data.subs.filter((s) => s.phoneOnly && data.subUse[s.id] === 0);
  const want = sum(data.waste.dining) + sum(unused) + sum(data.waste.fees) + sum(data.waste.convenience);
  assert.strictEqual(data.wasteMonth, Math.round(want * 100) / 100);
});

test('only phone-only subscriptions can be possibly unused', () => {
  for (const s of data.subs) if (data.subUse[s.id] === 0) assert.ok(s.phoneOnly, s.name);
});

test('To Review asks online or in store only about listed retailers\' charges (decision 111)', () => {
  const d = ctx.CC.data;
  for (const w of d.whereReview) assert.ok(d.businesses.find((r) => r.id === w.business && r.retailer && !r.alwaysOnline), w.id);
});

test('Places: To Review opens its own page from a row with its count; adults only (decision 112)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'data-phone.js', 'view.js', 'bill-pay.js', 'view-phone.js', '../../js/shared/ui.js', 'pages/places.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC, d = CC.data;
  const render = (who, arg = '') => CC.pages.places.render({ v: CC.view(d, who), data: d, st: {}, ui: CC.ui, arg });
  const n = d.matches.length + d.whereReview.length + d.unlogged.length;
  const quick = render('jen');
  assert.match(quick, new RegExp(`href="#places-review"[^>]*>.*To Review <span class="n">${n}</span>`));
  assert.ok(!quick.includes('data-yes='), 'review buttons live on their own page');
  const page = render('jen', 'review');
  for (const m of d.matches) assert.ok(page.includes(`data-yes="${m.id}"`));
  for (const w of d.whereReview) assert.ok(page.includes(`data-online="${w.id}"`));
  for (const kid of ['lyra', 'talia']) {
    assert.ok(!render(kid).includes('places-review'), kid);
    assert.ok(!render(kid, 'review').includes('data-yes='), kid);
  }
});

test('Screen Time: By Category and Apps are tabs, Apps with its count (decision 114)', () => {
  const c2 = vm.createContext({});
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'data-phone.js', 'view.js', 'bill-pay.js', 'view-phone.js', '../../js/shared/ui.js', 'ui-phone.js', 'pages/screen.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC, d = CC.data;
  for (const who of ['jen', 'lyra']) {
    const render = (st = {}) => CC.pages.screen.render({ v: CC.view(d, who), data: d, st, ui: CC.ui, arg: '' });
    const id = CC.viewPhone(d, who).screenIds[0], apps = d.screen.people[id].apps;
    const cats = render();
    assert.match(cats, /data-chip="stTab" data-v="cats" aria-selected="true">By Category</, who);
    assert.match(cats, new RegExp(`data-v="apps" aria-selected="false">Apps <span class="n">${apps.length}</span>`), who);
    assert.ok(!cats.includes(`<b>${apps[0][0]}</b>`), `${who}: apps on their own tab`);
    const list = render({ stTab: 'apps' });
    for (const a of apps) assert.ok(list.includes(`<b>${a[0]}</b>`), `${who}: ${a[0]}`);
    assert.ok(!list.includes('class="cat"'), `${who}: categories on their own tab`);
  }
});
