/* What the guessing game looks like: its card on Home, Family and Profiles, setting one up, who's in, each question, the
   scores and past games. Shared by the app and the prototype; each side sends the moves. The rules are
   js/shared/game-figures.js. Every function takes x: { people, person(id), me, adult }.
   Plan: docs/plan/05-profiles.md (Family guessing game) */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui, game: G } = CC, V = (CC.views ||= {}), W = (V.game = {}), esc = ui.esc;
  const all = (t) => [t.lead, ...t.with];
  const named = (x, t) => all(t).map((id) => esc(x.person(id)?.name ?? '')).filter(Boolean).join(' & ');
  const avs = (x, ids) => V.dinner.avs(x.person, ids, 6);
  W.round = (x, g) => (g.round === 'one' ? `Know ${esc(x.person(g.subject)?.name ?? '')}` : G.ROUNDS.find(([k]) => k === g.round)[1]);
  const big = (id, label, kind = 'p') => `<button class="btn ${kind} w tap gbig" type="button" id="${id}">${label}</button>`;
  const top = (icon, title, sub) => `<section class="hero center game-top">${ui.ic(icon, 'gh')}<div class="ttl">${title}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</section>`;
  const invited = (x, g) => g.phase === 'lobby' && g.starter !== x.me && !g.joined.includes(x.me);

  // The way in: an invitation with Join and Decline, the game this person is in, or, on Profiles (always), the game itself
  W.card = (x, g, always) => {
    const box = (sub, chev) => `${ui.ic('quiz', 'gh')}<span><b>Guessing Game</b>${sub ? `<span class="sub">${sub}</span>` : ''}</span>${chev ? ui.ic('chev', 'chev') : ''}`;
    if (!g) return always ? `<a class="hero game-hero tap" href="#game">${box('', true)}</a>` : '';
    if (!invited(x, g)) return `<a class="hero game-hero tap" href="#game">${box(g.phase === 'lobby' ? W.round(x, g) : `Question ${g.i + 1} of ${g.qs.length}`, true)}</a>`;
    return `<section class="hero game-hero ask">${box(`${esc(x.person(g.starter)?.name ?? '')} · ${W.round(x, g)}`)}<div class="btns"><button class="btn p tap" type="button" id="gJoin">Join</button><button class="btn s tap" type="button" id="gDecline">Decline</button></div></section>`;
  };

  // s: from G.setup; past: finished games, newest first
  W.setup = (x, s, past, open) => {
    const pick = (attr, p, on) => `<button class="pk tap" type="button" id="${attr}-${esc(p.id)}" data-${attr}="${esc(p.id)}" aria-pressed="${on}">${ui.av(p, 'sm')}${esc(p.name)}</button>`;
    return `${top('quiz', 'Guessing Game')}
      ${ui.sec('Round')}${ui.chips('round', G.ROUNDS, s.round)}
      ${s.round === 'one' ? `${ui.sec('Know')}${ui.chips('subject', x.people.map((p) => [p.id, p.name, ui.dot(p)]), s.subject)}` : ''}
      ${ui.sec('Players')}<div class="pick">${x.people.map((p) => pick('gplayer', p, !s.off.includes(p.id))).join('')}</div>
      ${Object.keys(s.mates).map((id) => `${ui.sec(`${esc(x.person(id).name)}'s Teammate`)}${ui.chips(`mate-${id}`, s.leads.map((l) => [l, x.person(l).name, ui.dot(x.person(l))]), s.mates[id])}`).join('')}
      ${big('gInvite', 'Invite Players')}
      ${past.length ? CC.views.profiles.fold('gp', 'past', 'Past Games', 'trophy', past.length, !!open?.past, () => past.slice(0, open.more ? past.length : 5).map((r) => pastRow(x, r)).join('') + (past.length > 5 && !open.more ? '<button class="btn g w tap" type="button" id="gMore">Show More</button>' : '')) : ''}`;
  };
  const pastRow = (x, r) => {
    const won = G.winners(r.scores);
    return `<button class="gpast tap" type="button" id="gr-${esc(r.id)}" data-past="${esc(r.id)}"><span class="t"><b>${W.round(x, r)}</b><span>${ui.dateY(r.date)}</span></span>${won.length ? `<span class="won">${ui.ic('trophy')}${won.map((t) => named(x, t)).join(', ')}</span>` : ''}</button>`;
  };

  const lobby = (x, g) => `${top('quiz', 'Guessing Game', W.round(x, g))}
      ${ui.sec('Players')}<div class="rows">${g.teams.map((t) => {
        const [cls, label] = g.joined.includes(t.lead) ? ['in', 'Joined'] : g.declined.includes(t.lead) ? ['out', 'Declined'] : ['', 'Waiting'];
        return `<div class="row">${avs(x, all(t))}<span class="t"><b>${named(x, t)}</b></span><span class="tag ${cls}">${label}</span></div>`;
      }).join('')}</div>
      ${g.starter === x.me ? big('gStart', 'Start') : ''}${ends(x, g, 'Cancel Game')}`;
  const ends = (x, g, label) => (g.starter === x.me || x.adult ? big('gEnd', label, 'g') : '');

  // Next takes Reveal's place when the last answer comes in: a tap meant for Reveal must not skip what it shows
  let shown = { key: '', at: 0 };
  const play = (x, g) => {
    const key = `${g.id} ${g.i} ${g.revealed}`;
    if (shown.key !== key) shown = { key, at: Date.now() };
    const subj = x.person(g.q.who) ?? { name: '', color: 'p1' }, mine = g.guesses[x.me], can = g.guessers.includes(x.me) && mine == null && !g.revealed, team = (id) => g.teams.find((t) => t.lead === id);
    const opts = g.q.opts.map((o, n) => {
      const right = g.revealed && o === g.q.a, who = g.revealed ? g.guessers.filter((id) => g.guesses[id] === o) : [];
      return `<button class="gopt tap${right ? ' right' : ''}${g.revealed && !right ? ' dim' : ''}${mine === o ? ' mine' : ''}${!g.revealed && !g.guessers.includes(x.me) ? ' dim' : ''}" type="button" id="go-${g.i}-${n}" data-guess="${esc(o)}" aria-pressed="${mine === o}"${can ? '' : ' disabled'}><span>${esc(o)}</span>${right ? ui.ic('check') : ''}${who.length ? avs(x, who.flatMap((id) => all(team(id)))) : ''}</button>`;
    }).join('');
    return `<div class="gprog"><span>${g.i + 1} of ${g.qs.length}</span>${ui.meter((g.i + 1) / g.qs.length)}</div>
      <section class="hero gq" style="--pc:var(--${subj.color})">${ui.av(subj, 'big')}<span class="lbl">What would ${esc(subj.name)} pick?</span><b>${esc(g.q.q)}</b></section>
      <div class="gopts${g.q.opts.length === 2 ? ' two' : ''}">${opts}</div>
      <div class="gdone">${g.guessers.map((id) => `<span class="gd${id in g.guesses ? ' on' : ''}" role="img" aria-label="${named(x, team(id))}: ${id in g.guesses ? 'Answered' : 'Waiting'}">${all(team(id)).map((p) => x.person(p)).filter(Boolean).map((p) => ui.av(p, 'sm')).join('')}${id in g.guesses ? ui.ic('check') : ''}</span>`).join('')}</div>
      ${g.starter !== x.me ? '' : g.revealed ? big('gNext', g.last ? 'Finish' : 'Next') : big('gReveal', 'Reveal', 's')}
      ${scores(x, G.scores(g))}${ends(x, g, 'End Game')}`;
  };
  const scores = (x, list, done) => {
    const won = done ? G.winners(list) : [];
    return `${ui.sec('Scores')}<section class="card gscore">${list.map((t) => `<div class="gs${won.includes(t) ? ' top' : ''}">${avs(x, all(t))}<span>${named(x, t)}</span>${won.includes(t) ? ui.ic('trophy') : ''}<b>${t.n}</b></div>`).join('')}</section>`;
  };
  W.screen = (x, g) => (invited(x, g) ? W.card(x, g) : g.phase === 'lobby' ? lobby(x, g) : play(x, g));
  W.over = (x, r) => `${top('trophy', 'Game Over', W.round(x, r))}${scores(x, r.scores, true)}${big('gAgain', 'Play Again')}`;
  W.past = (x, r) => `<div class="card pad"><dl class="kv"><div><dt>Round</dt><dd>${W.round(x, r)}</dd></div><div><dt>Date</dt><dd>${ui.dateY(r.date)}</dd></div></dl></div>${scores(x, r.scores, true)}`;

  // on: { player(id), invite, fold, more, past(id), join, decline, start, guess(answer), reveal, next, end, again }. One tap, one move
  W.bind = (m, on) => {
    let busy = false;
    const step = (fn, v) => async () => { if (busy) return; busy = true; try { await fn(v); } finally { busy = false; } };
    for (const [id, fn] of [['gInvite', on.invite], ['gMore', on.more], ['gJoin', on.join], ['gDecline', on.decline], ['gStart', on.start], ['gReveal', on.reveal], ['gNext', on.next && (() => (Date.now() - shown.at < 700 ? null : on.next()))], ['gEnd', on.end], ['gAgain', on.again]]) if (fn) m.querySelector('#' + id)?.addEventListener('click', step(fn));
    const each = (key, fn) => fn && m.querySelectorAll(`[data-${key}]`).forEach((b) => b.addEventListener('click', step(fn, b.dataset[key])));
    each('gplayer', on.player); each('gp', on.fold); each('past', on.past); each('guess', on.guess);
  };
})();
