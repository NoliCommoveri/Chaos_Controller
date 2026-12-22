/* Screen Time: weekly hours by person and category, trends against last month, game limits highlighted.
   Kids see their own and their siblings' (family key); adults see everyone's, the adults' too (money key).
   Adults sort apps into categories and choose which count; kids can't change them. Adults see when a
   kid's phone has Usage access off. Blocking and limits are Family Link's (decision 36).
   By Category and Apps are tabs under the week, Apps with its count (decision 114).
   Plan: docs/plan/06-phone-and-waste.md ("App usage time") */
(() => {
  const CC = globalThis.CC;
  const { ui, up } = CC;

  const openApp = (c, who, app) => c.app.sheet(ui.esc(app[0]), CC.form.details([['Category', c.data.screen.cats.find((x) => x[0] === app[1])[1]], ['This week', up.hrs(app[2])]]), null, () => catSheet(c, who, app));

  function catSheet(c, who, app) {
    const s = c.data.screen;
    c.app.sheet(`Edit ${ui.esc(app[0])}`, `<label class="field"><span>Category</span><select id="catSel">${s.cats.map(([k, l]) => `<option value="${k}"${k === app[1] ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <button class="btn p w tap" type="button" data-save>Save</button>`, (body, close) => {
      body.querySelector('[data-save]').addEventListener('click', () => {
        const before = app[1];
        const nw = body.querySelector('#catSel').value;
        const p = s.people[who];
        p.week[before] -= app[2]; p.week[nw] = (p.week[nw] || 0) + app[2]; app[1] = nw;
        close(); c.app.refresh();
        c.app.toast(`${app[0]}: ${s.cats.find((x) => x[0] === nw)[1]}`, () => { p.week[nw] -= app[2]; p.week[before] += app[2]; app[1] = before; });
      });
    });
  }

  function countsSheet(c) {
    const s = c.data.screen;
    c.app.sheet('Counted Categories', `<div class="card pad">${s.cats.filter(([k]) => k !== 'unsorted').map(([k, l]) => `<label class="switch"><span class="sw-l">${ui.ic(up.CAT[k][0])}${l}</span><input type="checkbox" data-count="${k}"${s.counts.includes(k) ? ' checked' : ''}><i aria-hidden="true"></i></label>`).join('')}</div>`, (body) => {
      body.querySelectorAll('[data-count]').forEach((b) => b.addEventListener('change', () => {
        const k = b.dataset.count;
        s.counts = b.checked ? [...s.counts, k] : s.counts.filter((x) => x !== k);
        c.app.refresh();
      }));
    });
  }

  CC.pages.screen = {
    tab: 'more',
    back: 'more',
    title: 'Screen Time',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="counts" aria-label="Counted categories">${ui.ic('sliders-l')}</button>` : '<span></span>'),
    render(c) {
      const { data, v, st } = c;
      const pv = CC.viewPhone(data, v.viewer.id);
      const s = data.screen;
      const who = pv.screenIds.includes(st.who) ? st.who : pv.screenIds.includes(c.arg) ? c.arg : pv.screenIds[0];
      const p = s.people[who];
      const person = v.person(who);
      const total = Object.values(p.week).reduce((n, x) => n + x, 0);
      const counted = s.counts.reduce((n, k) => n + (p.week[k] || 0), 0);
      const lim = data.limits.find((l) => l.what === 'Games');
      const weeks = p.weeks.map((h, i) => [i === p.weeks.length - 1 ? 'This' : `${p.weeks.length - 1 - i}w`, h]);
      const cats = s.cats.filter(([k]) => p.week[k] > 0).sort((a, b) => p.week[b[0]] - p.week[a[0]]);
      return `${ui.chips('who', pv.screenIds.map((id) => [id, v.person(id).name, ui.dot(v.person(id))]), who)}
        ${p.accessOff && pv.adult ? `<div class="card glow-card warn">${ui.ic('phone')}<span><b>Usage access is off on ${person.name}'s phone</b><span>Since ${ui.date(p.accessOff)}</span></span></div>` : ''}
        <div class="hero st-hero"><div class="st-top">${ui.av(person)}<div><div class="lbl">${person.name} · This week</div><div class="num">${up.hrs(total)}</div><div class="sub">${up.change(p.weeks[p.weeks.length - 1], p.lastMonth)}</div></div></div>
          ${up.bars(weeks, { fmt: up.hrs, label: `${person.name}'s weekly screen time` })}
          <div class="split"><span>Counted<br><b>${up.hrs(counted)}</b></span><span>School<br><b>${up.hrs(p.week.school || 0)}</b></span><span>Unsorted<br><b>${up.hrs(p.week.unsorted || 0)}</b></span></div></div>
        ${(() => {
          const tab = st.stTab || 'cats';
          const tabs = `<div class="tabs" role="tablist">${[['cats', 'By Category'], ['apps', 'Apps', p.apps.length]].map(([k, l, n]) => `<button class="tab tap" role="tab" data-chip="stTab" data-v="${k}" aria-selected="${k === tab}">${l}${n != null ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
          return tab === 'cats' ? `${tabs}
        <div class="card pad">${up.stack(p.week, s.counts)}
          ${cats.map(([k, l]) => {
            const over = !p.adult && k === 'games' && lim && p.week.games > lim.hours;
            return `<div class="cat">${ui.ic(up.CAT[k][0])}<span class="t"><b>${l}</b><span>${s.counts.includes(k) ? 'Counted' : k === 'unsorted' ? 'Not sorted yet' : 'Not counted'}</span></span>${over ? `<span class="tag warn">${ui.ic('flag')}Over ${lim.hours} hrs</span>` : ''}<span class="amt">${up.hrs(p.week[k])}</span></div>`;
          }).join('')}</div>` : `${tabs}
        <div class="rows">${p.apps.map((a, i) => ui.row({ icon: up.CAT[a[1]][0], title: ui.esc(a[0]), sub: s.cats.find((x) => x[0] === a[1])[1], amt: up.hrs(a[2]), act: pv.adult ? `app-${i}` : '' })).join('')}</div>`;
        })()}`;
    },
    bind(m, c) {
      const pv = CC.viewPhone(c.data, c.v.viewer.id);
      const who = pv.screenIds.includes(c.st.who) ? c.st.who : pv.screenIds.includes(c.arg) ? c.arg : pv.screenIds[0];
      m.querySelectorAll('[data-act^="app-"]').forEach((b) => b.addEventListener('click', () => openApp(c, who, c.data.screen.people[who].apps[+b.dataset.act.slice(4)])));
      document.getElementById('counts')?.addEventListener('click', () => countsSheet(c));
    },
  };
})();
