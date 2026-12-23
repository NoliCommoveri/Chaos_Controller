// The guessing game: teams, questions and where a game stands; and against the real Worker, a game on four phones that a
// kid started, what a phone can't do in it, its scores and board games entry, and what goes and comes back.
// Plan: docs/plan/05-profiles.md (Family guessing game)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { add, start } from './phones.mjs';
const { game: G } = globalThis.CC;

const P = [{ id: 'jen', name: 'Jen', adult: true, login: true }, { id: 'ray', name: 'Ray', adult: true, login: true }, { id: 'lyra', name: 'Lyra', login: true }, { id: 'bo', name: 'Bo' }, { id: 'deja', name: 'Deja' }];
const ans = (who, q, a, form, opts) => ({ id: who + q, who, topic: 'fun', q, question: q, a, form, opts, date: '2026-12-01' });

test('someone without a phone is always on the team of someone playing', () => {
  const teams = (st) => G.setup(P, st, 'jen').teams.map((t) => [t.lead, ...t.with].join('+')).join(' ');
  assert.equal(teams({}), 'jen+bo ray+deja lyra');
  assert.equal(teams({ mates: { bo: 'lyra' } }), 'jen ray+deja lyra+bo');
  assert.equal(teams({ mates: { bo: 'lyra' }, off: ['lyra', 'deja'] }), 'jen+bo ray', 'their teammate stopped playing');
  assert.equal(teams({ off: ['jen', 'ray', 'lyra'] }), '');
});

test('questions are this-or-that and lists the subjects answered, with four different choices and the right one among them', () => {
  const g = ['Uno', 'Clue', 'Sorry!', 'Chess'], answers = [ans('jen', 'Game', 'Uno', 'pick', g), ans('ray', 'Game', 'Catan', 'pick', g), ans('lyra', 'Game', ' uno', 'pick', g), ans('jen', 'Beach or mountains?', 'Beach', 'this', ['Beach', 'Mountains']),
    ans('jen', 'Coffee or tea?', 'Neither', 'this', ['Coffee', 'Tea']), ans('jen', 'Shoe', '8', 'text'), ans('ray', 'Beach or mountains?', 'Mountains', 'this', ['Beach', 'Mountains'])];
  for (let n = 0; n < 30; n++) {
    const qs = G.questions({ answers, people: P, subjects: ['jen'] });
    assert.deepEqual(qs.map((q) => q.q).sort(), ['Beach or mountains?', 'Game']);
    const pick = qs.find((q) => q.q === 'Game');
    assert.ok(pick.opts.length === 4 && pick.opts.includes('Uno') && pick.opts.includes('Catan') && new Set(pick.opts.map((o) => o.trim().toLowerCase())).size === 4);
    const all = G.questions({ answers, people: P, subjects: G.subjects(P, 'all') });
    assert.equal(new Set(all.slice(0, 3).map((q) => q.who)).size, 3, 'the subjects take turns');
  }
  assert.deepEqual([G.subjects(P, 'kids'), G.subjects(P, 'adults'), G.subjects(P, 'one', 'bo')], [['lyra', 'bo', 'deja'], ['jen', 'ray'], ['bo']]);
});

