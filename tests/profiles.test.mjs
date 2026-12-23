// Profiles: the newest answers and the quiz's next question, and against the real Worker who answers, suggests, writes and
// sees gift notes and changes questions; archiving, deleting and backups. Plan: docs/plan/05-profiles.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, start } from './phones.mjs';
await import('../public/js/shared/questions.js');
await import('../public/js/shared/profile-figures.js');
const P = globalThis.CC.profile, { START, TOPICS } = globalThis.CC.questions;
const T = '2026-12-23';

test('the starter questions are about 100, all different, each answerable and in a topic', () => {
  assert.ok(START.length >= 95 && START.length <= 120);
  assert.equal(new Set(START.map((x) => x.q.toLowerCase())).size, START.length);
  for (const x of START) {
    assert.ok(TOPICS.some(([k]) => k === x.topic));
    assert.equal(x.opts.length >= (x.form === 'pick' ? 3 : 2), x.form === 'this' || x.form === 'pick', x.q);
    assert.equal(new Set(x.opts).size, x.opts.length);
  }
});

test('a profile shows each question\'s newest answer with the older ones under it, however the question was typed', () => {
  const a = (q, v, date, more) => ({ id: q + date, who: 'x', topic: 'fun', q, a: v, date, ...more });
  const l = P.latest([a('Favorite color', 'Purple', '2022-08-12'), a('favorite color ', 'Teal', '2026-08-10', { question: 'c' }), a('Pet', 'Dog', '2026-01-01'), { ...a('Pet', 'Cat', T), who: 'y' }], 'x');
  assert.deepEqual(l.map((x) => [x.a, x.old.map((o) => o.a)]), [['Teal', ['Purple']], ['Dog', []]]);
});

test('the quiz asks by age, the family\'s own first, and leaves out what was answered this year or skipped this month', () => {
  const q = (id, topic, more) => ({ id, topic, q: id, ...more }), questions = [q('a', 'food'), q('b', 'food', { ages: 11 }), q('c', 'fun'), q('own', 'food', { by: 'z' })];
  const ask = (more) => P.next({ questions, answers: [], p: { id: 'x', age: 12 }, today: T, ...more })?.id;
  assert.equal(ask(), 'own');
  assert.equal(ask({ passed: ['own'] }), 'c', 'topics take turns');
  assert.equal(ask({ passed: ['own', 'c', 'a'] }), 'b');
  assert.equal(ask({ passed: ['own', 'c', 'a'], p: { id: 'x', age: 5 } }), 'own', 'not for a 5-year-old, so what was passed comes round');
  assert.equal(ask({ skipped: { own: '2026-12-01' } }), 'a');
  assert.equal(ask({ skipped: { own: '2026-11-01' } }), 'own');
  const said = (date) => [{ id: '1', who: 'x', topic: 'food', q: 'own', question: 'own', a: 'y', date }];
  assert.equal(ask({ answers: said('2026-03-01') }), 'a');
  assert.equal(ask({ answers: said('2025-12-01') }), 'own');
  assert.equal(P.next({ questions: [], answers: [], p: { id: 'x' }, today: T }), null);
});

const id = (d) => d.phone.me.member;
const all = async (...ds) => { for (const d of [...ds, ...ds]) await d.sync(); };
async function family() {
  const { env, jen } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await add(jen, env, 'kid', 'Lyra'), talia = await add(jen, env, 'kid', 'Talia');
  const { member: bo } = await jen.store.get(await jen.people.add({ role: 'kid', name: 'Bo', birthday: '2021-05-09', color: 'p3' }));
  for (const d of [jen, ray, lyra, talia]) d.today = T;
  await all(jen, ray, lyra, talia);
  return { env, jen, ray, lyra, talia, bo };
}
const load = (d) => d.profiles.load();
const answers = async (d, who) => P.latest((await load(d)).answers, who);
const say = async (d, who, topic, q, a) => d.profiles.answer(who, { topic, q, a }, (await load(d)).questions);
const none = async (...ds) => { for (const d of ds) assert.equal(await d.store.waiting(), 0, 'taken by the server'); };

test('each person answers for themselves, an adult for a kid without a phone; a changed answer keeps the one before', async () => {
  const { jen, lyra, talia, bo } = await family(), people = await lyra.people.list(), as = (m) => { const p = people.find((x) => x.member === m); return { ...p, id: m }; };
  assert.deepEqual([[lyra, id(lyra)], [lyra, bo], [jen, bo], [jen, id(lyra)]].map(([d, m]) => d.profiles.canAnswer(as(m))), [true, false, true, false]);
  await say(lyra, id(lyra), 'fun', 'favorite color', 'Purple'); await say(jen, bo, 'food', 'Favorite dinner', 'Spaghetti');
  await all(lyra, jen, talia); await none(lyra, jen);
  let [a] = await answers(lyra, id(lyra));
  assert.deepEqual([a.q, a.a, a.by, !!a.question], ['Favorite color', 'Purple', undefined, true]);
  assert.equal((await answers(talia, bo))[0].by, id(jen));
  // The same day it's a correction; later it's a new answer
  await lyra.profiles.changeAnswer(a, { topic: 'fun', q: a.q, a: 'Violet' }, (await load(lyra)).questions);
  [a] = await answers(lyra, id(lyra));
  assert.deepEqual([a.a, a.old.length], ['Violet', 0]);
  lyra.today = '2027-02-01';
  const undo = await lyra.profiles.changeAnswer(a, { topic: 'now', q: a.q, a: 'Teal' }, (await load(lyra)).questions);
  await all(lyra, jen); await none(lyra);
  [a] = await answers(jen, id(lyra));
  assert.deepEqual([a.a, a.topic, a.old.map((x) => [x.a, x.date, x.topic])], ['Teal', 'now', [['Violet', T, 'now']]]);
  await undo(); await all(lyra, jen); await none(lyra);
  [a] = await answers(jen, id(lyra));
  assert.deepEqual([a.a, a.topic, a.old], ['Violet', 'fun', []]);
});

