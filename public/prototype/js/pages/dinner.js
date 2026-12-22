/* Dinner Planner: this week's dinners with food photos, cook and helpers; kids set dinners on open
   nights and change the ones they set; a warning when a meal breaks one of the family's food rules; the meals list with
   tags and who likes it. Plan: docs/plan/04-family.md ("Dinner planner") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const meal = (c, id) => CC.find(c.data, 'meal', id); // a past dinner still names an archived meal
  const tagsOf = (m) => m.tags || [];
  const broken = (c, m) => c.data.foodRules.filter((r) => tagsOf(m).includes(r.tag));

  function night(c, f, d) {
    const dd = new Date(d.date + 'T12:00');
    const m = d.meal && meal(c, d.meal);
    const lines = [];
    if (m && d.cook.length) lines.push(`Cook: ${d.cook.length === 2 && d.cook.every((id) => !f.person(id).adult) ? 'Kids' : fam.names(f, d.cook)}`);
    if (d.helpers.length) lines.push(`Helpers: ${fam.names(f, d.helpers)}`);
    const tags = [];
    if (m) broken(c, m).forEach((r) => tags.push(`<span class="tag warn">${ui.ic('flag')}${ui.esc(r.text)}</span>`));
    return `<div class="dn${d.date === c.data.today ? ' today' : ''}">
      <button class="dn-main tap" type="button" data-night="${d.date}">
        <span class="dd"><b>${DOW[dd.getDay()]}</b><span>${ui.date(d.date)}</span></span>
        ${m ? fam.photo(m.photo) : `<span class="food none">${ui.ic('plus')}</span>`}
        <span class="dm"><b>${m ? ui.esc(m.name) : 'Open'}</b>${m && m.sub ? `<span>${ui.esc(m.sub)}</span>` : ''}${lines.map((l) => `<span>${l}</span>`).join('')}${tags.length ? `<span class="tags">${tags.join('')}</span>` : ''}</span>
      </button></div>`;
  }

  function nightSheet(c, f, d) {
    const m = d.meal && meal(c, d.meal);
    const can = f.canSetNight(d);
    const people = c.data.people;
    const pick = (key, ids) => `<div class="pick">${people.map((p) => `<button class="pk tap" type="button" data-${key}="${p.id}" aria-pressed="${ids.includes(p.id)}">${ui.av(p, 'sm')}${p.name}</button>`).join('')}</div>`;
    const head = m ? `<div class="dn-hero">${fam.photo(m.photo, 'xl')}<b>${ui.esc(m.name)}</b>${m.sub ? `<span class="muted">${ui.esc(m.sub)}</span>` : ''}<span class="tags">${tagsOf(m).map((t) => `<span class="tag">${ui.esc(t)}</span>`).join('')}</span></div>
      ${likes(c, f, m)}` : '';
    const set = can
      ? `<div class="field"><span>Cook</span>${pick('cook', d.cook)}</div><div class="field"><span>Helpers</span>${pick('help', d.helpers)}</div>
         <button class="btn s w tap" type="button" data-change>${m ? 'Change Meal' : 'Pick a Meal'}</button>
         ${m ? '<button class="btn s w tap" type="button" data-clear>Clear Night</button>' : ''}`
      : '';
    return `${head}${set}`;
  }

  // The people in use who like a meal
  const likers = (c, m) => (m.likes || []).filter((id) => c.data.people.some((p) => p.id === id));
  const likes = (c, f, m) => `<div class="card pad likes"><span>Who likes it</span>${likers(c, m).length ? fam.avs(f, likers(c, m), 6) : '<span class="muted">None</span>'}</div>`;

  function openMeal(c, f, m) {
    c.app.sheet(ui.esc(m.name), `<div class="dn-hero">${fam.photo(m.photo, 'xl')}${m.sub ? `<span class="muted">${ui.esc(m.sub)}</span>` : ''}<span class="tags">${tagsOf(m).map((t) => `<span class="tag">${ui.esc(t)}</span>`).join('')}</span></div>${likes(c, f, m)}`, null,
      f.canChangePlan(m) ? () => mealForm(c, f, m) : null);
  }

  // Adding a meal, or changing m. A kid removes theirs only when no coming night they can't change uses it.
  function mealForm(c, f, m) {
    const F = CC.form, item = m && { kind: 'meal', rec: m };
    const stay = m && !c.v.adult && CC.records.uses(c.data, item).active.some((r) => !f.canSetNight(r.by.rec));
    c.app.sheet(m ? `Edit ${ui.esc(m.name)}` : 'Add Meal', `${F.text('mlName', 'Name', m?.name, 'type="text"')}
      ${F.text('mlTags', 'Tags', m && tagsOf(m).join(', '), 'type="text"')}
      ${F.who('mlLikes', 'Who likes it', c.data.people, m?.likes || [])}
      ${F.area('mlNotes', 'Notes', m?.sub)}
      ${F.save(item, c, '', stay)}`, (body) => {
      F.bindWho(body, 'mlLikes');
      if (!m) body.querySelector('#mlName').focus();
      F.bindSave(body, c, item, (val) => {
        const n = { name: val('mlName'), tags: val('mlTags').split(',').map((t) => t.trim()).filter(Boolean), likes: F.chosen(body, 'mlLikes'), sub: val('mlNotes') || undefined };
        if (!n.name) return 'Name is required';
        if (m) F.change(c, m, n); else F.add(c, c.data.meals, { id: 'm' + Date.now(), photo: null, addedBy: c.v.viewer.id, ...n }, 'Meal added');
      });
    });
  }

  function mealPicker(c, f) {
    return `<div class="rows">${c.data.meals.map((m) => `<button class="row tap" type="button" data-meal="${m.id}">${fam.photo(m.photo, 'sm')}<span class="t"><b>${ui.esc(m.name)}</b><span>${ui.esc(tagsOf(m).join(' · '))}</span></span>${fam.avs(f, likers(c, m), 3)}</button>`).join('')}</div>`;
  }

  function openNight(c, f, date) {
    const d = c.data.dinners.find((x) => x.date === date);
    const dd = new Date(date + 'T12:00');
    c.app.sheet(`${DOW[dd.getDay()]}, ${ui.date(date)}`, nightSheet(c, f, d), (body, close) => {
      body.querySelectorAll('[data-cook],[data-help]').forEach((b) => b.addEventListener('click', () => {
        const key = b.dataset.cook ? 'cook' : 'helpers', id = b.dataset.cook || b.dataset.help;
        const on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on);
        d[key] = on ? [...d[key], id] : d[key].filter((x) => x !== id);
        c.app.refresh();
      }));
      body.querySelector('[data-clear]')?.addEventListener('click', () => {
        const before = { ...d };
        Object.assign(d, { meal: undefined, cook: [], helpers: [], addedBy: undefined });
        close(); c.app.refresh(); c.app.toast('Night cleared', () => Object.assign(d, before));
      });
      body.querySelector('[data-change]')?.addEventListener('click', () => {
        close();
        setTimeout(() => c.app.sheet('Pick a Meal', mealPicker(c, f), (b2, close2) => {
          b2.querySelectorAll('[data-meal]').forEach((x) => x.addEventListener('click', () => {
            const before = { ...d };
            d.meal = x.dataset.meal;
            d.addedBy ||= c.v.viewer.id;
            close2(); c.app.refresh();
            c.app.toast('Dinner set', () => Object.assign(d, before));
          }));
        }), 230);
      });
    });
  }

  CC.pages.dinner = {
    tab: 'family',
    title: 'Dinner Planner',
    back: 'family',
    right: () => `<button class="ib tap" type="button" id="dnMeals" aria-label="Meals list">${ui.ic('cal')}</button>`,
    render(c) {
      const f = fam.fv(c);
      const days = c.data.dinners;
      return `<section class="hero dn-plan">${ui.ic('chef', 'hat')}<div><div class="ttl" style="text-align:left">This Week's Plan</div><div class="sub">${ui.date(days[0].date)} – ${new Date(days[days.length - 1].date + 'T12:00').getDate()}</div>
          <div class="btns"><button class="btn p sm tap" type="button" id="dnPlan">Plan This Week</button><button class="btn s sm tap" type="button" id="dnList">Meals List</button></div></div></section>
        <section class="card dn-week">${days.map((d) => night(c, f, d)).join('')}</section>
        <button class="btn p w tap" type="button" id="dnAdd">${ui.ic('plus')}Add Meal</button>`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      main.querySelectorAll('[data-night]').forEach((b) => b.addEventListener('click', () => openNight(c, f, b.dataset.night)));
      main.querySelector('#dnPlan').addEventListener('click', () => {
        const open = c.data.dinners.find((d) => d.date >= c.data.today && !d.meal) || c.data.dinners.find((d) => d.date >= c.data.today);
        openNight(c, f, open.date);
      });
      const list = () => c.app.sheet('Meals List', mealPicker(c, f), (body) => body.querySelectorAll('[data-meal]').forEach((x) => x.addEventListener('click', () => openMeal(c, f, c.data.meals.find((m) => m.id === x.dataset.meal)))));
      main.querySelector('#dnList').addEventListener('click', list);
      document.getElementById('dnMeals')?.addEventListener('click', list);
      main.querySelector('#dnAdd').addEventListener('click', () => mealForm(c, f));
    },
  };
})();
