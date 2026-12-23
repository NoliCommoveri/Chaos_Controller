/* Guessing Game, everyone on their own phone: setting one up, who's in, each question, the scores and past games. View as
   shows any player's phone; while the page is open the other players join, answer and move it on by themselves. A
   finished game logs one Family board games entry with the players (decision 58). The rules are
   public/js/shared/game-figures.js; what it looks like, public/js/shared/views-game.js.
   Plan: docs/plan/05-profiles.md ("Family guessing game") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam, game: G } = CC;
  const W = CC.views.game;

  function finish(c, g, by) {
    const { data } = c, games = data.activities.find((a) => a.id === 'games'), at = Date.now();
    if (games) games.entries.unshift({ id: 'lg' + at, date: data.today, who: G.players(g.teams), note: 'Guessing game', by });
    data.gameRounds.unshift({ id: 'gm' + at, game: g.id, date: data.today, at, round: g.round, subject: g.subject, scores: G.scores(g) });
    return games;
  }

  // The other players' phones, one move at a time
  let timer = null;
  function others(c) {
    clearTimeout(timer);
    const g = fam.gameNow(c), me = c.v.viewer.id;
    if (!g) return;
    const go = (wait, fn) => { timer = setTimeout(() => { if (location.hash === '#game' && CC.app.state.viewer === me) { fn(); c.app.refresh(); } }, wait); };
    if (g.phase === 'lobby') {
      const next = g.teams.map((t) => t.lead).find((id) => id !== me && !g.joined.includes(id) && !g.declined.includes(id));
      if (next) go(1500, () => fam.gameMove(c, g, 'join', {}, next));
      else if (g.starter !== me && g.joined.includes(me)) go(1500, () => fam.gameMove(c, g, 'start', { teams: g.joined }, g.starter));
    } else if (!g.revealed) {
      const next = g.guessers.find((id) => id !== me && !(id in g.guesses));
      if (next) go(1200, () => fam.gameMove(c, g, 'guess', { i: g.i, a: Math.random() < 0.5 ? g.q.a : g.q.opts[Math.floor(Math.random() * g.q.opts.length)] }, next));
    } else if (g.starter !== me) go(3000, () => { if (g.last) finish(c, g, g.starter); else fam.gameMove(c, g, 'next', { i: g.i + 1 }, g.starter); });
  }

  CC.pages.game = {
    tab: 'family',
    title: 'Guessing Game',
    back: 'profiles',
    enter: (c) => { c.st.seen = null; c.st.open = null; },
    render(c) {
      const { st, data } = c, x = fam.gameView(c), g = fam.gameNow(c);
      if (g) { if (g.phase === 'play') st.seen = g.id; return W.screen(x, g); }
      const over = st.seen && data.gameRounds.find((r) => r.game === st.seen);
      return over ? W.over(x, over) : W.setup(x, setup(c), data.gameRounds, st.open);
    },
    bind(main, c) {
      const { st, data, app } = c, x = fam.gameView(c), g = fam.gameNow(c), s = setup(c), { toast } = app;
      const move = (what, more) => () => { fam.gameMove(c, g, what, more?.()); app.refresh(); };
      others(c);
      W.bind(main, {
        player: (id) => { st.off = s.off.includes(id) ? s.off.filter((y) => y !== id) : [...s.off, id]; app.refresh(); },
        invite: () => {
          const qs = G.questions({ answers: data.answers, people: data.people, subjects: G.subjects(data.people, s.round, s.subject) });
          if (!qs.length || s.teams.length < 2) { toast('Not enough answers or players'); return; }
          fam.gameMove(c, null, 'open', { date: data.today, round: s.round, ...(s.round === 'one' && { subject: s.subject }), teams: s.teams, qs });
          app.refresh();
        },
        fold: () => { st.open = { past: !st.open?.past }; app.refresh(); },
        more: () => { st.open = { past: true, more: true }; app.refresh(); },
        past: (id) => { const r = data.gameRounds.find((y) => y.id === id), item = { kind: 'gameRound', rec: r }; app.sheet('Guessing Game', W.past(x, r) + (x.adult ? CC.keep.buttons(c, item) : ''), (body) => { if (x.adult) CC.keep.bind(body, c, item); }); },
        join: move('join'), decline: move('decline'),
        start: () => { if (g.joined.length < 2) toast('Not enough players'); else move('start', () => ({ teams: g.joined }))(); },
        guess: (a) => move('guess', () => ({ i: g.i, a }))(), reveal: move('reveal', () => ({ i: g.i })), end: move('end'),
        next: () => {
          if (!g.last) return move('next', () => ({ i: g.i + 1 }))();
          const games = finish(c, g, x.me);
          app.refresh();
          if (games) toast(`Logged: ${games.name}`);
        },
        again: () => { st.seen = null; app.refresh(); },
      });
    },
  };
  // The shell keeps a chip's choice under its own name
  const setup = (c) => G.setup(c.data.people, { ...c.st, mates: Object.fromEntries(Object.entries(c.st).filter(([k]) => k.startsWith('mate-')).map(([k, v]) => [k.slice(5), v])) }, c.v.viewer.id);
})();