test('a suggestion waits until it\'s confirmed or corrected, also by a kid, and comes back with Undo', async () => {
  const { jen, lyra, talia } = await family(), qs = (await load(talia)).questions, waiting = async (d) => (await load(d)).suggested.map((s) => s.a);
  await talia.profiles.suggest(id(lyra), { topic: 'food', q: 'Favorite snack', a: 'Takis' });
  await all(talia, lyra, jen);
  const [s] = (await load(lyra)).suggested;
  assert.deepEqual([s.about, s.by, await answers(lyra, id(lyra))], [id(lyra), id(talia), []]);
  const undo = await lyra.profiles.answer(id(lyra), { ...s, a: 'Pretzels' }, qs, { suggestion: s.id });
  await all(lyra, talia, jen); await none(lyra);
  assert.deepEqual([await waiting(talia), await waiting(jen), (await answers(talia, id(lyra)))[0].a], [[], [], 'Pretzels']);
  await undo(); await all(lyra, talia); await none(lyra);
  assert.deepEqual([await waiting(talia), await waiting(lyra)], [['Takis'], ['Takis']]);
  const back = await talia.profiles.suggest(id(jen), { topic: 'now', q: 'Favorite song', a: 'X' });
  await talia.sync(); await back(); await all(talia, jen); await none(talia);
  assert.deepEqual(await waiting(jen), ['Takis']);
});

test('a gift note never reaches the screen of the person it\'s about, archived or in a backup either; kids change only their own', async () => {
  const { jen, ray, lyra, talia } = await family(), notes = async (d) => (await load(d)).notes.map((g) => g.text);
  await lyra.profiles.note(id(jen), { text: 'Cozy', status: 'idea' }); await ray.profiles.note(id(lyra), { text: 'Yarn', status: 'given' });
  await all(lyra, ray, jen, talia); await none(lyra);
  assert.deepEqual([await notes(jen), await notes(lyra), (await notes(talia)).sort(), (await notes(ray)).sort()], [['Yarn'], ['Cozy'], ['Cozy', 'Yarn'], ['Cozy', 'Yarn']]);
  const g = (await load(talia)).notes.find((x) => x.text === 'Cozy');
  assert.deepEqual([talia, lyra, ray].map((d) => d.profiles.canNote(g)), [false, true, true]);
  await lyra.profiles.changeNote(g.id, { status: 'bought' }); await all(lyra, ray); await none(lyra);
  assert.equal((await load(ray)).notes.find((x) => x.id === g.id).status, 'bought');
  await ray.keep.remove({ kind: 'giftNote', id: g.id }, 'archived'); await all(ray, jen);
  assert.deepEqual([(await jen.keep.list()).length, (await ray.keep.list()).map((e) => [e.name, e.people])], [0, [['Cozy', [id(jen)]]]]);
  const { text } = await jen.backup.make();
  await ray.store.remove(g.id); await all(ray, jen);
  assert.deepEqual((await jen.backup.open(jen.backup.parse(text))).items, []);
});

test('questions: a kid adds and changes their own, an adult changes or removes any, and one deleted for good stays gone', async () => {
  const { jen, lyra, talia } = await family(), n = START.length, q = async (d, words) => (await load(d)).questions.find((x) => x.q === words);
  assert.equal((await load(lyra)).questions.length, n, 'there before any phone saves one');
  await lyra.profiles.question({ topic: 'fun', q: 'Zoo or aquarium?', form: 'this', opts: ['Zoo', 'Aquarium'], ages: 0 });
  await all(lyra, jen, talia); await none(lyra);
  const own = await q(talia, 'Zoo or aquarium?'), shirt = await q(jen, 'Shirt');
  assert.deepEqual([[talia, own], [lyra, own], [jen, own], [lyra, shirt], [jen, shirt]].map(([d, x]) => d.profiles.canQuestion(x)), [false, true, true, false, true]);
  const undo = await jen.profiles.question({ ...shirt, by: undefined, id: undefined, ages: 11 }, shirt.id);
  await all(jen, lyra);
  assert.deepEqual([(await q(lyra, 'Shirt')).ages, (await load(lyra)).questions.length], [11, n + 1]);
  await undo(); assert.equal((await q(jen, 'Shirt')).ages, 0);
  const hat = await q(jen, 'Hat'), put = await jen.keep.remove({ kind: 'profileQuestion', id: hat.id }, 'deleted');
  await all(jen, lyra);
  assert.equal(await q(lyra, 'Hat'), undefined);
  assert.deepEqual((await jen.keep.list()).map((e) => [e.kind, e.name]), [['profileQuestion', 'Hat size']]);
  await put(); assert.ok(await q(jen, 'Hat'));
  await jen.keep.remove({ kind: 'profileQuestion', id: hat.id }, 'deleted');
  jen.today = '2027-01-25'; assert.equal(await jen.keep.expire(), 1);
  await all(jen, lyra);
  assert.deepEqual([await q(jen, 'Hat'), await q(lyra, 'Hat')], [undefined, undefined]);
});

