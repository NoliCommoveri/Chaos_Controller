// The guessing game's records. While a game goes on, everything a phone does in it is one record (gameGuess), added and never
// changed, so everyone may send theirs at once and a kid's phone needs no more than adding: { game, what, at, ... }, an
// opening one's own id being the game's. A finished game is one gameRound, by whoever started it: { game, date, at, round,
// subject, scores: [{ lead, with, n }], log }, log being the board games entry it made. What they add up to is
// js/shared/game-figures.js. Plan: docs/plan/05-profiles.md (Family guessing game)
import { localDay } from './people.js';

const V = 1, DAY = 864e5;
const G = () => globalThis.CC.game;

export function createGame({ store, phone, family, activities, today = () => localDay(), now = () => Date.now() }) {
  const me = () => phone.me.member;
  const isAdult = (m) => family.look()?.members.find((x) => x.id === m)?.role === 'adult';
  const send = (game, what, more) => store.put('gameGuess', 'family', { v: V, active: true, ...(game && { game }), what, at: now(), ...more });
  return {
    // The game going on that this person has a place in, or null; and the finished ones, newest first
    async load() {
      const rounds = (await store.rows('gameRound')).map(({ id, addedBy, body: { v, active, gone, ...b } }) => ({ ...b, id, by: addedBy, off: active === false }));
      const moves = (await store.rows('gameGuess')).filter((r) => r.body.at > now() - DAY).map(({ id, addedBy, body: { v, active, ...b } }) => ({ game: id, ...b, id, by: addedBy }));
      // One in Archived & Deleted is still finished
      return { live: G().live(moves, rounds, { me: me(), now: now(), isAdult }), past: rounds.filter((r) => !r.off).sort((a, b) => b.at - a.at) };
    },
    // s: from the setup screen. False when there aren't two teams, or no question to ask
    async open(s, answers, people) {
      const qs = G().questions({ answers, people, subjects: G().subjects(people, s.round, s.subject) });
      if (!qs.length || s.teams.length < 2) return false;
      return send(null, 'open', { date: today(), round: s.round, ...(s.round === 'one' && { subject: s.subject }), teams: s.teams, qs });
    },
    join: (g) => send(g.id, 'join'),
    decline: (g) => send(g.id, 'decline'),
    start: async (g) => g.joined.length > 1 && send(g.id, 'start', { teams: g.joined }),
    guess: (g, a) => send(g.id, 'guess', { i: g.i, a }),
    reveal: (g) => send(g.id, 'reveal', { i: g.i }),
    next: (g) => send(g.id, 'next', { i: g.i + 1 }),
    end: (g) => send(g.id, 'end'),
    // Saves the scores and logs one entry for the players (decision 58), unless that activity is off the list. Returns
    // the activity logged
    async finish(g) {
      const { list, boardGames } = await activities.load(), a = list.find((x) => x.id === boardGames), date = today();
      const log = a && await activities.log(a, { date, who: G().players(g.teams), note: 'Guessing game' });
      await store.put('gameRound', 'family', { v: V, active: true, game: g.id, date, at: now(), round: g.round, ...(g.subject && { subject: g.subject }), scores: G().scores(g), ...(log && { log }) });
      return a ?? null;
    },
  };
}
