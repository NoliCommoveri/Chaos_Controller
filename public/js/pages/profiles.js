// Profiles: everyone's cards, each person's page, "Shopping for [name]?" with gift notes, and the quiz card, which Home and
// the Family tab show too. What they look like is js/shared/views-profiles.js; the records, js/core/profiles.js.
// The questions list is js/pages/questions.js. Plan: docs/plan/05-profiles.md
import { members, person } from './accounts.js';
import { bindGame, gameCard } from './game.js';
import { drawn, keepButtons, said } from './keep.js';
import { run } from './settings.js';

const { ui, views: V, profile: P } = globalThis.CC;
const R = V.profiles;
const failed = (app) => (e) => { console.error(e); app.toast(app.says(e)); };
const list = (app, id) => P.latest(app.answers, id);
const who = (app, arg) => members(app).find((p) => p.id === arg);
const self = (app, p) => p.id === app.phone.me.member;

// ---------- quiz ----------
// st: this visit's; kept: what this phone skipped, and the day the quiz was put off
function quizOf(app, id) {
  const p = who(app, id), kept = app.quizKept[id] ?? {};
  if (!p) return { st: {}, q: null };
  const st = (app.quiz[id] ??= { extra: 0, passed: [], draft: '' });
  st.hidden = kept.later === app.today();
  return { st, q: P.next({ questions: app.questions, answers: app.answers, p, today: app.today(), skipped: kept.skipped, passed: st.passed }) };
}
export const quizCard = (app, id = app.phone.me.member) => { const { q, st } = quizOf(app, id); return R.quiz(q, st); };
export function bindQuiz(m, app, id = app.phone.me.member) {
  const { q, st } = quizOf(app, id);
  const keep = async (v) => { const was = app.quizKept[id] ?? {}; app.quizKept = { ...app.quizKept, [id]: { ...was, ...v } }; await app.db.put('meta', 'quiz', app.quizKept); app.refresh(); };
  R.bindQuiz(m, q, st, {
    answer: (a, next) => app.profiles.answer(id, { topic: q.topic, q: q.q, a }, app.questions).then(async () => { next(); await drawn(app); app.toast('Answer saved'); }).catch(failed(app)),
    skip: () => keep({ skipped: { ...app.quizKept[id]?.skipped, [q.id]: app.today() } }),
    later: () => keep({ later: app.today() }),
    redraw: () => app.refresh(),
  });
}

// ---------- everyone ----------
export const profiles = {
  tab: 'family',
  back: 'family',
  title: 'Profiles',
  invites: true,
  right: () => R.right,
  render: ({ app }) => `${gameCard(app, true)}${R.screen({ people: members(app), count: (id) => list(app, id).length })}
        ${quizCard(app)}`,
  bind(m, { app }) { bindQuiz(m, app); bindGame(m, app); },
};

// ---------- one person ----------
// go(value) saves and returns the undo
function form(app, { title, html, focus, msg, go, item }) {
  app.sheet(title, html, (body) => {
    const err = body.querySelector('[data-err]');
    if (focus) body.querySelector(focus).focus();
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = R.read(body);
      if (error) { err.textContent = error; return; }
      const undo = await go(value);
      app.closeSheet(); await drawn(app); said(app, msg, undo);
    });
    if (item) keepButtons(app, body, item);
  });
}
const edit = (app, a) => form(app, { title: `Edit ${ui.esc(a.q)}`, html: R.fields(a), msg: 'Answer saved', go: (v) => app.profiles.changeAnswer(a, v, app.questions),
  item: { kind: 'profileAnswer', id: a.id, name: a.q, also: a.old.map((x) => ({ kind: 'profileAnswer', id: x.id })) } });
// A kid without a phone has the quiz and their suggestions on their page, for adults (decision 175)
// once none wait
const quizHere = (app, p) => !self(app, p) && app.profiles.canAnswer(p) && !app.suggested.some((s) => s.about === p.id);

