/* Guessing game, pass-the-phone: choose a round (one person, the kids, the adults or everyone) and the
   players; each question comes from a this-or-that or pick answer the subject already gave, with wrong
   choices from other members' answers; players guess in turn, the subject reveals, scores add up. A finished
   game logs one Family board games entry with the players (decision 58).
   Plan: docs/plan/05-profiles.md ("Family guessing game") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;

  function subjects(c, g) {
    const people = c.data.people;
    if (g.round === 'one') return [g.subject];
    if (g.round === 'kids') return people.filter((p) => !p.adult).map((p) => p.id);
    if (g.round === 'adults') return people.filter((p) => p.adult).map((p) => p.id);
    return people.map((p) => p.id);
  }

  function build(c, g) {
    const subs = subjects(c, g);
    const newest = c.data.people.flatMap((p) => CC.profile.latest(c.data.answers, p.id)); // not what they answered before
    const qs = newest.filter((a) => subs.includes(a.who) && (a.form === 'this' || a.form === 'pick'));
    return qs.slice(0, 8).map((a) => {
      let opts = a.opts;
      if (a.form === 'pick') {
        const others = newest.filter((x) => x.q === a.q && x.who !== a.who).map((x) => x.a);
        opts = [...new Set([a.a, ...others, ...a.opts])].slice(0, 4);
      }
      return { who: a.who, q: a.q, a: a.a, opts, guesses: {} };
    });
  }

  function setup(c, f, g) {
    const people = c.data.people;
    const rounds = [['one', 'One Person'], ['kids', 'The Kids'], ['adults', 'The Adults'], ['all', 'Everyone']];
    return `<section class="hero center game-top">${ui.ic('quiz', 'gh')}<div class="ttl">Guessing Game</div><div class="sub">Pass the phone</div></section>
      ${ui.sec('Round')}${ui.chips('round', rounds, g.round)}
      ${g.round === 'one' ? `${ui.sec('Know')}${fam.personChips('subject', people, g.subject)}` : ''}
      ${ui.sec('Players')}<div class="pick">${people.map((p) => `<button class="pk tap" type="button" data-player="${p.id}" aria-pressed="${g.players.includes(p.id)}">${ui.av(p, 'sm')}${p.name}</button>`).join('')}</div>
      <button class="btn p w tap kidbig" type="button" id="gStart">Start</button>`;
  }

  function play(c, f, g) {
    const q = g.qs[g.i];
    const subj = f.person(q.who);
    const guessers = g.players.filter((id) => id !== q.who);
    const turn = guessers.find((id) => !(id in q.guesses));
    const opts = q.opts.map((o) => {
      const right = g.revealed && o === q.a;
      const who = g.revealed ? Object.entries(q.guesses).filter(([, v]) => v === o).map(([id]) => ui.av(f.person(id), 'sm')).join('') : '';
      return `<button class="gopt tap${right ? ' right' : ''}${g.revealed && !right ? ' dim' : ''}" type="button" data-guess="${ui.esc(o)}"${g.revealed || !turn ? ' disabled' : ''}><span>${ui.esc(o)}</span>${right ? ui.ic('check') : ''}<span class="avs">${who}</span></button>`;
    }).join('');
    const status = g.revealed ? ''
      : turn ? `<div class="turn">${ui.av(f.person(turn))}<span><span class="muted">Your turn</span><b>${f.person(turn).name}</b></span></div>`
        : `<div class="turn">${ui.av(subj)}<span><span class="muted">Pass to</span><b>${subj.name}</b></span></div>`;
    return `<div class="gprog"><span>${g.i + 1} of ${g.qs.length}</span>${ui.meter((g.i + 1) / g.qs.length)}</div>
      <section class="hero gq" style="--pc:var(--${subj.color})">${ui.av(subj, 'big')}<span class="lbl">What would ${subj.name} pick?</span><b>${ui.esc(q.q)}</b></section>
      ${status}
      <div class="gopts${q.opts.length === 2 ? ' two' : ''}">${opts}</div>
      <div class="gdone">${guessers.map((id) => `<span class="gd${id in q.guesses ? ' on' : ''}">${ui.av(f.person(id), 'sm')}${id in q.guesses ? ui.ic('check') : ''}</span>`).join('')}</div>
      ${!turn && !g.revealed ? '<button class="btn p w tap kidbig" type="button" id="gReveal">Reveal</button>' : ''}
      ${g.revealed ? `<button class="btn p w tap kidbig" type="button" id="gNext">${g.i + 1 < g.qs.length ? 'Next' : 'Finish'}</button>` : ''}
      ${scores(f, g)}`;
  }

  function scores(f, g) {
    const list = g.players.map((id) => [id, g.score[id] || 0]).sort((a, b) => b[1] - a[1]);
    return `${ui.sec('Scores')}<section class="card gscore">${list.map(([id, n], i) => `<div class="gs${i === 0 && n > 0 && g.done ? ' top' : ''}">${ui.av(f.person(id), 'sm')}<span>${f.person(id).name}</span>${i === 0 && n > 0 && g.done ? ui.ic('trophy') : ''}<b>${n}</b></div>`).join('')}</section>`;
  }

  CC.pages.game = {
    tab: 'family',
    title: 'Guessing Game',
    back: 'profiles',
    render(c) {
      const f = fam.fv(c);
      const g = (c.st.g ||= { phase: 'setup', round: 'all', subject: 'jen', players: c.data.people.map((p) => p.id) });
      const here = (id) => c.data.people.some((p) => p.id === id);
      if (g.phase === 'setup') { g.players = g.players.filter(here); if (!here(c.st.subject || g.subject)) { g.subject = c.v.viewer.id; delete c.st.subject; } }
      g.round = c.st.round || g.round; g.subject = c.st.subject || g.subject;
      if (g.phase === 'setup') return setup(c, f, g);
      if (g.phase === 'done') return `<section class="hero center game-top">${ui.ic('trophy', 'gh')}<div class="ttl">Game Over</div></section>${scores(f, g)}<button class="btn p w tap kidbig" type="button" id="gAgain">Play Again</button>`;
      return play(c, f, g);
    },
    bind(main, c) {
      const g = c.st.g;
      const keep = (sel) => { c.app.refresh(); main.querySelector(sel)?.focus({ preventScroll: true }); };
      main.querySelectorAll('[data-player]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.player;
        g.players = g.players.includes(id) ? g.players.filter((x) => x !== id) : [...g.players, id];
        keep(`[data-player="${id}"]`);
      }));
      main.querySelector('#gStart')?.addEventListener('click', () => {
        g.qs = build(c, g);
        if (!g.qs.length || g.players.length < 2) { c.app.toast('Not enough answers or players'); return; }
        Object.assign(g, { phase: 'play', i: 0, score: {}, revealed: false, done: false });
        c.app.refresh();
      });
      main.querySelectorAll('[data-guess]').forEach((b) => b.addEventListener('click', () => {
        const q = g.qs[g.i];
        const turn = g.players.filter((id) => id !== q.who).find((id) => !(id in q.guesses));
        if (!turn) return;
        q.guesses[turn] = b.dataset.guess;
        c.app.refresh();
        (main.querySelector('#gReveal') || main.querySelector('[data-guess]'))?.focus({ preventScroll: true });
      }));
      main.querySelector('#gReveal')?.addEventListener('click', () => {
        const q = g.qs[g.i];
        Object.entries(q.guesses).forEach(([id, v]) => { if (v === q.a) g.score[id] = (g.score[id] || 0) + 1; });
        g.revealed = true;
        keep('#gNext');
      });
      main.querySelector('#gNext')?.addEventListener('click', () => {
        if (g.i + 1 < g.qs.length) { g.i++; g.revealed = false; c.app.refresh(); main.querySelector('[data-guess]')?.focus({ preventScroll: true }); return; }
        g.phase = 'done'; g.done = true;
        const games = c.data.activities.find((a) => a.id === 'games');
        if (games) games.entries.unshift({ id: 'lg' + Date.now(), date: c.data.today, who: g.players, note: 'Guessing game', by: c.v.viewer.id });
        c.app.refresh();
        if (games) c.app.toast(`Logged: ${games.name}`);
      });
      main.querySelector('#gAgain')?.addEventListener('click', () => { g.phase = 'setup'; c.app.refresh(); });
    },
  };
})();
