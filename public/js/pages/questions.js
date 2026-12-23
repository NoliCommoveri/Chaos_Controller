// Questions (decision 174): the quiz's questions by topic. Anyone adds one; kids change those they added, adults any.
// What it looks like is js/shared/views-questions.js; the records, js/core/profiles.js.
// Plan: docs/plan/05-profiles.md (Quiz prompts)
import { person } from './accounts.js';
import { drawn, keepButtons, said } from './keep.js';
import { run } from './settings.js';

const Q = globalThis.CC.views.questions;

function form(app, x, topic) {
  app.sheet(x ? 'Edit Question' : 'Add Question', Q.fields(x, topic), (body) => {
    const err = body.querySelector('[data-err]');
    Q.bindFields(body, x);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = Q.read(body, app.questions, x);
      if (error) { err.textContent = error; return; }
      const undo = await app.profiles.question(value, x?.id);
      app.closeSheet(); await drawn(app); said(app, x ? 'Saved' : 'Question added', undo);
    });
    if (x) keepButtons(app, body, { kind: 'profileQuestion', id: x.id, name: x.ask ?? x.q });
  });
}

export const questions = {
  tab: 'family',
  back: 'profiles',
  title: 'Questions',
  right: () => Q.right,
  render: ({ app, st }) => Q.screen({ list: app.questions, can: app.profiles.canQuestion, st, person: person(app, true) }),
  bind: (m, { app, st }) => Q.bind(m, app.root, st, { open: (id) => form(app, app.questions.find((x) => x.id === id)), add: () => form(app, null, st.open), redraw: () => app.refresh() }),
};
