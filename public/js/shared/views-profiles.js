/* What profiles look like: the quiz card, everyone's cards, a person's page with its answers by topic, adding,
   changing and suggesting an answer, and "Shopping for [name]?" with gift notes. Shared by the app and the prototype;
   each side finds the records and changes them. What an answer and a question hold, and the newest answers, are
   js/shared/profile-figures.js; the questions list is js/shared/views-questions.js.
   Plan: docs/plan/05-profiles.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui, profile: P } = CC, V = (CC.views ||= {}), R = (V.profiles = {});
  const { TOPICS } = CC.questions, esc = ui.esc;
  const STATUS = [['idea', 'Idea'], ['bought', 'Bought'], ['given', 'Given']];
  const statusOf = (g) => STATUS.find(([k]) => k === g.status)[1];
  const about = (p) => (p.adult ? 'Adult' : p.age == null ? 'Kid' : `Age ${p.age}`);
  const text = (id, label, val) => `<label class="field"><span>${label}</span><input id="${id}" type="text" autocomplete="off" value="${esc(val ?? '')}"></label>`;
  const save = (label) => `<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${label}</button>`;
  const kv = (rows) => `<div class="card pad"><dl class="kv">${rows.filter(Boolean).map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl></div>`;
  const topicSelect = (id, cur) => `<label class="field"><span>Topic</span><select id="${id}">${TOPICS.map(([k, l]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  // A topic, or a block of the gift page, folded into its heading with its count; a tap opens it in place
  const fold = (attr, key, title, icon, n, open, rows) => `<section class="card ptopic${open ? '' : ' shut'}"><button class="pt-h tap" type="button" id="${attr}-${key}" data-${attr}="${key}" aria-expanded="${open}">${ui.ic(icon)}<b>${title}<span class="n">${n}</span></b>${ui.ic('chev', `chev${open ? ' up' : ''}`)}</button>${open ? rows() : ''}</section>`;
  Object.assign(R, { text, save, topicSelect, fold });

  // ---------- quiz ----------
  // One question, with Answer, Skip, Not now and "3 more?". Never a nag. st: { hidden, extra, passed: [ids], draft }
  R.quiz = (q, st) => {
    if (!q || st.hidden) return '';
    // A list is one row however many choices it has, so Home stays under 1250px
    const opts = q.form === 'this'
      ? `<div class="qopts two">${q.opts.map((o) => `<button class="qopt tap" type="button" data-qa="${esc(o)}">${esc(o)}</button>`).join('')}</div>`
      : q.form === 'scale'
        ? `<div class="qopts scale">${[1, 2, 3, 4, 5].map((n) => `<button class="qopt tap" type="button" data-qa="${n}" aria-label="${n} of 5">${n}</button>`).join('')}</div>`
        : `<div class="qtext">${q.form === 'pick' ? `<select id="qText" aria-label="Answer"><option value="">Select</option>${q.opts.map((o) => `<option${o === st.draft ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input id="qText" type="text" autocomplete="off" aria-label="Answer" value="${esc(st.draft || '')}">`}<button class="btn p sm tap" type="button" data-qa="">Answer</button></div>`;
    return `<section class="quiz card" aria-label="Quiz">
        <div class="qh">${ui.ic('quiz')}<div><span class="muted">${st.extra ? `${st.extra} more` : 'Quiz'}</span><b>${esc(q.ask || q.q)}</b></div></div>
        ${opts}
        <div class="qfoot"><button class="btn g sm tap" type="button" data-qskip>Skip</button><button class="btn g sm tap" type="button" data-qlater>Not now</button><button class="btn s sm tap" type="button" data-qmore>3 more?</button></div>
      </section>`;
  };
  // on: { answer(value), skip(), later(), redraw() }
  R.bindQuiz = (m, q, st, on) => {
    const box = m.querySelector('.quiz');
    if (!box) return;
    const input = box.querySelector('#qText');
    let busy = false; // one tap, one answer
    const step = async (fn) => { if (busy) return; busy = true; try { await fn(); } finally { busy = false; } };
    const next = () => { st.draft = ''; if (st.extra) st.extra--; };
    input?.addEventListener('input', () => { st.draft = input.value; });
    box.querySelectorAll('[data-qa]').forEach((b) => b.addEventListener('click', () => step(async () => {
      const val = b.dataset.qa || input?.value.trim();
      if (!val) { input?.focus(); return; }
      await on.answer(q.form === 'scale' ? `${val} of 5` : val, next);
    })));
    box.querySelector('[data-qskip]').addEventListener('click', () => step(async () => { next(); await on.skip(); }));
    box.querySelector('[data-qlater]').addEventListener('click', () => step(async () => { st.hidden = true; await on.later(); }));
    box.querySelector('[data-qmore]').addEventListener('click', () => { st.extra = 3; st.draft = ''; (st.passed ||= []).push(q.id); on.redraw(); });
  };

  // ---------- everyone ----------
  R.right = `<a class="ib tap" href="#questions" aria-label="Questions">${ui.ic('list')}</a>`;
  // count(id): how many answers
  R.screen = ({ people, count }) => `<div class="pgrid">${people.map((p) => { const n = count(p.id); return `<a class="pcard tap" href="#profile-${esc(p.id)}" style="--pc:var(--${p.color})">${ui.av(p, 'big')}<b>${esc(p.name)}</b><span>${about(p)}</span><span class="pc-n">${n} ${n === 1 ? 'answer' : 'answers'}</span></a>`; }).join('')}</div>`;

  // ---------- one person ----------
  // An older answer: how old they were, or the day for an adult
  const then = (p, a) => (!p.adult && p.birthday && a.date >= p.birthday ? `Age ${V.ageOn(p.birthday, a.date)}` : ui.dateY(a.date));
  // list: their newest answers; can: this person answers for them; sugg: the suggestions to settle
  // One suggestion shows at a time, with how many wait, to stay under 1250px
  R.page = ({ p, self, can, list, sugg, open = {}, person }) => `<section class="p-hero" style="--pc:var(--${p.color})">${ui.av(p, 'xl')}<b>${esc(p.name)}</b><span>${about(p)}</span></section>
      <div class="btns p-btns">${self ? '' : `<a class="btn p tap" href="#gifts-${esc(p.id)}">${ui.ic('gift')}Shopping for ${esc(p.name)}?</a><button class="btn s tap" type="button" id="pSuggest">Suggest an Answer</button>`}${can ? `<button class="btn ${self ? 'p' : 's'} tap" type="button" id="pAdd">${ui.ic('plus')}Add an Answer</button>` : ''}</div>
      ${sugg.slice(0, 1).map((s) => { const by = person(s.by); return `<section class="card sugg"><div class="t">${by ? ui.av(by, 'sm') : ''}<span>${esc(by?.name ?? '')} suggested</span>${sugg.length > 1 ? `<span class="n">1 of ${sugg.length}</span>` : ''}</div><div class="pa"><span class="q">${esc(s.q)}</span><span class="a">${esc(s.a)}</span></div>
      <div class="btns"><button class="btn p sm tap" type="button" data-conf="${esc(s.id)}">Correct</button><button class="btn s sm tap" type="button" data-corr="${esc(s.id)}">Not quite</button></div></section>`; }).join('')}
      ${TOPICS.map(([key, label, icon]) => {
        const l = list.filter((a) => a.topic === key), tag = can ? 'button' : 'div';
        return l.length ? fold('pt', key, esc(label), icon, l.length, !!open[key], () => l.map((a) => `<${tag} class="pa${can ? ' tap' : ''}"${can ? ` type="button" data-edit="${esc(a.id)}"` : ''}><span class="q">${esc(a.q)}</span><span class="a">${esc(a.a)}</span>
          <span class="when">${ui.dateY(a.date)}${a.by && person(a.by) ? ` · Entered by ${esc(person(a.by).name)}` : ''}</span>
          ${a.old.map((o) => `<span class="capsule">${ui.ic('clock')}${then(p, o)}: ${esc(o.a)}</span>`).join('')}</${tag}>`).join('')) : '';
      }).join('')}
      ${list.length || sugg.length ? '' : ui.empty('quiz', 'No answers')}`;
  // on: { fold(key), confirm(id), correct(id), edit(id), add(), suggest() }
  R.bindPage = (m, on) => {
    const each = (sel, key, fn) => m.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => fn(b.dataset[key])));
    each('[data-pt]', 'pt', on.fold); each('[data-conf]', 'conf', on.confirm); each('[data-corr]', 'corr', on.correct); each('[data-edit]', 'edit', on.edit);
    m.querySelector('#pAdd')?.addEventListener('click', on.add);
    m.querySelector('#pSuggest')?.addEventListener('click', on.suggest);
  };
  R.answer = (p, a, person) => kv([['Answer', a.a], ['Topic', TOPICS.find(([k]) => k === a.topic)[1]], ['Date', ui.dateY(a.date)], a.by && person(a.by) && ['Entered by', person(a.by).name], ...a.old.map((o) => [then(p, o), o.a])]);
  // mode: 'send' for a suggestion, 'correct' for Not quite
  R.fields = (a, mode) => `${topicSelect('aTopic', a?.topic)}${text('aQ', 'Question', a?.q)}${text('aA', mode === 'correct' ? 'Correct answer' : 'Answer', a?.a)}${save(mode === 'send' ? 'Send' : 'Save')}`;
  // { error } or { value: { topic, q, a } }
  R.read = (body) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), value = { topic: val('aTopic'), q: val('aQ'), a: val('aA') };
    return !value.q ? { error: 'Question is required' } : !value.a ? { error: 'Answer is required' } : { value };
  };

  // ---------- gift lookup ----------
  // list: their newest answers; notes: the gift notes this person may see, null on their own page; canNote(g)
  R.gifts = ({ p, list, notes, canNote, open = {}, person }) => {
    const wish = P.role(list, 'wish', 'wishlist'), has = P.role(list, 'has', 'already has');
    const block = (key, title, icon, rows) => (rows.length ? fold('gb', key, title, icon, rows.length, !!open[key], () => rows.map(([q, a]) => `<div class="pa"><span class="q">${esc(q)}</span><span class="a">${esc(a)}</span></div>`).join('')) : '');
    const of = (...topics) => list.filter((a) => topics.includes(a.topic)).map((a) => [a.q, a.a]);
    return `<section class="hero gift-hero" style="--pc:var(--${p.color})">${ui.av(p, 'big')}<div><span class="lbl">Wishlist</span><b>${wish ? esc(wish.a) : '—'}</b></div></section>
        ${block('likes', 'Likes', 'star', of('food', 'fun', 'school'))}
        ${block('sizes', 'Sizes', 'shirt', of('sizes'))}
        ${block('now', 'Right Now', 'star', of('now'))}
        ${block('has', 'Already Has', 'gift', has ? [['Has', has.a]] : [])}
        ${notes ? `${ui.sec('Gift Notes', `<button class="tap" type="button" id="gnAdd">${ui.ic('plus')}Add</button>`)}
        <div class="rows">${notes.length ? notes.map((g) => { const by = person(g.by); return `<div class="row gnote">${by ? ui.av(by, 'sm') : ''}<button class="t tap linkish" type="button" id="gn-${esc(g.id)}" data-note="${esc(g.id)}"><b>${esc(g.text)}</b><span>${esc(by?.name ?? '')} · ${ui.date(g.date)}</span></button>
          ${canNote(g) ? `<button class="tag st-${g.status} tap" type="button" id="gs-${esc(g.id)}" data-st="${esc(g.id)}" aria-label="Status: ${statusOf(g)}. Change">${statusOf(g)}</button>` : `<span class="tag st-${g.status}">${statusOf(g)}</span>`}</div>`; }).join('') : ui.empty('gift', 'No gift notes')}</div>` : ''}`;
  };
  R.nextStatus = (g) => STATUS[(STATUS.findIndex(([k]) => k === g.status) + 1) % STATUS.length][0];
  // on: { fold(key), status(id), open(id), add() }
  R.bindGifts = (m, on) => {
    m.querySelectorAll('[data-gb]').forEach((b) => b.addEventListener('click', () => on.fold(b.dataset.gb)));
    m.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => on.status(b.dataset.st)));
    m.querySelectorAll('[data-note]').forEach((b) => b.addEventListener('click', () => on.open(b.dataset.note)));
    m.querySelector('#gnAdd')?.addEventListener('click', on.add);
  };
  R.note = (g, person) => `<div class="card pad">${esc(g.text)}</div>${kv([['For', person(g.about)?.name ?? ''], ['Added by', person(g.by)?.name ?? ''], ['Date', ui.dateY(g.date)], ['Status', statusOf(g)]])}`;
  R.noteFields = (g) => `<label class="field"><span>Idea</span><textarea id="gnText">${esc(g?.text ?? '')}</textarea></label>
      <div class="field"><span>Status</span>${ui.chips('gnst', STATUS, g?.status || 'idea')}</div>${save('Save')}`;
  R.bindNote = (body) => R.press(body, 'gnst');
  R.readNote = (body) => { const t = body.querySelector('#gnText').value.trim(); return t ? { value: { text: t, status: R.pressed(body, 'gnst') } } : { error: 'Idea is required' }; };
  R.press = (body, name, then) => body.querySelectorAll(`[data-chip=${name}]`).forEach((b, _, all) => b.addEventListener('click', () => { all.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); then?.(); }));
  R.pressed = (body, name) => body.querySelector(`[data-chip=${name}][aria-pressed=true]`)?.dataset.v;
})();
