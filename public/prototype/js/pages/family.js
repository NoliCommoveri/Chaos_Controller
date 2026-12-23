/* Family tab: tonight's dinner, the family screens as tiles, and the quiz prompt card. Also shared pieces
   for the family screens (CC.fam): avatar stacks, person chips, bar charts and the quiz card
   used here, on Home and in Kids' Corner. Plan: docs/plan/04-family.md, docs/plan/05-profiles.md ("Quiz prompts") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const D = CC.views.dinner; // public/js/shared/views-dinner.js
  CC.data.addStarters(CC.questions.START);

  const fam = {
    fv: (c) => CC.familyView(c.data, c.v.viewer.id),
    avs: (v, ids, max) => D.avs(v.person, ids, max),
    names: (v, ids) => D.names(v.person, CC.everyone, ids),
    // Weekly trend bars; the last bar is this week
    bars: CC.views.activities.bars, // public/js/shared/views-activities.js
    weekLabels: ['Nov 8', 'Nov 15', 'Nov 22', 'Nov 29', 'Dec 6', 'Dec 13'],
    personChips: (name, people, cur) => ui.chips(name, people.map((p) => [p.id, p.name, ui.dot(p)]), cur),

    // Quiz prompt (public/js/shared/views-profiles.js), for the viewer or, on their page, a kid without a phone
    quizOf(c, id = c.v.viewer.id) {
      const st = ((CC.app.state.quiz ||= {})[id] ||= { hidden: false, extra: 0, passed: [], skipped: {}, draft: '' });
      return { st, q: CC.profile.next({ questions: c.data.questions, answers: c.data.answers, p: c.v.person(id), today: c.data.today, skipped: st.skipped, passed: st.passed }) };
    },
    quizCard(c, id) { const { q, st } = fam.quizOf(c, id); return CC.views.profiles.quiz(q, st); },
    bindQuiz(main, c, id = c.v.viewer.id) {
      const { q, st } = fam.quizOf(c, id), redraw = () => c.app.refresh();
      CC.views.profiles.bindQuiz(main, q, st, {
        answer: (a, next) => { fam.addAnswer(c, id, { topic: q.topic, q: q.q, a }); next(); redraw(); c.app.toast('Answer saved'); },
        skip: () => { st.skipped[q.id] = c.data.today; redraw(); },
        later: redraw, redraw,
      });
    },
    // The guessing game (public/js/shared/game-figures.js, views-game.js): the one going on for the viewer, and its card
    gameNow: (c) => CC.game.live(c.data.gameMoves, [...c.data.gameRounds, ...(c.data.removed || []).filter((e) => e.kind === 'gameRound').map((e) => e.rec)], { me: c.v.viewer.id, now: Date.now(), isAdult: (id) => !!c.v.person(id)?.adult }),
    gameMove: (c, g, what, more, by = c.v.viewer.id) => { const id = `mv${c.data.gameMoves.length}`; c.data.gameMoves.push({ id, game: g?.id ?? id, what, by, at: Date.now(), ...more }); },
    gameView: (c) => ({ people: c.data.people, person: c.v.person, me: c.v.viewer.id, adult: c.v.adult }),
    gameCard: (c, always) => CC.views.game.card(fam.gameView(c), fam.gameNow(c), always),
    bindGame(main, c) {
      const g = fam.gameNow(c);
      CC.views.game.bind(main, { join: () => { fam.gameMove(c, g, 'join'); location.hash = 'game'; }, decline: () => { fam.gameMove(c, g, 'decline'); c.app.refresh(); } });
    },
    // A new answer about someone; was: the one it follows. Returns the undo
    addAnswer(c, who, v, was) {
      const a = { id: 'an' + Date.now(), who, ...CC.profile.answer(c.data.questions, v, was), date: c.data.today, at: Date.now(), ...(who !== c.v.viewer.id && { by: c.v.viewer.id }) };
      c.data.answers.push(a);
      return () => c.data.answers.splice(c.data.answers.indexOf(a), 1);
    },
  };
  CC.fam = fam;

  const TILES = [['#calendar', 'calendar', 'Calendar'], ['#dinner', 'chef', 'Dinner Planner'], ['#activities', 'chart', 'Family Activities'],
    ['#chores', 'chore', 'Chores & Allowance'], ['#kids', 'trophy', "Kids' Corner"], ['#profiles', 'family', 'Profiles']];

  CC.pages.family = {
    tab: 'family',
    title: 'Family',
    render(c) {
      const d = c.data.dinners.find((x) => x.date === c.data.today);
      return `${fam.gameCard(c)}${D.tonight({ d: d && { ...d, m: d.meal ? CC.find(c.data, 'meal', d.meal) : null }, person: c.v.person, all: CC.everyone })}
        <div class="tiles">${TILES.map(([h, i, l]) => `<a class="tile2 tap" href="${h}">${ui.ic(i, i)}${l}</a>`).join('')}</div>
        ${fam.quizCard(c)}`;
    },
    bind: (main, c) => { fam.bindQuiz(main, c); fam.bindGame(main, c); },
  };
})();
