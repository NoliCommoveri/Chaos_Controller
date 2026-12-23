/* What Questions looks like (decision 174): the quiz's questions by topic, one topic open at a time, and the form that
   adds or changes one. Shared by the app and the prototype. Plan: docs/plan/05-profiles.md ("Quiz prompts") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui, profile: P } = CC, V = CC.views, R = V.profiles, Q = (V.questions = {});
  const { TOPICS } = CC.questions, esc = ui.esc, FIRST = 8; // rows before Show More, to stay under 1250px
  const FORMS = [['this', 'This or That'], ['pick', 'List'], ['scale', '1 to 5'], ['text', 'Short Text']];
  const AGES = [['0', 'All Ages'], ['11', '11 and Up']];
  const label = (set, v) => set.find(([k]) => k === String(v))[1];
  Q.right = `<button class="ib tap" type="button" id="qnAdd" aria-label="Add question">${ui.ic('plus')}</button>`;
  // list: the questions in use; can(q): this person may change it; st: { open: the topic, more }
  Q.screen = ({ list, can, st, person }) => TOPICS.map(([key, name, icon]) => {
    const l = list.filter((x) => x.topic === key);
    if (!l.length) return '';
    return R.fold('qt', key, esc(name), icon, l.length, st.open === key, () => {
      const shown = st.more ? l : l.slice(0, FIRST);
      return `${shown.map((x) => { const tag = can(x) ? 'button' : 'div', by = x.by && person(x.by);
        return `<${tag} class="qn${can(x) ? ' tap' : ''}"${can(x) ? ` type="button" data-qn="${esc(x.id)}"` : ''}><b>${esc(x.ask || x.q)}</b><span>${[label(FORMS, x.form), x.ages && label(AGES, x.ages), by && `Added by ${esc(by.name)}`].filter(Boolean).join(' · ')}</span></${tag}>`; }).join('')}${l.length > shown.length ? '<button class="btn s w tap" type="button" data-qmoreq>Show More</button>' : ''}`;
    });
  }).join('') || ui.empty('quiz', 'No questions');
  // on: { open(id), add(), redraw() }
  Q.bind = (m, root, st, on) => {
    m.querySelectorAll('[data-qt]').forEach((b) => b.addEventListener('click', () => { st.open = st.open === b.dataset.qt ? null : b.dataset.qt; st.more = false; on.redraw(); }));
    m.querySelector('[data-qmoreq]')?.addEventListener('click', () => { st.more = true; on.redraw(); m.querySelectorAll('.qn')[FIRST]?.focus?.({ preventScroll: true }); });
    m.querySelectorAll('[data-qn]').forEach((b) => b.addEventListener('click', () => on.open(b.dataset.qn)));
    root.querySelector('#qnAdd').onclick = on.add; // in the bar, which isn't drawn again with the screen
  };

  Q.fields = (x, topic) => `${R.topicSelect('qnTopic', x?.topic ?? topic)}${R.text('qnQ', 'Question', x?.ask || x?.q)}
    <div class="field"><span>Answer Type</span>${ui.chips('qnForm', FORMS, x?.form ?? 'this')}</div>
    <div class="field" id="qnOpts"><span>Choices</span><div class="subjs"></div><button class="btn s sm tap" type="button" data-addopt>${ui.ic('plus')}Add Choice</button></div>
    <div class="field"><span>Ages</span>${ui.chips('qnAges', AGES, String(x?.ages || 0))}</div>
    ${R.save(x ? 'Save' : `${ui.ic('plus')}Add Question`)}`;
  Q.bindFields = (body, x) => {
    const box = body.querySelector('.subjs'), add = body.querySelector('[data-addopt]'), form = () => R.pressed(body, 'qnForm');
    let opts = [...(x?.opts || [])];
    const typed = () => [...box.querySelectorAll('input')].map((i) => i.value);
    const draw = () => {
      const pick = form() === 'pick', n = pick ? Math.max(3, opts.length) : 2;
      body.querySelector('#qnOpts').hidden = !['this', 'pick'].includes(form());
      add.hidden = !pick;
      box.innerHTML = Array.from({ length: n }, (_, i) => `<div class="subj${pick ? '' : ' one'}"><input type="text" autocomplete="off" aria-label="Choice ${i + 1}" value="${esc(opts[i] ?? '')}">${pick ? `<button class="ib tap" type="button" data-rm="${i}" aria-label="Remove choice">${ui.ic('close')}</button>` : ''}</div>`).join('');
      box.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { opts = typed(); opts.splice(+b.dataset.rm, 1); draw(); add.focus({ preventScroll: true }); }));
    };
    R.press(body, 'qnForm', () => { const t = typed(); opts = [...t, ...opts.slice(t.length)]; draw(); });
    R.press(body, 'qnAges');
    add.addEventListener('click', () => { opts = [...typed(), '']; draw(); box.lastElementChild.querySelector('input').focus(); });
    draw();
  };
  // { error } or { value: { topic, q, ask, form, opts, ages } }. list: the questions in use
  Q.read = (body, list, x) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), words = val('qnQ'), form = R.pressed(body, 'qnForm'), hit = P.match(list.filter((y) => y.id !== x?.id), words);
    const opts = ['this', 'pick'].includes(form) ? [...body.querySelectorAll('.subjs input')].map((i) => i.value.trim()).filter(Boolean) : [];
    if (!words) return { error: 'Question is required' };
    if (hit) return { error: 'Question is already in use' };
    if (form === 'this' && opts.length < 2) return { error: 'Both choices are required' };
    if (form === 'pick' && opts.length < 2) return { error: 'At least 2 choices are required' };
    if (new Set(opts.map((o) => o.toLowerCase())).size < opts.length) return { error: 'Each choice must be different' };
    // One whose profile label is shorter than its question keeps the label unless its words change
    const kept = x?.ask && words === x.ask;
    return { value: { topic: val('qnTopic'), q: kept ? x.q : words, ask: kept ? x.ask : undefined, form, opts, ages: +R.pressed(body, 'qnAges') } };
  };
})();
