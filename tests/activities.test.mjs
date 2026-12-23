// The Activity Log: its figures, and against the real Worker who may change an entry, the starting activities, the list
// adults keep, archiving and deleting with entries, and backups. Plan: docs/plan/04-family.md (Activity log)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, start } from './phones.mjs';
await import('../public/js/shared/ui.js');
await import('../public/js/shared/activity-figures.js');
const F = globalThis.CC.activity;

const T = '2026-12-23', act = (kind, entries, more) => ({ id: 'a', name: 'A', kind, entries, ...more });
const e = (date, who, more) => ({ id: date + who, date, who, ...more });

test('a month is compared with the same days of the month before, a year with the same days of the year before', () => {
  assert.deepEqual(F.days('month', T), { from: '2026-12-01', to: T, was: { from: '2026-11-01', to: '2026-11-23' } });
  assert.deepEqual(F.days('year', T).was, { from: '2025-01-01', to: '2025-12-23' });
  assert.deepEqual(F.days('month', '2027-01-05').was, { from: '2026-12-01', to: '2026-12-05' });
  assert.equal(F.days('month', '2027-03-31').was.to, '2027-02-28');
  assert.equal(F.days('year', '2028-02-29').was.to, '2027-02-28');
  const games = act('count', [e('2026-12-20', ['x']), e('2026-12-02', ['x']), e('2026-11-24', ['x']), e('2026-11-10', ['x'])]);
  assert.deepEqual(F.sum(games, 'month', T), { v: '2 times', ch: '+1' }, 'Nov 24 is past the same days');
  assert.deepEqual(F.sum(act('count', [e('2026-12-20', ['x'])]), 'month', T), { v: '1 time', ch: '' }, 'nothing to compare in the first month');
});

test('shared time counts each person or the session once, as the activity says (decision 172)', () => {
  const l = [e('2026-12-20', ['x', 'y'], { min: 30, subject: 's1' }), e('2026-12-19', ['x'], { min: 45, subject: 's2', subjectName: 'Latin' })], people = [{ id: 'x' }, { id: 'y' }, { id: 'z' }];
  const each = act('duration', l, { each: true, subjects: [{ id: 's1', name: 'Math' }] }), once = act('duration', l);
  assert.equal(F.sum(each, 'month', T).v, '1 h 45 min');
  assert.equal(F.sum(once, 'month', T).v, '1 h 15 min');
  assert.deepEqual(F.byPerson(each, 'month', T, people), [['x', '1 h 15 min'], ['y', '30 min']]);
  assert.deepEqual(F.byPerson(once, 'month', T, people), []);
  assert.deepEqual(F.bySubject(each, 'month', T), [['Math', '1 h'], ['Latin', '45 min']], 'one off the list keeps its name');
});

test('times average, totals read well, and weeks run Sunday to Sabbath', () => {
  const wake = act('time', [e('2026-12-23', ['x'], { time: '07:10' }), e('2026-12-22', ['x', 'y'], { time: '06:40' }), e('2026-11-01', ['x'], { time: '07:00' })]);
  assert.deepEqual(F.sum(wake, 'month', T), { v: '6:50 AM', ch: '−10 min' });
  assert.deepEqual(F.sum(act('time', []), 'month', T), { v: 'No entries', ch: '' });
  assert.deepEqual([0, 40, 60, 130, 599, 725].map((min) => F.sum(act('duration', [e(T, ['x'], { min })]), 'month', T).v), ['0 min', '40 min', '1 hour', '2 h 10 min', '9 h 59 min', '12 hours']);
  assert.deepEqual([F.time('00:05'), F.time('12:00'), F.time('23:59')], ['12:05 AM', '12:00 PM', '11:59 PM']);
  const w = F.weeks(act('count', [e('2026-12-20', ['x']), e('2026-12-19', ['x']), e('2026-12-13', ['x'])]), T);
  assert.deepEqual(w, { vals: [0, 0, 0, 0, 2, 1], labels: ['Nov 15', 'Nov 22', 'Nov 29', 'Dec 6', 'Dec 13', 'Dec 20'] });
});

