// The dinner planner against the real Worker: who may set a night, two phones on the same night, clearing and undo,
// meals and people that go while nights still name them, and weeks. Plan: docs/plan/04-family.md (Dinner planner)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, start } from './phones.mjs';
await import('../public/js/shared/ui.js');
await import('../public/js/shared/views-dinner.js');
const { ui, views } = globalThis.CC;

const id = (d) => d.phone.me.member;
const meal = (d, name) => d.dinner.add({ name, tags: ['Pasta'], likes: [] });
const night = async (d, date) => { const n = (await d.dinner.load()).nights[date]; return n && [n.m?.name ?? null, n.cook, n.helpers]; };
const family = async () => {
  const { env, jen } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await add(jen, env, 'kid', 'Lyra'), talia = await add(jen, env, 'kid', 'Talia');
  for (const d of [jen, ray, lyra, talia]) { d.today = '2026-12-20'; await d.sync(); }
  return { env, jen, ray, lyra, talia };
};
const all = async (...ds) => { for (const d of [...ds, ...ds]) await d.sync(); };
const D = '2026-12-22';

test('a kid sets an open night and changes only their own; an adult changes any', async () => {
  const { jen, lyra, talia } = await family();
  const tacos = await meal(jen, 'Tacos'), soup = await meal(lyra, 'Soup');
  await all(jen, lyra, talia);
  assert.ok(await lyra.dinner.set(D, { meal: tacos }));
  await lyra.dinner.set(D, { cook: (x) => [...x, id(lyra)] });
  await all(lyra, jen, talia);
  assert.deepEqual(await night(jen, D), ['Tacos', [id(lyra)], []]);
  assert.equal(await talia.dinner.set(D, { meal: soup }), null, 'set by a sibling');
  const { nights, meals } = await talia.dinner.load();
  assert.deepEqual([talia.dinner.canSet(nights[D]), lyra.dinner.canSet(nights[D]), jen.dinner.canSet(nights[D])], [false, true, true]);
  assert.deepEqual(meals.filter(lyra.dinner.canChange).map((m) => m.name), ['Soup']);
  await jen.dinner.set(D, { meal: soup }); await all(jen, lyra);
  assert.deepEqual(await night(lyra, D), ['Soup', [id(lyra)], []]);
  await lyra.dinner.set(D, { meal: tacos }); await all(lyra, jen);
  assert.deepEqual((await night(jen, D))[0], 'Tacos', 'still theirs to change');
});

test('a kid picks the meal for a night an adult has only put a cook on', async () => {
  const { jen, lyra } = await family(), tacos = await meal(jen, 'Tacos');
  await jen.dinner.set(D, { cook: () => [id(jen)] });
  await all(jen, lyra);
  await lyra.dinner.set(D, { meal: tacos });
  assert.deepEqual((await lyra.store.sync()).changed >= 0, true);
  await all(lyra, jen);
  for (const d of [jen, lyra]) assert.deepEqual(await night(d, D), ['Tacos', [id(jen)], []]);
  assert.equal(await lyra.store.waiting(), 0, 'nothing refused by the server');
});

test('two phones set the same night at once: an adult\'s shows over a kid\'s, the first of two kids\'', async () => {
  const { jen, lyra, talia } = await family(), [a, b, c] = [await meal(jen, 'A'), await meal(jen, 'B'), await meal(jen, 'C')];
  await all(jen, lyra, talia);
  await lyra.dinner.set(D, { meal: a }); await new Promise((r) => setTimeout(r, 3)); await talia.dinner.set(D, { meal: b });
  await all(talia, lyra, jen);
  for (const d of [jen, lyra, talia]) assert.equal((await night(d, D))[0], 'A');
  const E = '2026-12-23';
  await jen.dinner.set(E, { meal: c }); await lyra.dinner.set(E, { meal: a });
  await all(lyra, jen, talia);
  for (const d of [jen, lyra, talia]) assert.equal((await night(d, E))[0], 'C');
  await jen.dinner.clear(D); await all(jen, talia);
  assert.equal(await night(talia, D), undefined, 'cleared, not down to the one underneath');
});

test('clearing and setting undo; two quick taps both count', async () => {
  const { jen } = await family(), tacos = await meal(jen, 'Tacos'), soup = await meal(jen, 'Soup');
  const undoSet = await jen.dinner.set(D, { meal: tacos });
  await Promise.all([jen.dinner.set(D, { cook: (x) => [...x, 'a'] }), jen.dinner.set(D, { cook: (x) => [...x, 'b'] })]);
  assert.deepEqual(await night(jen, D), ['Tacos', ['a', 'b'], []]);
  const undoChange = await jen.dinner.set(D, { meal: soup });
  await undoChange();
  assert.equal((await night(jen, D))[0], 'Tacos');
  const undo = await jen.dinner.clear(D);
  assert.equal(await night(jen, D), undefined);
  await undo();
  assert.deepEqual(await night(jen, D), ['Tacos', ['a', 'b'], []]);
  await undoSet();
  assert.equal(await night(jen, D), undefined);
});

