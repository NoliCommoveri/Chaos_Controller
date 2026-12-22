/* Chores & Allowance: today's chores to check off (each completion its own record), the rest of the week,
   and allowance earned this week against what's possible, from the amounts that live with each chore.
   Adults see every kid's chores and add chores; a kid sees their own. Plan: docs/plan/04-family.md ("Chores and allowance") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  function kidOf(c, f) {
    if (!c.v.adult) return c.v.viewer.id;
    return (f.choreKids.find((k) => k.id === c.st.kid) || f.choreKids[0])?.id;
  }
  const repeat = (ch) => (ch.days.length === 7 ? 'Daily' : ch.days.join(', '));

  function chores(c, f, kid) {
    const mine = f.chores.filter((ch) => ch.who === kid);
    const today = mine.filter((ch) => ch.days.includes(f.todayDow));
    const rest = mine.filter((ch) => !ch.days.includes(f.todayDow));
    const al = f.allowance(kid);
    const text = (ch) => `<b>${ui.esc(ch.name)}</b><span>${repeat(ch)} · ${ui.money(ch.amount)}</span>`;
    const open = (ch) => `<button class="t tap linkish" type="button" id="ch-${ch.id}" data-chore="${ch.id}">${text(ch)}</button>`;
    const box = (ch) => {
      const on = ch.done.includes(c.data.today);
      // An adult ticks the box and opens the chore from its name; a kid ticks anywhere on the row
      if (c.v.adult) return `<div class="chk"><label class="cbox tap"><input type="checkbox" data-done="${ch.id}"${on ? ' checked' : ''} aria-label="${ui.esc(ch.name)}"><i aria-hidden="true">${ui.ic('check')}</i></label>${open(ch)}<span class="cnt">${ch.done.length}/${ch.days.length}</span></div>`;
      return `<label class="chk tap"><input type="checkbox" data-done="${ch.id}"${on ? ' checked' : ''}><i aria-hidden="true">${ui.ic('check')}</i><span class="t">${text(ch)}</span><span class="cnt">${ch.done.length}/${ch.days.length}</span></label>`;
    };
    return `${ui.sec(`Today · ${today.filter((ch) => ch.done.includes(c.data.today)).length}/${today.length}`)}
      <section class="card chks">${today.length ? today.map(box).join('') : '<div class="ev none">No chores today</div>'}</section>
      ${rest.length ? `${ui.sec('Other Days')}<section class="card chks">${rest.map((ch) => `<div class="chk off"><i aria-hidden="true"></i>${c.v.adult ? open(ch) : `<span class="t">${text(ch)}</span>`}<span class="cnt">${ch.done.length}/${ch.days.length}</span></div>`).join('')}</section>` : ''}
      <section class="card pad allow"><div class="al-l"><span>Allowance</span><b>${ui.money(al.earned)} / ${ui.money(al.possible)}</b></div>${ui.meter(al.earned / al.possible)}</section>`;
  }

  function allowance(c, f) {
    return f.choreKids.map((k) => {
      const al = f.allowance(k.id);
      const weeks = [...(c.data.allowanceWeeks[k.id] || []), al.earned];
      return `<section class="card pad al-card"><div class="al-h">${ui.av(k)}<div class="t"><b>${k.name}</b><span class="muted">This week</span></div><b class="al-n">${ui.money(al.earned)}<small> / ${ui.money(al.possible)}</small></b></div>
        ${ui.meter(al.earned / al.possible)}
        ${fam.bars(weeks, ['Nov 16', 'Nov 23', 'Nov 30', 'Dec 7', 'Dec 14', 'Now'].slice(-weeks.length))}</section>`;
    }).join('');
  }

  const openChore = (c, f, ch) => c.app.sheet(ui.esc(ch.name), CC.form.details([['Who', ui.esc(f.person(ch.who).name)], ['Repeat', repeat(ch)], ['Amount', ui.money(ch.amount)], ['This week', `${ch.done.length} of ${ch.days.length}`]]), null, () => form(c, f, ch));

  // Adding a chore, or changing ch
  function form(c, f, ch) {
    const F = CC.form, item = ch && { kind: 'chore', rec: ch };
    c.app.sheet(ch ? `Edit ${ui.esc(ch.name)}` : 'Add Chore', `${F.text('chName', 'Chore', ch?.name, 'type="text"')}
      ${F.who('chWho', 'Who', f.choreKids, [ch ? ch.who : kidOf(c, f)])}
      <div class="field"><span>Repeat</span><div class="pick days">${DAYS.map((d) => `<button class="pk tap" type="button" data-dow="${d}" aria-pressed="${!ch || ch.days.includes(d)}">${d}</button>`).join('')}</div></div>
      ${F.money('chAmt', 'Amount', ch ? ch.amount : 0.5)}
      ${F.save(item, c)}`, (body) => {
      F.bindWho(body, 'chWho', true);
      body.querySelectorAll('[data-dow]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
      if (!ch) body.querySelector('#chName').focus();
      F.bindSave(body, c, item, (val) => {
        const [who] = F.chosen(body, 'chWho');
        const n = { name: val('chName'), who, days: [...body.querySelectorAll('[data-dow][aria-pressed=true]')].map((b) => b.dataset.dow), amount: F.num(val('chAmt')) };
        const err = !n.name ? 'Chore is required' : !who ? 'Select who it is for' : !n.days.length ? 'Select a day' : !(n.amount >= 0) ? 'Amount is required' : '';
        if (err) return err;
        c.st.kid = who;
        if (ch) F.change(c, ch, { ...n, ...CC.records.given(ch, who) }); else F.add(c, c.data.chores, { id: 'c' + Date.now(), ...n, done: [] }, 'Chore added');
      });
    });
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
      main.querySelectorAll('[data-chore]').forEach((b) => b.addEventListener('click', () => openChore(c, f, c.data.chores.find((x) => x.id === b.dataset.chore))));
      main.querySelector('#chAdd')?.addEventListener('click', () => form(c, f));
    },
  };
})();