const id = (d) => d.phone.me.member;
const all = async (...ds) => { for (const d of [...ds, ...ds]) await d.sync(); };
const family = async () => {
  const { env, jen } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await add(jen, env, 'kid', 'Lyra'), talia = await add(jen, env, 'kid', 'Talia');
  for (const d of [jen, ray, lyra, talia]) d.today = T;
  await jen.activities.begin(); await all(jen, ray, lyra, talia);
  return { env, jen, ray, lyra, talia };
};
const list = async (d) => (await d.activities.load()).list;
const named = async (d, name) => (await list(d)).find((a) => a.name === name);

test('the starting activities are saved once, whichever phones start them, and one deleted for good stays gone', async () => {
  const { jen, ray, lyra } = await family();
  assert.equal(await ray.activities.begin(), 0);
  assert.equal(await lyra.activities.begin(), 0);
  assert.deepEqual((await list(lyra)).map((a) => a.name), ['Wake-Up', 'Family Board Games', 'Park Trips', 'Reading Time', 'Bible Study', 'Schoolwork']);
  const a = await named(jen, 'Park Trips'), l = await jen.activities.log(a, { date: T, who: [id(jen)], note: '' });
  await jen.keep.remove({ kind: 'logType', id: a.id }, 'deleted');
  jen.today = '2027-01-25'; assert.equal(await jen.keep.expire(), 2, 'its entries go with it');
  assert.equal(await jen.store.get(l), null);
  await all(jen, ray);
  assert.equal(await ray.activities.begin(), 0);
  assert.equal(await named(ray, 'Park Trips'), undefined);
});

test('kids log for anyone and change only what they added; an adult changes any; undo puts it back', async () => {
  const { jen, lyra, talia } = await family(), school = await named(lyra, 'Schoolwork');
  const l = await lyra.activities.log(school, { date: T, who: [id(lyra), id(talia)], min: 50, subject: 'Math', subjectName: 'Math' });
  await all(lyra, jen, talia);
  assert.equal(await lyra.store.waiting(), 0, 'taken by the server');
  const at = async (d) => { const [x] = (await named(d, 'Schoolwork')).entries; return [x.min, x.who, x.subject]; };
  const [seen] = (await named(talia, 'Schoolwork')).entries;
  assert.deepEqual([talia, lyra, jen].map((d) => d.activities.canChange(seen)), [false, true, true]);
  const undo = await jen.activities.change(l, { date: T, who: [id(talia)], min: 20, subject: 'Science', subjectName: 'Science' });
  await all(jen, lyra);
  assert.deepEqual(await at(lyra), [20, [id(talia)], 'Science']);
  await undo();
  assert.deepEqual(await at(jen), [50, [id(lyra), id(talia)], 'Math']);
  await lyra.keep.remove({ kind: 'log', id: l }, 'archived'); await all(lyra, jen);
  assert.equal(await lyra.store.waiting(), 0);
  assert.equal((await named(jen, 'Schoolwork')).entries.length, 0);
  assert.deepEqual((await jen.keep.list()).map((x) => [x.kind, x.name, x.people]), [['log', 'Schoolwork, Dec 23', [id(lyra), id(talia)]]]);
});

test('an activity is added and changed; a renamed subject is renamed on its entries, one taken off stays on them', async () => {
  const { jen, lyra } = await family(), school = await named(jen, 'Schoolwork');
  await jen.activities.log(school, { date: T, who: [id(lyra)], min: 50, subject: 'Math', subjectName: 'Math' });
  await jen.activities.log(school, { date: T, who: [id(lyra)], min: 10, subject: 'Spanish', subjectName: 'Spanish' });
  const { undo } = await jen.activities.save({ name: 'School', icon: 'book', kind: 'duration', each: true, subjects: [{ id: 'Math', name: 'Algebra' }, { id: '', name: 'Art' }] }, school.id);
  await all(jen, lyra);
  const now = await named(lyra, 'School');
  assert.deepEqual([now.icon, now.subjects.map((s) => s.name), F.bySubject(now, 'month', T)], ['book', ['Algebra', 'Art'], [['Algebra', '50 min'], ['Spanish', '10 min']]]);
  await undo();
  assert.deepEqual((await named(jen, 'Schoolwork')).subjects, school.subjects);
  const made = await jen.activities.save({ name: 'Chess', icon: 'star', kind: 'count', each: false, subjects: [] });
  assert.equal((await list(jen)).at(-1).name, 'Chess');
  await made.undo();
  assert.equal(await named(jen, 'Chess'), undefined);
});