test('a meal that goes: coming nights take another or none, past ones keep its name for good, and it undoes', async () => {
  const { jen } = await family(), tacos = await meal(jen, 'Tacos'), soup = await meal(jen, 'Soup'), P = '2026-12-18', item = { kind: 'meal', id: tacos };
  for (const d of [P, D, '2026-12-23']) await jen.dinner.set(d, { meal: tacos });
  const refs = await jen.keep.uses('meal', tacos);
  assert.deepEqual(refs.map((r) => [r.date, r.what, r.options.map((o) => o.label), r.none]), [[D, 'Meal', ['Soup'], true], ['2026-12-23', 'Meal', ['Soup'], true]]);
  const undo = await jen.keep.remove(item, 'deleted', [{ ref: refs[0], v: soup }, { ref: refs[1], v: 'none' }]);
  assert.deepEqual([(await night(jen, P))[0], (await night(jen, D))[0], (await night(jen, '2026-12-23'))[0]], ['Tacos', 'Soup', null]);
  assert.deepEqual((await jen.keep.list()).map((e) => [e.kind, e.state, e.name]), [['meal', 'deleted', 'Tacos']]);
  await undo();
  assert.deepEqual([(await night(jen, D))[0], (await night(jen, '2026-12-23'))[0]], ['Tacos', 'Tacos']);
  await jen.keep.remove(item, 'deleted'); jen.today = '2027-01-25'; await jen.keep.expire();
  assert.equal(await jen.store.get(tacos), null);
  assert.equal((await night(jen, P))[0], 'Tacos');
});

test('a person who goes: their coming nights take another or none; one named on a dinner is never deleted', async () => {
  const { jen } = await family(), p = await jen.people.add({ role: 'kid', name: 'Bo', birthday: '2021-05-09', color: 'p3' }), { member } = await jen.store.get(p);
  await jen.store.sync();
  assert.equal((await jen.keep.can('person', p)).del, true);
  await jen.dinner.set(D, { cook: () => [id(jen), member], helpers: () => [member] });
  assert.equal((await jen.keep.can('person', p)).del, false);
  const refs = await jen.keep.uses('person', p);
  assert.deepEqual(refs.map((r) => [r.date, r.what]), [[D, 'Cook'], [D, 'Helper']]);
  assert.ok(refs[0].options.every((o) => o.id !== member && o.id !== id(jen)));
  const undo = await jen.keep.remove({ kind: 'person', id: p }, 'archived', [{ ref: refs[0], v: 'none' }, { ref: refs[1], v: id(jen) }]);
  assert.deepEqual(await night(jen, D), [null, [id(jen)], [id(jen)]]);
  await undo();
  assert.deepEqual(await night(jen, D), [null, [id(jen), member], [member]]);
});

test('a backup brings dinners back with their meals, but not nights that were cleared', async () => {
  const { jen } = await family(), tacos = await meal(jen, 'Tacos');
  await jen.dinner.set(D, { meal: tacos }); await jen.dinner.set('2026-12-23', { meal: tacos }); await jen.dinner.clear('2026-12-23');
  await jen.store.sync();
  const { text } = await jen.backup.make();
  for (const r of [...await jen.store.rows('dinner'), ...await jen.store.rows('meal')]) await jen.store.remove(r.id);
  await jen.store.sync();
  const got = await jen.backup.open(jen.backup.parse(text));
  assert.deepEqual([got.items.map((r) => r.kind), got.along.map((r) => r.body.date)], [['meal'], [D]]);
  await jen.backup.restore(got, new Set([tacos]));
  assert.equal((await night(jen, D))[0], 'Tacos');
});

test('eating out: a place or none, no cook, a kid on an open night, and back to a meal', async () => {
  const { jen, lyra, talia } = await family(), tacos = await meal(jen, 'Tacos');
  await all(jen, lyra, talia);
  const at = async (d) => { const n = (await d.dinner.load()).nights[D]; return [n.out, n.place, n.m?.name, n.cook]; };
  await lyra.dinner.set(D, { cook: () => [id(lyra)] });
  const undo = await lyra.dinner.set(D, { out: '' });
  assert.deepEqual(await at(lyra), [true, '', undefined, []]);
  await undo();
  assert.deepEqual(await at(lyra), [false, '', undefined, [id(lyra)]]);
  await lyra.dinner.set(D, { out: 'Olive Garden' }); await all(lyra, jen, talia);
  assert.deepEqual(await at(talia), [true, 'Olive Garden', undefined, []]);
  assert.equal(await talia.dinner.set(D, { meal: tacos }), null, 'no longer open');
  assert.equal(talia.dinner.canSet((await talia.dinner.load()).nights[D]), false);
  await jen.dinner.set(D, { meal: tacos }); await all(jen, talia);
  assert.deepEqual(await at(talia), [false, '', 'Tacos', []]);
  assert.match(views.dinner.tonight({ d: { date: D, m: null, out: true, place: 'A & B', cook: [] }, person: () => null, all: () => false }), /Eating Out<.*A &amp; B/);
});

test('weeks run Sunday to Sabbath, across months and clock changes', () => {
  assert.deepEqual(ui.week('2026-12-19'), ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19']);
  assert.equal(ui.weekStart('2026-12-20'), '2026-12-20');
  assert.deepEqual(ui.week('2027-03-14').map(ui.dow), ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath']);
  assert.deepEqual([ui.span('2026-12-13', '2026-12-19'), ui.span('2026-12-27', '2027-01-02')], ['Dec 13 – 19', 'Dec 27 – Jan 2']);
  const n = (date, m) => ({ date, m, cook: [], helpers: [] }), week = [n('2026-12-20', {}), n('2026-12-21', null), n('2026-12-22', {}), n('2026-12-23', null)];
  assert.equal(views.dinner.toPlan(week, '2026-12-22').date, '2026-12-23');
  assert.equal(views.dinner.toPlan(week, '2026-12-24'), undefined);
});

test('no screen names the seventh day anything but Sabbath', async () => {
  const { readdirSync, readFileSync } = await import('node:fs'), root = new URL('../public/', import.meta.url);
  for (const f of readdirSync(root, { recursive: true }).filter((x) => /\.js$/.test(x) && !/vendor|core\/dates\.js/.test(x))) assert.doesNotMatch(readFileSync(new URL(f, root), 'utf8'), /\bSat\b|\bSaturdays?\b/, f);
});
