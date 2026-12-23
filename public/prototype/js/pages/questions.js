/* Questions (decision 174): the quiz's questions by topic. Anyone adds one; kids change those they added, adults any.
   What it looks like is public/js/shared/views-questions.js. Plan: docs/plan/05-profiles.md ("Quiz prompts") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const Q = CC.views.questions;

  function form(c, x) {
    const F = CC.form, item = x && { kind: 'question', rec: x };
    c.app.sheet(x ? 'Edit Question' : 'Add Question', Q.fields(x, c.st.open) + (x ? CC.keep.buttons(c, item) : ''), (body) => {
      Q.bindFields(body, x);
      F.bindSave(body, c, item, () => {
        const { error, value } = Q.read(body, c.data.questions, x);
        if (error) return error;
        if (x) F.change(c, x, value); else F.add(c, c.data.questions, { id: 'q' + Date.now(), by: c.v.viewer.id, ...value }, 'Question added', null, true);
      });
    });
  }

  CC.pages.questions = {
    tab: 'family',
    title: 'Questions',
    back: 'profiles',
    right: () => Q.right,
    render: (c) => Q.screen({ list: c.data.questions, can: fam.fv(c).canChangeQuestion, st: c.st, person: c.v.person }),
    bind: (main, c) => Q.bind(main, c.app.root, c.st, { open: (id) => form(c, c.data.questions.find((x) => x.id === id)), add: () => form(c), redraw: () => c.app.refresh() }),
  };
})();