test('an archived activity takes its entries out of sight and brings them back; an entry of one asks to restore it too', async () => {
  const { jen } = await family(), a = await named(jen, 'Park Trips'), l = await jen.activities.log(a, { date: T, who: [id(jen)], note: '' });
  await jen.activities.log(a, { date: '2026-12-20', who: [id(jen)], note: 'Miller Park' });
  await jen.keep.remove({ kind: 'log', id: l }, 'archived');
  await jen.keep.remove({ kind: 'logType', id: a.id }, 'archived');
  assert.equal(await named(jen, 'Park Trips'), undefined);
  const [ref] = await jen.keep.missing('log', l);
  assert.deepEqual([ref.name, ref.what, ref.options], ['Park Trips', 'Activity', []]);
  await jen.keep.restore({ kind: 'log', id: l }, [{ ref, v: 'too' }], [{ kind: 'logType', id: a.id }]);
  assert.deepEqual((await named(jen, 'Park Trips')).entries.map((x) => x.note), ['', 'Miller Park']);
  assert.deepEqual(await jen.keep.missing('log', l), []);
});

test('a person in an entry is never deleted', async () => {
  const { jen } = await family(), p = await jen.people.add({ role: 'kid', name: 'Bo', birthday: '2021-05-09', color: 'p3' }), { member } = await jen.store.get(p);
  await jen.store.sync();
  assert.equal((await jen.keep.can('person', p)).del, true);
  await jen.activities.log(await named(jen, 'Reading Time'), { date: T, who: [member], min: 15 });
  assert.equal((await jen.keep.can('person', p)).del, false);
});

test('a backup: an activity comes back with its entries, an entry by itself, and all of it in a family set up again', async () => {
  const { jen } = await family(), read = await named(jen, 'Reading Time'), park = await named(jen, 'Park Trips');
  const a = await jen.activities.log(read, { date: T, who: [id(jen)], min: 15 }), b = await jen.activities.log(read, { date: '2026-12-22', who: [id(jen)], min: 25 });
  await jen.activities.log(park, { date: T, who: [id(jen)], note: 'Miller' });
  await jen.activities.save({ name: 'Reading', icon: 'book', kind: 'duration', each: true, subjects: [] }, read.id);
  await jen.store.sync();
  const { text } = await jen.backup.make();
  await jen.store.remove(a);
  for (const r of await jen.store.rows('log')) if (r.body.type === park.id) await jen.store.remove(r.id);
  await jen.store.remove(park.id); await jen.store.sync();
  const got = await jen.backup.open(jen.backup.parse(text));
  assert.deepEqual([got.items.map((r) => r.body.name).sort(), got.along.map((r) => r.body.note)], [['Park Trips', 'Reading Time'], ['Miller']]);
  await jen.backup.restore(got, new Set([park.id]));
  assert.equal((await named(jen, 'Park Trips')).entries.length, 1);
  assert.deepEqual((await named(jen, 'Reading')).entries.map((x) => x.id), [b], 'not chosen, so not back');

  const { jen: again } = await start(), code = await jen.phone.sheet();
  await again.activities.begin(); await again.store.sync();
  const f = again.backup.parse(text), fresh = await again.backup.open(f, code);
  assert.deepEqual(fresh.items.filter((r) => r.kind !== 'person').map((r) => r.body.name), ['Reading'], 'only the one that was changed');
  await again.backup.restore(fresh, new Set(fresh.items.map((r) => r.id)));
  const back = await named(again, 'Reading');
  assert.deepEqual([back.entries.map((x) => [x.min, x.who]), (await named(again, 'Park Trips')).entries.length], [[[15, [id(again)]], [25, [id(again)]]], 1]);
});
