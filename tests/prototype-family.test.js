// Checks the family screens' who-sees-what rules in the prototype: kids see paydays without amounts and no
// adult-only bills or renewals on the calendar; a kid sees only their own chores; gift notes about the viewer
// never reach them; suggested answers reach only the person they're about, or adults for a kid without a phone (decision 175); kids set dinners on open nights and
// change only their own dinners and plans (decisions 140, 141); no points anywhere (decision 55); the starting activities (decision 57).
// Plan: docs/plan/04-family.md, docs/plan/05-profiles.md, CLAUDE.md section 9
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'public', 'prototype', 'js');
const ctx = vm.createContext({});
for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'pay.js', 'view.js', 'bill-pay.js', 'family-data.js', 'family-view.js']) vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx);
const { data, familyView } = ctx.CC;
const kids = data.people.filter((p) => !p.adult && p.login).map((p) => p.id);
const dates = [];
for (let d = 1; d <= 31; d++) dates.push(`2026-12-${String(d).padStart(2, '0')}`);
dates.push('2027-01-01', '2027-01-10', '2027-01-15');

for (const kid of kids) {
  test(`${kid}: calendar paydays carry no amount, and no adult-only bills or renewals`, () => {
    const f = familyView(data, kid);
    const hidden = new Set([...data.bills.filter((b) => !b.kids).map((b) => b.name), ...data.subs.filter((s) => !s.kids).map((s) => s.name)]);
    let paydays = 0;
    for (const d of dates) for (const x of f.itemsOn(d)) {
      if (x.kind === 'payday') { paydays++; assert.strictEqual(x.amount, null, `payday amount on ${d}`); }
      if (x.kind === 'bill' || x.kind === 'renewal') for (const n of hidden) assert.ok(!x.name.startsWith(n), `${x.name} on ${d}`);
    }
    assert.ok(paydays > 0);
  });

  test(`${kid}: sees only their own chores and allowance`, () => {
    const f = familyView(data, kid);
    assert.ok(f.chores.length > 0);
    for (const c of f.chores) assert.strictEqual(c.who, kid);
    assert.strictEqual(JSON.stringify(f.choreKids.map((k) => k.id)), JSON.stringify([kid]));
  });

  test(`${kid}: sets open nights, changes only dinners and plans they added`, () => {
    const f = familyView(data, kid);
    assert.ok(f.canSetNight({ meal: null }));
    assert.ok(f.canSetNight({ meal: 'm1', addedBy: kid }) && f.canChangePlan({ addedBy: kid }));
    assert.ok(!f.canSetNight({ meal: 'm1' }) && !f.canSetNight({ meal: 'm1', addedBy: 'jen' }));
    assert.ok(!f.canChangePlan({}) && !f.canChangePlan({ addedBy: 'jen' }));
  });
}

for (const p of data.people.filter((x) => x.login)) {
  test(`${p.id}: no gift note about them reaches them`, () => {
    for (const g of familyView(data, p.id).giftNotes) assert.notStrictEqual(g.about, p.id);
  });
  test(`${p.id}: suggested answers show only to whoever answers for that person`, () => {
    const f = familyView(data, p.id);
    for (const q of data.people) assert.strictEqual(f.suggestedFor(q.id).length, q.id === p.id || (p.adult && !q.login) ? data.suggested.filter((s) => s.about === q.id).length : 0);
  });
}

test('adults see bill amounts and payday amounts on the calendar', () => {
  const f = familyView(data, 'jen');
  const all = dates.flatMap((d) => f.itemsOn(d));
  assert.ok(all.some((x) => x.kind === 'payday' && x.amount > 0));
  assert.ok(all.some((x) => x.kind === 'bill' && x.name.startsWith('Car Insurance')));
  assert.ok(f.canSetNight({ meal: 'm1', addedBy: 'talia' }) && f.canChangePlan({ addedBy: 'talia' }));
});

test('adults answer for the kids without a login, not for the older kids', () => {
  const f = familyView(data, 'ray');
  assert.ok(f.canAnswerFor('bo') && f.canAnswerFor('deja') && f.canAnswerFor('ray'));
  assert.ok(!f.canAnswerFor('lyra') && !f.canAnswerFor('jen'));
});

test('the starting activities are the five Jen chose plus Schoolwork, Bible study as a duration', () => {
  assert.strictEqual(data.activities.map((a) => a.name).join('|'), 'Wake-Up|Family Board Games|Park Trips|Reading Time|Bible Study|Schoolwork');
  assert.strictEqual(data.activities.find((a) => a.id === 'bible').kind, 'duration');
});

test('Schoolwork is a duration with subjects, shown by subject and asked for when logging (decision 131)', () => {
  const s = data.activities.find((a) => a.id === 'school');
  assert.strictEqual(s.kind, 'duration');
  assert.ok(s.subjects.length > 0);
  assert.ok(s.entries.every((l) => s.subjects.some((x) => x.id === l.subject)));
});

test('no points or rewards on the family screens', () => {
  const pages = path.join(dir, 'pages');
  for (const f of ['family.js', 'kids.js', 'chores.js', 'profiles.js', 'game.js']) {
    const src = fs.readFileSync(path.join(pages, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\bpts\b|My Rewards|points/i.test(src), f);
  }
});

test('the calendar shows logged shifts with their own times, for kids too (decision 76)', () => {
  for (const id of ['jen', 'lyra']) {
    const shifts = familyView(data, id).itemsOn('2026-12-18').filter((x) => x.kind === 'shift');
    assert.strictEqual(JSON.stringify(shifts.map((x) => x.hours).sort()), JSON.stringify(['10:00 PM–2:30 AM', '7:00 AM–3:30 PM']));
  }
  // A logged job adds nothing on a date with nothing logged
  assert.ok(!familyView(data, 'jen').itemsOn('2026-12-20').some((x) => x.kind === 'shift' && x.who[0] === 'ray'));
});

test('Shopping for: Likes, Sizes, Right Now and Already Has fold with counts; Gift Notes stays open (decision 116)', () => {
  const c2 = vm.createContext({ URL, location: { replace() {} }, document: { body: { insertAdjacentHTML() {} } } });
  for (const f of ['data.js', 'data-businesses.js', '../../js/shared/charge-match.js', '../../js/shared/purchase-match.js', 'pay.js', 'view.js', 'bill-pay.js', 'family-data.js', 'family-view.js', '../../js/shared/ui.js', '../../js/shared/views.js', '../../js/shared/views-dinner.js', '../../js/shared/activity-figures.js', '../../js/shared/views-activities.js', '../../js/shared/questions.js', '../../js/shared/profile-figures.js', '../../js/shared/views-profiles.js', 'pages/family.js', 'pages/gifts.js']) {
    vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), c2);
    if (f === '../../js/shared/ui.js') c2.CC.pages = c2.CC.pages || {};
  }
  const CC = c2.CC;
  const render = (st = {}) => CC.pages.gifts.render({ v: CC.view(CC.data, 'jen'), data: CC.data, st, ui: CC.ui, arg: 'lyra' });
  const html = render();
  const keys = [...html.matchAll(/data-gb="([a-z]+)"[^>]*aria-expanded="false"/g)].map((m) => m[1]);
  assert.deepStrictEqual(keys, ['likes', 'sizes', 'now', 'has']);
  assert.ok(!html.includes('class="pa"'), 'answers start folded');
  assert.ok(html.includes('id="gnAdd"'), 'Gift Notes stays open');
  assert.ok(render({ gOpen: { sizes: true } }).includes('class="pa"'));
});