test('the subject doesn\'t guess, their teammate does; it reveals once everyone has, or when the starter says', () => {
  const open = { id: 'g', by: 'lyra', at: 1, round: 'all', teams: [{ lead: 'jen', with: ['bo'] }, { lead: 'ray', with: [] }, { lead: 'lyra', with: [] }], qs: [{ who: 'bo', q: 'x', a: 'A', opts: ['A', 'B'] }, { who: 'ray', q: 'y', a: 'B', opts: ['A', 'B'] }] };
  let n = 1;
  const moves = [], say = (by, what, more) => { moves.push({ id: `m${n}`, game: 'g', by, what, at: ++n, ...more }); return G.state(open, moves, (m) => m === 'jen'); };
  assert.deepEqual([say('jen', 'join').joined, say('ray', 'decline').declined], [['jen', 'lyra'], ['ray']]);
  say('ray', 'join');
  assert.equal(say('jen', 'start', { teams: ['jen', 'lyra'] }).phase, 'lobby', 'only the starter starts it');
  assert.deepEqual(say('lyra', 'start', { teams: ['jen', 'ray', 'lyra'] }).guessers, ['jen', 'ray', 'lyra'], 'Jen guesses about Bo');
  say('jen', 'guess', { i: 0, a: 'A' }); say('jen', 'guess', { i: 0, a: 'B' }); say('lyra', 'guess', { i: 0, a: 'B' });
  assert.equal(say('jen', 'reveal', { i: 0 }).revealed, false);
  let g = say('ray', 'guess', { i: 0, a: 'A' });
  assert.deepEqual([g.revealed, g.score, g.guesses.jen], [true, { jen: 1, ray: 1, lyra: 0 }, 'A'], 'a first guess stands');
  assert.equal(say('ray', 'next', { i: 1 }).i, 0);
  g = say('lyra', 'next', { i: 1 });
  assert.deepEqual([g.i, g.last, g.guessers, g.revealed], [1, true, ['jen', 'lyra'], false]);
  say('ray', 'guess', { i: 1, a: 'B' }); say('lyra', 'guess', { i: 1, a: 'B' });
  g = say('lyra', 'reveal', { i: 1 });
  assert.deepEqual([g.revealed, g.score], [true, { jen: 1, ray: 1, lyra: 1 }]);
  assert.equal(G.winners(G.scores(g)).length, 3);
  assert.equal(say('ray', 'end').ended, false);
  assert.equal(say('jen', 'end').ended, true, 'an adult may');
});

const T = '2026-12-23', id = (d) => d.phone.me.member;
const all = async (...ds) => { for (const d of [...ds, ...ds]) await d.sync(); };
const people = async (d) => (await d.people.list(T)).map((p) => ({ ...p, id: p.member }));
const live = async (d) => (await d.games.load()).live;
async function family() {
  const { env, jen } = await start(), ray = await add(jen, env, 'adult', 'Ray'), lyra = await add(jen, env, 'kid', 'Lyra'), talia = await add(jen, env, 'kid', 'Talia');
  const { member: bo } = await jen.store.get(await jen.people.add({ role: 'kid', name: 'Bo', birthday: '2021-05-09', color: 'p3' }));
  const ds = [jen, ray, lyra, talia];
  let clock = Date.parse(T + 'T18:00');
  for (const d of ds) { d.today = T; Object.defineProperty(d, 'clock', { get: () => ++clock }); }
  await jen.activities.begin();
  await all(...ds);
  const say = async (d, who, q, a) => d.profiles.answer(who, { topic: 'fun', q, a }, (await d.profiles.load()).questions);
  await say(jen, id(jen), 'Beach or mountains?', 'Beach'); await say(jen, bo, 'Beach or mountains?', 'Mountains'); await say(lyra, id(lyra), 'Beach or mountains?', 'Beach');
  await all(...ds);
  return { env, jen, ray, lyra, talia, bo, ds, later: (ms) => { clock += ms; } };
}
const open = async (d, st = {}) => { const ps = await people(d); return d.games.open(G.setup(ps, st, id(d)), (await d.profiles.load()).answers, ps); };

