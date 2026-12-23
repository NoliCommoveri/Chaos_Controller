/* Profiles: everyone's profile card in their color and the guessing game; and each person's page: answers grouped by
   topic with dates, older answers as a time capsule, who entered answers for the younger kids, suggested answers to
   confirm or correct, and the gift lookup link. A kid without a phone has their suggestions and the quiz on their
   page, for adults (decision 175). What they look like is public/js/shared/views-profiles.js.
   Plan: docs/plan/05-profiles.md ("Profile page", "Write rules") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam, profile: P } = CC;
  const R = CC.views.profiles;
  const list = (c, id) => P.latest(c.data.answers, id);
  // Bo and Deja's quiz is on their own pages; once no suggestions wait; everyone else's is on Home, Family and Profiles
  const quizHere = (c, p) => p.id !== c.v.viewer.id && fam.fv(c).canAnswerFor(p.id) && !c.data.suggested.some((s) => s.about === p.id);

  CC.pages.profiles = {
    tab: 'family',
    title: 'Profiles',
    back: 'family',
    right: () => R.right,
    render: (c) => `<a class="hero game-hero tap" href="#game">${ui.ic('quiz', 'gh')}<span><b>Guessing Game</b><span class="sub">Pass the phone</span></span>${ui.ic('chev', 'chev')}</a>
        ${R.screen({ people: c.data.people, count: (id) => list(c, id).length })}
        ${fam.quizCard(c)}`,
    bind: (main, c) => fam.bindQuiz(main, c),
  };

  // A form over R.fields; go(value) saves and returns the undo
  const form = (c, title, html, focus, msg, go, item) => c.app.sheet(title, html + (item ? CC.keep.buttons(c, item) : ''), (body) => {
    if (focus) body.querySelector(focus).focus();
    CC.form.bindSave(body, c, item, () => {
      const { error, value } = R.read(body);
      if (error) return error;
      const undo = go(value);
      c.app.closeSheet(); c.app.refresh(); c.app.toast(msg, undo);
    });
  });
  // A different answer goes over the one before, except on the day it was given; words change on the older ones too
  function change(c, a, v) {
    const all = [a, ...a.old].map((x) => c.data.answers.find((y) => y.id === x.id)), was = all.map((x) => ({ ...x })), next = P.answer(c.data.questions, v, a), { a: said, ...words } = next;
    if (next.topic !== a.topic || !P.same(next.q, a.q)) for (const x of all) { for (const k of ['question', 'form', 'opts', 'role']) delete x[k]; Object.assign(x, words); }
    let added;
    if (said !== a.a) { if (a.date === c.data.today) { all[0].a = said; all[0].by = a.who === c.v.viewer.id ? undefined : c.v.viewer.id; } else added = fam.addAnswer(c, a.who, v, a); }
    return () => { added?.(); all.forEach((x, i) => { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, was[i]); }); };
  }
  const recordOf = (c, id) => ({ kind: 'answer', rec: c.data.answers.find((x) => x.id === id) });
  const edit = (c, a) => form(c, `Edit ${ui.esc(a.q)}`, R.fields(a), '', 'Answer saved', (v) => change(c, a, v), { ...recordOf(c, a.id), also: a.old.map((x) => recordOf(c, x.id)) });

  CC.pages.profile = {
    tab: 'family',
    title: (c) => ui.esc(c.v.person(c.arg)?.name || ''),
    back: 'profiles',
    render(c) {
      const f = fam.fv(c), p = f.person(c.arg) || f.viewer;
      return R.page({ p, self: p.id === f.viewer.id, can: f.canAnswerFor(p.id), list: list(c, p.id), sugg: f.suggestedFor(p.id), open: c.st.ptOpen, person: f.person }) + (quizHere(c, p) ? fam.quizCard(c, p.id) : '');
    },
    bind(main, c) {
      const f = fam.fv(c), p = f.person(c.arg) || f.viewer, sugg = (id) => c.data.suggested.find((x) => x.id === id);
      if (quizHere(c, p)) fam.bindQuiz(main, c, p.id);
      // Saves the answer in place of the suggestion
      const settle = (s, v) => { const undo = fam.addAnswer(c, p.id, v), at = c.data.suggested.indexOf(s); c.data.suggested.splice(at, 1); return () => { undo(); c.data.suggested.splice(at, 0, s); }; };
      R.bindPage(main, {
        fold: (k) => { c.st.ptOpen = { ...c.st.ptOpen, [k]: !c.st.ptOpen?.[k] }; c.app.refresh(); },
        confirm: (id) => { const undo = settle(sugg(id), sugg(id)); c.app.refresh(); c.app.toast('Answer confirmed', undo); },
        correct: (id) => { const s = sugg(id); form(c, 'Not quite', R.fields({ topic: s.topic, q: s.q }, 'correct'), '#aA', 'Answer saved', (v) => settle(s, v)); },
        edit: (id) => { const a = list(c, p.id).find((x) => x.id === id); c.app.sheet(ui.esc(a.q), R.answer(p, a, f.person), null, () => edit(c, a)); },
        add: () => form(c, 'Add an Answer', R.fields(), '#aQ', 'Answer saved', (v) => fam.addAnswer(c, p.id, v)),
        suggest: () => form(c, `Suggest for ${ui.esc(p.name)}`, R.fields(null, 'send'), '#aQ', `Sent to ${p.name}`, (v) => {
          const s = { id: 'sa' + Date.now(), about: p.id, by: c.v.viewer.id, ...v };
          c.data.suggested.push(s);
          return () => c.data.suggested.splice(c.data.suggested.indexOf(s), 1);
        }),
      });
    },
  };
})();
