/* Chores & Allowance: today's chores to check off (each completion its own record), the rest of the week,
   and allowance earned this week against what's possible, from the amounts that live with each chore.
   Adults see every kid's chores and add chores; a kid sees their own. Plan: docs/plan/04-family.md ("Chores and allowance") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function kidOf(c, f) {
    if (!c.v.adult) return c.v.viewer.id;
    return c.st.kid || f.choreKids[0].id;
  }
  const repeat = (ch) => (ch.days.length === 7 ? 'Daily' : ch.days.join(', '));

  function chores(c, f, kid) {
    const mine = f.chores.filter((ch) => ch.who === kid);
    const today = mine.filter((ch) => ch.days.includes(f.todayDow));
    const rest = mine.filter((ch) => !ch.days.includes(f.todayDow));
    const al = f.allowance(kid);
    const box = (ch) => {
      const on = ch.done.includes(c.data.today);
      return `<label class="chk tap"><input type="checkbox" data-done="${ch.id}"${on ? ' checked' : ''}><i aria-hidden="true">${ui.ic('check')}</i><span class="t"><b>${ui.esc(ch.name)}</b><span>${repeat(ch)} · ${ui.money(ch.amount)}</span></span><span class="cnt">${ch.done.length}/${ch.days.length}</span></label>`;
    };
    return `${ui.sec(`Today · ${today.filter((ch) => ch.done.includes(c.data.today)).length}/${today.length}`)}
      <section class="card chks">${today.length ? today.map(box).join('') : '<div class="ev none">No chores today</div>'}</section>
      ${rest.length ? `${ui.sec('Other Days')}<section class="card chks">${rest.map((ch) => `<div class="chk off"><i aria-hidden="true"></i><span class="t"><b>${ui.esc(ch.name)}</b><span>${repeat(ch)} · ${ui.money(ch.amount)}</span></span><span class="cnt">${ch.done.length}/${ch.days.length}</span></div>`).join('')}</section>` : ''}
      <section class="card pad allow"><div class="al-l"><span>Allowance</span><b>${ui.money(al.earned)} / ${ui.money(al.possible)}</b></div>${ui.meter(al.earned / al.possible)}</section>`;
  }

  function allowance(c, f) {
    return f.choreKids.map((k) => {
      const al = f.allowance(k.id);
      const weeks = [...c.data.allowanceWeeks[k.id], al.earned];
      return `<section class="card pad al-card"><div class="al-h">${ui.av(k)}<div class="t"><b>${k.name}</b><span class="muted">This week</span></div><b class="al-n">${ui.money(al.earned)}<small> / ${ui.money(al.possible)}</small></b></div>
        ${ui.meter(al.earned / al.possible)}
        ${fam.bars(weeks, ['Nov 16', 'Nov 23', 'Nov 30', 'Dec 7', 'Dec 14', 'Now'].slice(-weeks.length))}</section>`;
    }).join('');
  }

  function addForm(c, f) {
    return `<label class="field"><span>Chore</span><input id="chName" type="text"></label>
      <div class="field"><span>Who</span><div class="pick">${f.choreKids.map((k) => `<button class="pk tap" type="button" data-who="${k.id}" aria-pressed="${k.id === kidOf(c, f)}">${ui.av(k, 'sm')}${k.name}</button>`).join('')}</div></div>
      <div class="field"><span>Repeat</span><div class="pick days">${DAYS.map((d) => `<button class="pk tap" type="button" data-dow="${d}" aria-pressed="true">${d}</button>`).join('')}</div></div>
      <label class="field"><span>Amount</span><input id="chAmt" type="text" inputmode="decimal" value="0.50"></label>
      <button class="btn p w tap" type="button" id="chSave">Save</button>`;
  }

  CC.pages.chores = {
    tab: 'family',
    title: 'Chores & Allowance',
    back: 'family',
    render(c) {
      const f = fam.fv(c);
      const tab = c.st.tab || 'chores';
      const kid = kidOf(c, f);
      const chips = c.v.adult && tab === 'chores' ? fam.personChips('kid', f.choreKids, kid) : '';
      return `${ui.tabs('tab', [['chores', 'Chores'], ['allowance', 'Allowance']], tab)}${chips}
        ${tab === 'chores' ? chores(c, f, kid) : allowance(c, f)}
        ${c.v.adult && tab === 'chores' ? `<button class="btn s w tap" type="button" id="chAdd">${ui.ic('plus')}Add Chore</button>` : ''}`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      main.querySelectorAll('[data-done]').forEach((b) => b.addEventListener('change', () => {
        const ch = c.data.chores.find((x) => x.id === b.dataset.done);
        if (b.checked) ch.done.push(c.data.today); else ch.done = ch.done.filter((d) => d !== c.data.today);
        const id = b.dataset.done;
        c.app.refresh();
        main.querySelector(`[data-done="${id}"]`)?.focus({ preventScroll: true });
      }));
      main.querySelector('#chAdd')?.addEventListener('click', () => {
        c.app.sheet('Add Chore', addForm(c, f), (body, close) => {
          body.querySelectorAll('[data-dow]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));
          body.querySelectorAll('[data-who]').forEach((b) => b.addEventListener('click', () => { body.querySelectorAll('[data-who]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }));
          body.querySelector('#chName').focus();
          body.querySelector('#chSave').addEventListener('click', () => {
            const name = body.querySelector('#chName').value.trim();
            const amount = parseFloat(body.querySelector('#chAmt').value.replace(/[$,]/g, ''));
            const days = [...body.querySelectorAll('[data-dow][aria-pressed=true]')].map((b) => b.dataset.dow);
            const who = body.querySelector('[data-who][aria-pressed=true]')?.dataset.who;
            if (!name || !(amount >= 0) || !days.length || !who) return;
            const ch = { id: 'c' + Date.now(), name, who, days, amount, done: [] };
            c.data.chores.push(ch);
            c.st.kid = who;
            close(); c.app.refresh();
            c.app.toast('Chore added', () => c.data.chores.splice(c.data.chores.indexOf(ch), 1));
          });
        });
      });
    },
  };
})();