test('an answer goes and comes back with its older ones, and takes the suggestion it settled with it when it\'s gone for good', async () => {
  const { jen, talia } = await family();
  await talia.profiles.suggest(id(jen), { topic: 'fun', q: 'Favorite color', a: 'Red' }); await all(talia, jen);
  const { suggested: [s], questions } = await load(jen);
  await jen.profiles.answer(id(jen), s, questions, { suggestion: s.id });
  jen.today = '2026-12-30'; await say(jen, id(jen), 'fun', 'Favorite color', 'Blue');
  const [a] = await answers(jen, id(jen)), item = { kind: 'profileAnswer', id: a.id }, also = a.old.map((x) => ({ kind: 'profileAnswer', id: x.id }));
  assert.equal(also.length, 1);
  await jen.keep.remove(item, 'archived', [], also);
  assert.deepEqual([await answers(jen, id(jen)), (await jen.keep.list()).map((e) => e.name)], [[], ['Favorite color']]);
  await jen.keep.restore(item);
  assert.deepEqual((await answers(jen, id(jen))).map((x) => [x.a, x.old.map((o) => o.a)]), [['Blue', ['Red']]]);
  await jen.keep.remove(item, 'deleted', [], also);
  jen.today = '2027-02-20'; assert.equal(await jen.keep.expire(), 2);
  await all(jen, talia);
  assert.deepEqual([(await load(talia)).suggested, (await jen.store.rows('profileAnswer')).length], [[], 0]);
});

test('a meal starts with whoever has it as their favorite dinner; a person someone suggested an answer about is never deleted', async () => {
  const { jen, lyra, bo } = await family();
  await say(lyra, id(lyra), 'food', 'Favorite dinner', 'taco tuesday'); await all(lyra, jen);
  const people = (await jen.people.list()).map((p) => ({ ...p, id: p.member })), { answers: list } = await load(jen);
  assert.deepEqual([P.favorites(list, people, 'Taco Tuesday'), P.favorites(list, people, 'Tacos'), P.favorites(list, people, '')], [[id(lyra)], [], []]);
  const rec = (await jen.people.list()).find((p) => p.member === bo).id;
  assert.equal((await jen.keep.can('person', rec)).del, true);
  await jen.profiles.suggest(bo, { topic: 'fun', q: 'Pet', a: 'Dog' });
  assert.equal((await jen.keep.can('person', rec)).del, false);
});

test('a backup into a family set up again: answers, notes, waiting suggestions and changed questions, pointed at the new people', async () => {
  const { jen, bo } = await family();
  await say(jen, bo, 'food', 'Favorite dinner', 'Pizza'); await jen.profiles.note(bo, { text: 'Bike', status: 'idea' });
  await jen.profiles.suggest(bo, { topic: 'fun', q: 'Pet', a: 'Dog' }); await jen.profiles.suggest(bo, { topic: 'fun', q: 'Favorite color', a: 'Red' });
  const settled = (await load(jen)).suggested.find((s) => s.a === 'Red'); await jen.profiles.answer(bo, settled, (await load(jen)).questions, { suggestion: settled.id });
  const hat = (await load(jen)).questions.find((x) => x.q === 'Hat'); await jen.profiles.question({ q: 'Cap', ask: undefined }, hat.id);
  await jen.store.sync();
  const { text } = await jen.backup.make(), { jen: again } = await start();
  const got = await again.backup.open(again.backup.parse(text), await jen.phone.sheet());
  assert.deepEqual(got.items.filter((r) => r.kind !== 'person').map((r) => r.kind).sort(), ['giftNote', 'profileAnswer', 'profileAnswer', 'profileQuestion']);
  await again.backup.restore(got, new Set(got.items.map((r) => r.id)));
  const now = (await again.people.list()).find((p) => p.name === 'Bo').member, l = await load(again);
  assert.deepEqual([P.latest(l.answers, now).map((a) => [a.a, a.by]).sort(), l.notes.map((g) => [g.text, g.about]), l.suggested.map((s) => [s.a, s.about]), l.questions.some((x) => x.q === 'Cap'), l.questions.length], [[['Pizza', id(again)], ['Red', id(again)]], [['Bike', now]], [['Dog', now]], true, START.length]);
});