test('a kid starts a game, everyone plays on their own phone, and it ends with the same scores and one entry', async () => {
  const { jen, ray, lyra, talia, bo, ds } = await family();
  assert.ok(await open(lyra, { mates: { [bo]: id(jen) } }));
  assert.equal(await lyra.games.start(await live(lyra)), false, 'not alone');
  await all(...ds);
  for (const d of [jen, ray]) await d.games.join(await live(d));
  await talia.games.decline(await live(talia));
  assert.equal(await live(talia), null);
  await all(...ds);
  const g = await live(lyra);
  assert.deepEqual([g.joined.length, g.declined], [3, [id(talia)]]);
  await lyra.games.start(g); await all(...ds);
  assert.equal(await live(talia), null, 'not in it');
  for (let n = 0; n < 3; n++) {
    const q = (await live(jen)).q;
    for (const d of [jen, ray, lyra]) { const s = await live(d); assert.equal(s.guessers.includes(id(d)), q.who !== id(d)); if (q.who !== id(d)) await d.games.guess(s, d === ray ? q.opts.find((o) => o !== q.a) : q.a); }
    await all(...ds);
    for (const d of [jen, ray, lyra]) assert.equal((await live(d)).revealed, true);
    if (n < 2) await lyra.games.next(await live(lyra)); else assert.equal((await lyra.games.finish(await live(lyra))).name, 'Family Board Games');
    await all(...ds);
  }
  for (const d of ds) {
    assert.equal(await d.store.waiting(), 0, 'taken by the server');
    const { live: none, past } = await d.games.load();
    assert.equal(none, null);
    assert.deepEqual(past.map((r) => [r.round, r.date, Object.fromEntries(r.scores.map((s) => [s.lead, s.n]))]), [['all', T, { [id(jen)]: 2, [id(ray)]: 0, [id(lyra)]: 2 }]]);
  }
  const acts = await jen.activities.load(), log = acts.list.find((a) => a.id === acts.boardGames).entries;
  assert.deepEqual(log.map((l) => [l.note, l.by, [...l.who].sort()]), [['Guessing game', id(lyra), [id(jen), id(ray), id(lyra), bo].sort()]]);
});

test('only the starter or an adult ends a game, and one left alone runs out', async () => {
  const { jen, ray, lyra, talia, ds, later } = await family();
  await open(lyra); await all(...ds);
  await talia.games.end(await live(talia)); await all(...ds);
  assert.ok(await live(ray));
  await ray.games.end(await live(ray)); await all(...ds);
  for (const d of ds) assert.equal(await live(d), null);
  await open(jen); await all(...ds);
  assert.ok(await live(lyra));
  later(61 * 60 * 1000);
  assert.equal(await live(lyra), null);
});

test('there\'s no game without two teams or an answer to guess', async () => {
  const { jen, ray, lyra, talia, bo } = await family();
  assert.equal(await open(jen, { off: [ray, lyra, talia].map(id) }), false);
  assert.equal(await open(jen, { round: 'one', subject: id(talia) }), false);
  assert.ok(await open(jen, { round: 'one', subject: bo }));
});

test('a finished game goes to Archived & Deleted and back, never comes back to life, and restores from a backup', async () => {
  const { jen, lyra, ds } = await family();
  await open(jen, { round: 'one', subject: id(jen) }); await all(...ds);
  await lyra.games.join(await live(lyra)); await all(...ds);
  await jen.games.start(await live(jen)); await jen.games.finish(await live(jen)); await all(...ds);
  const past = async (d) => (await d.games.load()).past, [r] = await past(jen), item = { kind: 'gameRound', id: r.id };
  await jen.keep.remove(item, 'deleted'); await all(...ds);
  assert.deepEqual([await past(lyra), await live(lyra), (await jen.keep.list()).map((e) => [e.name, e.label ?? jen.keep.KINDS[e.kind].label])], [[], null, [['Guessing Game, Dec 23', 'Guessing Game']]]);
  await jen.keep.restore(item); await all(...ds);
  assert.equal((await past(lyra)).length, 1);
  const { text } = await jen.backup.make();
  await jen.keep.remove(item, 'deleted'); jen.today = '2027-02-01';
  await jen.keep.expire(); await jen.sync();
  assert.deepEqual([(await jen.store.rows('gameRound')).length, (await jen.store.rows('gameGuess')).length], [0, 0]);
  const got = await jen.backup.open(jen.backup.parse(text));
  assert.deepEqual(got.items.map((x) => x.kind), ['gameRound']);
  await jen.backup.restore(got, new Set([r.id])); await all(...ds);
  assert.deepEqual((await past(lyra))[0].scores, r.scores);
});