export const profile = {
  tab: 'family',
  back: 'profiles',
  title: ({ app, arg }) => ui.esc(who(app, arg)?.name ?? ''),
  render({ app, arg, st }) {
    const p = who(app, arg);
    if (!p) return ui.empty('family', 'No profile');
    const can = app.profiles.canAnswer(p);
    return R.page({ p, self: self(app, p), can, list: list(app, p.id), sugg: can ? app.suggested.filter((s) => s.about === p.id) : [], open: st.open, person: person(app, true) }) + (quizHere(app, p) ? quizCard(app, p.id) : '');
  },
  bind(m, { app, arg, st }) {
    const p = who(app, arg), sugg = (id) => app.suggested.find((s) => s.id === id);
    if (!p) return;
    if (quizHere(app, p)) bindQuiz(m, app, p.id);
    const answer = (v, more) => app.profiles.answer(p.id, v, app.questions, more);
    let busy = false;
    R.bindPage(m, {
      fold: (k) => { st.open = { ...st.open, [k]: !st.open?.[k] }; app.refresh(); },
      confirm: (id) => { if (busy) return; busy = true; answer(sugg(id), { suggestion: id }).then(async (undo) => { await drawn(app); said(app, 'Answer confirmed', undo); }).catch(failed(app)).finally(() => { busy = false; }); },
      correct: (id) => { const s = sugg(id); form(app, { title: 'Not quite', html: R.fields({ topic: s.topic, q: s.q }, 'correct'), focus: '#aA', msg: 'Answer saved', go: (v) => answer(v, { suggestion: id }) }); },
      edit: (id) => { const a = list(app, p.id).find((x) => x.id === id); app.sheet(ui.esc(a.q), R.answer(p, a, person(app, true)), null, () => edit(app, a)); },
      add: () => form(app, { title: 'Add an Answer', html: R.fields(), focus: '#aQ', msg: 'Answer saved', go: (v) => answer(v) }),
      suggest: () => form(app, { title: `Suggest for ${ui.esc(p.name)}`, html: R.fields(null, 'send'), focus: '#aQ', msg: `Sent to ${p.name}`, go: (v) => app.profiles.suggest(p.id, v) }),
    });
  },
};

// ---------- gift lookup ----------
function noteForm(app, p, g) {
  app.sheet(g ? 'Edit Gift Note' : `Gift Note for ${ui.esc(p.name)}`, R.noteFields(g), (body) => {
    const err = body.querySelector('[data-err]');
    R.bindNote(body);
    if (!g) body.querySelector('#gnText').focus();
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = R.readNote(body);
      if (error) { err.textContent = error; return; }
      const undo = g ? await app.profiles.changeNote(g.id, value) : await app.profiles.note(p.id, value);
      app.closeSheet(); await drawn(app); said(app, g ? 'Saved' : 'Gift note saved', undo);
    });
    if (g) keepButtons(app, body, { kind: 'giftNote', id: g.id, name: g.text });
  });
}

export const gifts = {
  tab: 'family',
  back: 'profiles',
  title: ({ app, arg }) => { const p = who(app, arg); return p ? `Shopping for ${ui.esc(p.name)}?` : ''; },
  render({ app, arg, st }) {
    const p = who(app, arg);
    if (!p) return ui.empty('family', 'No profile');
    return R.gifts({ p, list: list(app, p.id), notes: self(app, p) ? null : app.notes.filter((g) => g.about === p.id), canNote: app.profiles.canNote, open: st.open, person: person(app, true) });
  },
  bind(m, { app, arg, st }) {
    const p = who(app, arg), note = (id) => app.notes.find((g) => g.id === id);
    if (!p) return;
    R.bindGifts(m, {
      fold: (k) => { st.open = { ...st.open, [k]: !st.open?.[k] }; app.refresh(); },
      status: (id) => app.profiles.changeNote(id, { status: R.nextStatus(note(id)) }).then(() => drawn(app)).catch(failed(app)),
      open: (id) => app.sheet('Gift Note', R.note(note(id), person(app, true)), null, app.profiles.canNote(note(id)) ? () => noteForm(app, p, note(id)) : null),
      add: () => noteForm(app, p),
    });
  },
};
