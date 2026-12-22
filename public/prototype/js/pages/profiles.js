/* Profiles: everyone's profile card in their color, the guessing game, and each person's profile page:
   answers grouped by topic with dates, each topic folded into its heading with a count, older answers as a time capsule, who entered answers for the
   younger kids, suggested answers the person confirms or corrects, and the gift lookup link.
   Plan: docs/plan/05-profiles.md ("Profile page", "Write rules") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const latest = (c, who) => c.data.answers.filter((a) => a.who === who);

  CC.pages.profiles = {
    tab: 'family',
    title: 'Profiles',
    back: 'family',
    render(c) {
      const people = c.data.people;
      return `<a class="hero game-hero tap" href="#game">${ui.ic('quiz', 'gh')}<span><b>Guessing Game</b><span class="sub">Pass the phone</span></span>${ui.ic('chev', 'chev')}</a>
        <div class="pgrid">${people.map((p) => `<a class="pcard tap" href="#profile-${p.id}" style="--pc:var(--${p.color})">${ui.av(p, 'big')}<b>${p.name}</b><span>${p.adult ? 'Adult' : `Age ${p.age}`}</span><span class="pc-n">${latest(c, p.id).length} answers</span></a>`).join('')}</div>
        ${fam.quizCard(c)}`;
    },
    bind: (main, c) => fam.bindQuiz(main, c),
  };

  function page(c, f, p) {
    const self = p.id === c.v.viewer.id;
    const mine = latest(c, p.id);
    const sugg = self ? f.suggestedForMe : [];
    const can = f.canAnswerFor(p.id);
    const groups = c.data.topics.map(([key, label, icon]) => {
      const list = mine.filter((a) => a.topic === key);
      if (!list.length) return '';
      // Each topic folds into its heading with its count of answers; tap opens it in place
      const open = !!c.st.ptOpen?.[key];
      const head = `<button class="pt-h tap" type="button" id="pt-${key}" data-pt="${key}" aria-expanded="${open}">${ui.ic(icon)}<b>${label}<span class="n">${list.length}</span></b>${ui.ic('chev', `chev${open ? ' up' : ''}`)}</button>`;
      if (!open) return `<section class="card ptopic shut">${head}</section>`;
      return `<section class="card ptopic">${head}${list.map((a) => {
        const tag = can ? 'button' : 'div';
        return `<${tag} class="pa${can ? ' tap' : ''}"${can ? ` type="button" data-edit="${a.id}"` : ''}><span class="q">${ui.esc(a.q)}</span><span class="a">${ui.esc(a.a)}</span>
          <span class="when">${ui.dateY(a.date)}${a.by ? ` · Entered by ${f.person(a.by).name}` : ''}</span>
          ${(a.old || []).map(([age, val, d]) => `<span class="capsule">${ui.ic('clock')}${age ? `Age ${age}` : ui.dateY(d)}: ${ui.esc(val)}</span>`).join('')}</${tag}>`;
      }).join('')}</section>`;
    }).join('');
    const sugCards = sugg.map((s) => `<section class="card sugg"><div class="t">${ui.av(f.person(s.by), 'sm')}<span>${f.person(s.by).name} suggested</span></div><div class="pa"><span class="q">${ui.esc(s.q)}</span><span class="a">${ui.esc(s.a)}</span></div>
      <div class="btns"><button class="btn p sm tap" type="button" data-conf="${s.id}">Correct</button><button class="btn s sm tap" type="button" data-corr="${s.id}">Not quite</button></div></section>`).join('');
    return `<section class="p-hero" style="--pc:var(--${p.color})">${ui.av(p, 'xl')}<b>${p.name}</b><span>${p.adult ? 'Adult' : `Age ${p.age}`}</span></section>
      <div class="btns p-btns">${self ? '' : `<a class="btn p tap" href="#gifts-${p.id}">${ui.ic('gift')}Shopping for ${p.name}?</a>`}${self ? '' : `<button class="btn s tap" type="button" id="pSuggest">Suggest an Answer</button>`}${can ? `<button class="btn ${self ? 'p' : 's'} tap" type="button" id="pAdd">${ui.ic('plus')}Add an Answer</button>` : ''}</div>
      ${sugCards}${groups}`;
  }

  function answerForm(c, a, about) {
    return `<label class="field"><span>Topic</span><select id="aTopic">${c.data.topics.map(([k, l]) => `<option value="${k}"${a && a.topic === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Question</span><input id="aQ" type="text" value="${a ? ui.esc(a.q) : ''}"></label>
      <label class="field"><span>Answer</span><input id="aA" type="text" value="${a ? ui.esc(a.a) : ''}"></label>
      <button class="btn p w tap" type="button" id="aSave">${about ? 'Send' : 'Save'}</button>`;
  }

  function openAnswer(c, f, p, a) {
    const topic = c.data.topics.find(([k]) => k === a.topic)[1];
    c.app.sheet(ui.esc(a.q), CC.form.details([['Answer', ui.esc(a.a)], ['Topic', ui.esc(topic)], ['Date', ui.dateY(a.date)], a.by && ['Entered by', ui.esc(f.person(a.by).name)],
      ...(a.old || []).map(([age, val, d]) => [age ? `Age ${age}` : ui.dateY(d), ui.esc(val)])]), null, () => editAnswer(c, p, a));
  }

  // Adding an answer to p's profile, or changing a. A new answer keeps the one before it, with its date.
  function editAnswer(c, p, a) {
    const F = CC.form, item = a && { kind: 'answer', rec: a };
    c.app.sheet(a ? `Edit ${ui.esc(a.q)}` : 'Add an Answer', `${F.select('aTopic', 'Topic', c.data.topics.map(([k, l]) => [k, l]), a?.topic)}
      ${F.text('aQ', 'Question', a?.q, 'type="text"')}
      ${F.text('aA', 'Answer', a?.a, 'type="text"')}
      ${F.save(item, c)}`, (body) => {
      if (!a) body.querySelector('#aQ').focus();
      F.bindSave(body, c, item, (val) => {
        const n = { topic: val('aTopic'), q: val('aQ'), a: val('aA') };
        if (!n.q) return 'Question is required';
        if (!n.a) return 'Answer is required';
        const now = { date: c.data.today, by: c.v.viewer.id === p.id ? undefined : c.v.viewer.id };
        if (!a) { F.add(c, c.data.answers, { id: 'an' + Date.now(), who: p.id, ...n, ...now }, 'Answer saved'); return; }
        const age = p.age ? p.age - (2026 - +a.date.slice(0, 4)) : null;
        if (n.a !== a.a) Object.assign(n, now, { old: [[age, a.a, a.date], ...(a.old || [])] });
        F.change(c, a, n, 'Answer saved');
      });
    });
  }

  CC.pages.profile = {
    tab: 'family',
    title: (c) => ui.esc(c.v.person(c.arg)?.name || ''),
    back: 'profiles',
    render(c) {
      const f = fam.fv(c);
      const p = f.person(c.arg) || f.viewer;
      return page(c, f, p);
    },
    bind(main, c) {
      const f = fam.fv(c);
      const p = f.person(c.arg) || f.viewer;
      main.querySelectorAll('[data-pt]').forEach((b) => b.addEventListener('click', () => { c.st.ptOpen = { ...c.st.ptOpen, [b.dataset.pt]: !c.st.ptOpen?.[b.dataset.pt] }; c.app.refresh(); }));
      main.querySelectorAll('[data-conf]').forEach((b) => b.addEventListener('click', () => {
        const s = c.data.suggested.find((x) => x.id === b.dataset.conf);
        const a = { id: 'an' + Date.now(), who: p.id, topic: s.topic, q: s.q, a: s.a, date: c.data.today };
        c.data.suggested.splice(c.data.suggested.indexOf(s), 1); c.data.answers.push(a);
        c.app.refresh(); c.app.toast('Answer confirmed', () => { c.data.answers.splice(c.data.answers.indexOf(a), 1); c.data.suggested.push(s); });
      }));
      main.querySelectorAll('[data-corr]').forEach((b) => b.addEventListener('click', () => {
        const s = c.data.suggested.find((x) => x.id === b.dataset.corr);
        c.app.sheet('Not quite', answerForm(c, { topic: s.topic, q: s.q, a: '' }).replace('<span>Answer</span>', '<span>Correct answer</span>'), (body, close) => {
          body.querySelector('#aA').focus();
          body.querySelector('#aSave').addEventListener('click', () => {
            const val = body.querySelector('#aA').value.trim();
            if (!val) return;
            c.data.suggested.splice(c.data.suggested.indexOf(s), 1);
            c.data.answers.push({ id: 'an' + Date.now(), who: p.id, topic: body.querySelector('#aTopic').value, q: body.querySelector('#aQ').value.trim() || s.q, a: val, date: c.data.today });
            close(); c.app.refresh(); c.app.toast('Answer saved');
          });
        });
      }));
      main.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openAnswer(c, f, p, c.data.answers.find((a) => a.id === b.dataset.edit))));
      main.querySelector('#pAdd')?.addEventListener('click', () => editAnswer(c, p));
      main.querySelector('#pSuggest')?.addEventListener('click', () => {
        c.app.sheet(`Suggest for ${p.name}`, answerForm(c, null, p), (body, close) => {
          body.querySelector('#aQ').focus();
          body.querySelector('#aSave').addEventListener('click', () => {
            const q = body.querySelector('#aQ').value.trim(), val = body.querySelector('#aA').value.trim();
            if (!q || !val) return;
            const s = { id: 'sa' + Date.now(), about: p.id, by: c.v.viewer.id, topic: body.querySelector('#aTopic').value, q, a: val };
            c.data.suggested.push(s);
            close(); c.app.toast(`Sent to ${p.name}`, () => c.data.suggested.splice(c.data.suggested.indexOf(s), 1));
          });
        });
      });
    },
  };
})();
