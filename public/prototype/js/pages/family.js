/* Family tab: tonight's dinner, the family screens as tiles, and the quiz prompt card. Also shared pieces
   for the family screens (CC.fam): avatar stacks, person chips, bar charts and the quiz card
   used here, on Home and in Kids' Corner. Plan: docs/plan/04-family.md, docs/plan/05-profiles.md ("Quiz prompts") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const D = CC.views.dinner; // public/js/shared/views-dinner.js
  document.body.insertAdjacentHTML('afterbegin', CC.familySprite);

  const fam = {
    fv: (c) => CC.familyView(c.data, c.v.viewer.id),
    avs: (v, ids, max) => D.avs(v.person, ids, max),
    names: (v, ids) => D.names(v.person, CC.everyone, ids),
    // Weekly trend bars; the last bar is this week
    bars: (vals, labels) => {
      const max = Math.max(...vals, 1);
      return `<div class="wbars" aria-hidden="true">${vals.map((n, i) => `<span><i style="height:${Math.max(4, Math.round((n / max) * 100))}%"${i === vals.length - 1 ? ' class="on"' : ''}></i><small>${labels[i]}</small></span>`).join('')}</div>`;
    },
    weekLabels: ['Nov 8', 'Nov 15', 'Nov 22', 'Nov 29', 'Dec 6', 'Dec 13'],
    personChips: (name, people, cur) => ui.chips(name, people.map((p) => [p.id, p.name, ui.dot(p)]), cur),

    // Quiz prompt: one question, with Answer, Skip, Not now and "3 more?". Never a nag.
    quizCard(c) {
      const st = (CC.app.state.quiz ||= { i: 0, hidden: false, extra: 0 });
      const q = c.data.quiz[st.i % c.data.quiz.length];
      if (st.hidden) return '';
      const opts = q.form === 'this' || q.form === 'pick'
        ? `<div class="qopts${q.form === 'this' ? ' two' : ''}">${q.opts.map((o) => `<button class="qopt tap" type="button" data-qa="${ui.esc(o)}">${ui.esc(o)}</button>`).join('')}</div>`
        : q.form === 'scale'
          ? `<div class="qopts scale">${[1, 2, 3, 4, 5].map((n) => `<button class="qopt tap" type="button" data-qa="${n}" aria-label="${n} of 5">${n}</button>`).join('')}</div>`
          : `<div class="qtext"><input id="qText" type="text" aria-label="Answer"><button class="btn p sm tap" type="button" data-qa="">Answer</button></div>`;
      return `<section class="quiz card" aria-label="Quiz">
        <div class="qh">${ui.ic('quiz')}<div><span class="muted">${st.extra ? `${st.extra} more` : 'Quiz'}</span><b>${ui.esc(q.q)}</b></div></div>
        ${opts}
        <div class="qfoot"><button class="btn g sm tap" type="button" data-qskip>Skip</button><button class="btn g sm tap" type="button" data-qlater>Not now</button><button class="btn s sm tap" type="button" data-qmore>3 more?</button></div>
      </section>`;
    },
    bindQuiz(main, c) {
      const st = CC.app.state.quiz;
      if (!st) return;
      const next = (msg) => { st.i++; if (st.extra) st.extra--; c.app.refresh(); if (msg) c.app.toast(msg); };
      main.querySelectorAll('[data-qa]').forEach((b) => b.addEventListener('click', () => {
        const val = b.dataset.qa || main.querySelector('#qText')?.value.trim();
        if (!val) { main.querySelector('#qText')?.focus(); return; }
        const q = c.data.quiz[st.i % c.data.quiz.length];
        c.data.answers.push({ id: 'an' + Date.now(), who: c.v.viewer.id, topic: q.topic, q: q.q, a: q.form === 'scale' ? `${val} of 5` : val, date: c.data.today, form: q.form, opts: q.opts });
        next('Answer saved');
      }));
      main.querySelector('[data-qskip]')?.addEventListener('click', () => next());
      main.querySelector('[data-qlater]')?.addEventListener('click', () => { st.hidden = true; c.app.refresh(); });
      main.querySelector('[data-qmore]')?.addEventListener('click', () => { st.extra = 3; st.i++; c.app.refresh(); });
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
      return `${D.tonight({ d: d && { ...d, m: d.meal ? CC.find(c.data, 'meal', d.meal) : null }, person: c.v.person, all: CC.everyone })}
        <div class="tiles">${TILES.map(([h, i, l]) => `<a class="tile2 tap" href="${h}">${ui.ic(i, i)}${l}</a>`).join('')}</div>
        ${fam.quizCard(c)}`;
    },
    bind: (main, c) => fam.bindQuiz(main, c),
  };
})();
