// Guessing Game: setting one up, who's in, each question on everyone's own phone, the scores and past games; and its card
// for Home, Family and Profiles. While it's open this phone asks for the others' moves every two seconds and its screen
// stays on. What it looks like is js/shared/views-game.js; the records, js/core/game.js.
// Plan: docs/plan/05-profiles.md (Family guessing game)
import { members, person } from './accounts.js';
import { keepButtons } from './keep.js';

const { ui, views: V, game: G } = globalThis.CC;
const W = V.game, EVERY = 2000;
const view = (app) => ({ people: members(app), person: person(app, true), me: app.phone.me.member, adult: app.phone.me.role === 'adult' });
const failed = (app, e) => { console.error(e); app.toast(app.says(e)); };
// A move: saved here, shown, and sent to the others at once
const move = (app, fn) => async (v) => {
  try { if (await fn(v) === false) return; await app.load(); app.refresh(); app.quick(); } catch (e) { failed(app, e); }
};

export const gameCard = (app, always) => W.card(view(app), app.game.live, always);
export function bindGame(m, app) {
  const g = app.game.live;
  W.bind(m, { join: async () => { await move(app, () => app.games.join(g))(); app.go('game'); }, decline: move(app, () => app.games.decline(g)) });
}

let timer = null, awake = null;
const stayOn = async () => { try { if (!awake || awake.released) awake = await navigator.wakeLock?.request('screen'); } catch { /* the phone may refuse */ } };

export const game = {
  tab: 'family',
  back: 'profiles',
  title: 'Guessing Game',
  enter({ app, st }) {
    st.seen = null; st.open = null;
    app.quick();
    clearInterval(timer);
    timer = setInterval(() => { if (document.hidden || !app.phone.isOpen()) return; app.quick(); if (app.game.live) stayOn(); }, EVERY);
  },
  leave() { clearInterval(timer); timer = null; awake?.release?.().catch(() => {}); awake = null; },
  render({ app, st }) {
    const x = view(app), { live, past } = app.game;
    if (live) { if (live.phase === 'play') st.seen = live.id; return W.screen(x, live); }
    const over = st.seen && past.find((r) => r.game === st.seen); // the one just played
    return over ? W.over(x, over) : W.setup(x, G.setup(x.people, st, x.me), past, st.open);
  },
  bind(m, { app, st }) {
    const g = app.game.live, x = view(app), s = G.setup(x.people, st, x.me), games = app.games;
    m.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
      const { chip, v } = b.dataset;
      if (chip.startsWith('mate-')) st.mates = { ...st.mates, [chip.slice(5)]: v }; else st[chip] = v;
      app.refresh();
    }));
    W.bind(m, {
      player: (id) => { st.off = s.off.includes(id) ? s.off.filter((y) => y !== id) : [...s.off, id]; app.refresh(); },
      invite: move(app, async () => { if (!await games.open(s, app.answers, x.people)) { app.toast('Not enough answers or players'); return false; } }),
      fold: () => { st.open = { past: !st.open?.past }; app.refresh(); },
      more: () => { st.open = { past: true, more: true }; app.refresh(); },
      past: (id) => { const r = app.game.past.find((y) => y.id === id); app.sheet('Guessing Game', W.past(x, r), (body) => { if (x.adult) keepButtons(app, body, { kind: 'gameRound', id, name: `Guessing Game, ${ui.date(r.date)}` }); }); },
      join: move(app, () => games.join(g)), decline: move(app, () => games.decline(g)),
      start: move(app, async () => { if (!await games.start(g)) { app.toast('Not enough players'); return false; } }),
      guess: move(app, (a) => games.guess(g, a)), reveal: move(app, () => games.reveal(g)), end: move(app, () => games.end(g)),
      next: move(app, async () => {
        if (!g.last) return games.next(g);
        const a = await games.finish(g);
        if (a) app.toast(`Logged: ${a.name}`);
      }),
      again: () => { st.seen = null; app.refresh(); },
    });
  },
};
