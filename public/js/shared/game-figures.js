/* The guessing game's rules, for the app and the prototype: who a round is about, its questions, the teams, and where a
   live game stands, worked out from what each phone sent. Nothing sent is ever changed, so two phones never disagree.
   A move: { id, game, what, by, at, ... }, by who sent it. what: open (the starter's: round, subject, teams, qs; its id is
   the game's), join, decline, start (teams: who's in, by lead), guess (i, a), reveal (i), next (i, the question after it), end.
   A team: { lead, with: [people without a phone] }. A question: { who, q, a, opts }.
   A finished game: { id, game, date, at, round, subject, scores: [{ lead, with, n }], by }.
   Plan: docs/plan/05-profiles.md (Family guessing game) */
(() => {
  const CC = (globalThis.CC ||= {});
  const G = (CC.game = {});
  G.LENGTH = 8;
  const IDLE = 60 * 60 * 1000; // a game nobody has touched for an hour is over
  G.ROUNDS = [['one', 'One Person'], ['kids', 'The Kids'], ['adults', 'The Adults'], ['all', 'Everyone']];
  const low = (s) => String(s ?? '').trim().toLowerCase();
  G.subjects = (people, round, subject) => people.filter((p) => (round === 'one' ? p.id === subject : round === 'kids' ? !p.adult : round === 'adults' ? p.adult : true)).map((p) => p.id);

  // What the setup screen shows, from what was picked on it: { round, subject, off: [not playing], mates: { id: teammate } }.
  // Someone without a phone needs a teammate who is playing: one is picked until someone picks another
  G.setup = (people, st, me) => {
    const here = (id) => people.some((p) => p.id === id), off = st.off ?? [];
    const leads = people.filter((p) => p.login && !off.includes(p.id)), mates = {};
    people.filter((p) => !p.login && !off.includes(p.id)).forEach((p, i) => {
      const m = st.mates?.[p.id];
      if (leads.length) mates[p.id] = leads.some((l) => l.id === m) ? m : leads[i % leads.length].id;
    });
    return { round: st.round ?? 'all', subject: here(st.subject) ? st.subject : me, off, mates, leads: leads.map((p) => p.id),
      teams: leads.map((p) => ({ lead: p.id, with: Object.keys(mates).filter((k) => mates[k] === p.id) })) };
  };

  const shuffle = (list, rand) => { const l = [...list]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  // Only this-or-that and list questions the subject has answered, newest answers, the subjects taking turns. A list's
  // wrong choices are other people's answers first, then its own choices.
  G.questions = ({ answers, people, subjects, rand = Math.random }) => {
    const newest = people.flatMap((p) => CC.profile.latest(answers, p.id)), key = (a) => a.question || low(a.q), lines = [];
    for (const who of shuffle(subjects, rand)) lines.push(shuffle(newest.filter((a) => a.who === who), rand).flatMap((a) => {
      const own = a.opts?.find((o) => low(o) === low(a.a));
      if (a.form === 'this') return own ? [{ who, q: a.q, a: own, opts: a.opts }] : [];
      if (a.form !== 'pick') return [];
      const right = own ?? a.a, wrong = [];
      for (const o of [...shuffle(newest.filter((x) => x.who !== who && key(x) === key(a)).map((x) => x.a), rand), ...shuffle(a.opts ?? [], rand)]) if (![right, ...wrong].some((x) => low(x) === low(o))) wrong.push(o);
      return wrong.length ? [{ who, q: a.q, a: right, opts: shuffle([right, ...wrong.slice(0, 3)], rand) }] : [];
    }));
    const out = [];
    for (let i = 0; out.length < G.LENGTH && lines.some((l) => i < l.length); i++) for (const l of lines) if (l[i] && out.length < G.LENGTH) out.push(l[i]);
    return out;
  };

  // Where one game stands. moves: every move of it
  G.state = (open, moves, isAdult = () => false) => {
    const of = (what) => moves.filter((m) => m.what === what), host = (m) => m.by === open.by, invited = open.teams.map((t) => t.lead);
    const start = of('start').find(host), said = (what) => invited.filter((id) => of(what).some((m) => m.by === id));
    const joined = invited.filter((id) => id === open.by || said('join').includes(id)), declined = said('decline').filter((id) => !joined.includes(id));
    const g = { id: open.id, starter: open.by, at: open.at, date: open.date, round: open.round, subject: open.subject, qs: open.qs, joined, declined, phase: start ? 'play' : 'lobby',
      teams: start ? open.teams.filter((t) => start.teams.includes(t.lead)) : open.teams, touched: Math.max(open.at, ...moves.map((m) => m.at)),
      ended: of('end').some((m) => host(m) || isAdult(m.by)) };
    if (!start) return g;
    g.i = Math.min(g.qs.length - 1, Math.max(0, ...of('next').filter(host).map((m) => m.i)));
    // The person a question is about doesn't guess; a teammate of theirs still does (decision 181)
    const at = (i) => {
      const q = g.qs[i], guessers = g.teams.map((t) => t.lead).filter((id) => id !== q.who), guesses = {};
      for (const m of of('guess').filter((x) => x.i === i && guessers.includes(x.by)).sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))) guesses[m.by] ??= m.a;
      return { q, guessers, guesses, revealed: i < g.i || guessers.every((id) => id in guesses) || of('reveal').some((m) => host(m) && m.i === i) };
    };
    g.score = Object.fromEntries(g.teams.map((t) => [t.lead, 0]));
    for (let i = 0; i <= g.i; i++) { const { q, guesses, revealed } = at(i); if (revealed) for (const [id, a] of Object.entries(guesses)) if (a === q.a) g.score[id]++; }
    return Object.assign(g, at(g.i), { last: g.i + 1 === g.qs.length });
  };
  // The newest game going on that has a place for this person: invited, playing or started by them
  G.live = (moves, done, { me, now, isAdult }) => moves.filter((m) => m.what === 'open' && !done.some((r) => r.game === m.id)).sort((a, b) => b.at - a.at)
    .map((o) => G.state(o, moves.filter((m) => m.game === o.id), isAdult))
    .find((g) => !g.ended && now - g.touched < IDLE && (g.starter === me || (g.teams.some((t) => t.lead === me) && !g.declined.includes(me)))) ?? null;
  G.scores = (g) => g.teams.map((t) => ({ lead: t.lead, with: t.with, n: g.score[t.lead] })).sort((a, b) => b.n - a.n);
  // Everyone level at the top, so a tie has two winners; nobody when no one scored
  G.winners = (scores) => { const top = Math.max(0, ...scores.map((s) => s.n)); return top ? scores.filter((s) => s.n === top) : []; };
  G.players = (teams) => teams.flatMap((t) => [t.lead, ...t.with]);
})();
