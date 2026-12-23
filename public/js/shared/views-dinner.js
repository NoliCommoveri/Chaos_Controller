/* What the dinner planner looks like: a week of nights, a night's pop-up, the meals list and its form, and tonight's
   dinner on the Family tab. Also avatar stacks, people's names and food photos, which the other family screens use.
   Shared by the app and the prototype; each side finds the records and changes them.
   A night: { date, m (its meal or null), out (eating out) and its place, as it's shown, with business (its id) when that's on the list, cook: [ids], helpers: [ids] }. person(id) gives { id, name, color, adult };
   all(ids) says whether that's the whole family. Plan: docs/plan/04-family.md ("Dinner planner") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, V = (CC.views ||= {});
  const D = (V.dinner = {});
  const known = (person, ids) => ids.map(person).filter(Boolean);

  // Overlapping avatars for the people taking part
  D.avs = (person, ids, max = 4) => {
    const ps = known(person, ids);
    return `<span class="avs" aria-label="${ui.esc(ps.map((p) => p.name).join(', '))}">${ps.slice(0, max).map((p) => ui.av(p, 'sm')).join('')}${ps.length > max ? `<span class="more">+${ps.length - max}</span>` : ''}</span>`;
  };
  D.names = (person, all, ids) => (all(ids) ? 'Everyone' : known(person, ids).map((p) => p.name).join(', '));
  D.photo = (id, cls = '') => (id ? `<img class="food ${cls}" src="img/food/${id}.jpg" alt="" loading="lazy">` : `<span class="food none ${cls}">${ui.ic('chef')}</span>`);
  D.sorted = (meals) => [...meals].sort((a, b) => a.name.localeCompare(b.name));
  D.title = (date) => `${ui.dow(date)}, ${ui.date(date)}`;

  D.isSet = (d) => !!(d.m || d.out);
  // What a night is called, the line under it and its picture, whether cooked or eaten out (decision 170)
  const face = (d) => (d.out ? { name: 'Eating Out', sub: d.place, pic: (cls = '') => `<span class="food none ${cls}">${ui.ic('fork')}</span>` } : { name: d.m.name, sub: d.m.sub, pic: (cls) => D.photo(d.m.photo, cls) });

  const tags = (m) => (m.tags || []).map((t) => `<span class="tag">${ui.esc(t)}</span>`).join('');
  const pick = (key, people, ids) => `<div class="pick">${people.map((p) => `<button class="pk tap" type="button" data-${key}="${ui.esc(p.id)}" aria-pressed="${ids.includes(p.id)}">${ui.av(p, 'sm')}${ui.esc(p.name)}</button>`).join('')}</div>`;
  const likers = (people, m) => (m.likes || []).filter((id) => people.some((p) => p.id === id));
  const likes = (people, person, m) => `<div class="card pad likes"><span>Who likes it</span>${likers(people, m).length ? D.avs(person, likers(people, m), 6) : '<span class="muted">None</span>'}</div>`;

  function night({ person, all, warn = () => [], today }, d) {
    const { m } = d, x = D.isSet(d) && face(d), dow = ui.dow(d.date), lines = [];
    if (m && d.cook.length) lines.push(`Cook: ${d.cook.length === 2 && known(person, d.cook).every((p) => !p.adult) ? 'Kids' : ui.esc(D.names(person, all, d.cook))}`);
    if (d.helpers.length) lines.push(`Helpers: ${ui.esc(D.names(person, all, d.helpers))}`);
    const flags = m ? warn(m) : [];
    return `<div class="dn${d.date === today ? ' today' : ''}">
      <button class="dn-main tap" type="button" data-night="${d.date}">
        <span class="dd"><b${dow.length > 3 ? ' class="long"' : ''}>${dow}</b><span>${ui.date(d.date)}</span></span>
        ${x ? x.pic() : `<span class="food none">${ui.ic('plus')}</span>`}
        <span class="dm"><b>${x ? ui.esc(x.name) : 'Open'}</b>${x && x.sub ? `<span>${ui.esc(x.sub)}</span>` : ''}${lines.map((l) => `<span>${l}</span>`).join('')}${flags.length ? `<span class="tags">${flags.map((t) => `<span class="tag warn">${ui.ic('flag')}${ui.esc(t)}</span>`).join('')}</span>` : ''}</span>
      </button></div>`;
  }

  // The night Plan opens: the first open one still to come, or the first one still to come
  D.toPlan = (nights, today) => { const next = nights.filter((d) => d.date >= today); return next.find((d) => !D.isSet(d)) || next[0]; };
  D.right = () => `<button class="ib tap" type="button" id="dnMeals" aria-label="Meals list">${ui.ic('cal')}</button>`;
  // nights: the seven of the week shown
  D.screen = (c) => {
    const { nights, today } = c, now = nights.some((d) => d.date === today);
    return `<section class="hero dn-plan">${ui.ic('chef', 'hat')}<div><div class="ttl" style="text-align:left">${now ? "This Week's Plan" : 'Dinner Plan'}</div>
        <div class="wk"><button class="ib tap" type="button" id="wkPrev" data-week="-7" aria-label="Previous week">${ui.ic('prev')}</button><span class="sub">${ui.span(nights[0].date, nights[6].date)}</span><button class="ib tap" type="button" id="wkNext" data-week="7" aria-label="Next week">${ui.ic('next')}</button></div>
        <div class="btns">${D.toPlan(nights, today) ? `<button class="btn p sm tap" type="button" id="dnPlan">${now ? 'Plan This Week' : 'Plan Week'}</button>` : ''}<button class="btn s sm tap" type="button" id="dnList">Meals List</button></div></div></section>
      <section class="card dn-week">${nights.map((d) => night(c, d)).join('')}</section>
      <button class="btn p w tap" type="button" id="dnAdd">${ui.ic('plus')}Add Meal</button>`;
  };
  // on: { week(days), night(date), plan(), list(), add() }
  D.bind = (m, root, on) => {
    m.querySelectorAll('[data-week]').forEach((b) => b.addEventListener('click', () => on.week(+b.dataset.week)));
    m.querySelectorAll('[data-night]').forEach((b) => b.addEventListener('click', () => on.night(b.dataset.night)));
    m.querySelector('#dnPlan')?.addEventListener('click', on.plan);
    m.querySelector('#dnList').addEventListener('click', on.list);
    m.querySelector('#dnAdd').addEventListener('click', on.add);
    root.querySelector('#dnMeals').onclick = on.list; // in the bar, which isn't drawn again with the screen
  };

  // A night's pop-up. can: whether this person may set it
  // add: whether it offers to put a typed place on the list (decision 193)
  D.night = ({ d, can, people, person, add }) => {
    const x = D.isSet(d) && face(d);
    return `${x ? `<div class="dn-hero">${x.pic('xl')}<b>${ui.esc(x.name)}</b>${x.sub ? `<span class="muted">${ui.esc(x.sub)}</span>` : ''}${d.m ? `<span class="tags">${tags(d.m)}</span>` : ''}</div>${d.m ? likes(people, person, d.m) : ''}` : ''}
    ${can ? `${d.out ? '' : `<div class="field"><span>Cook</span>${pick('cook', people, d.cook)}</div><div class="field"><span>Helpers</span>${pick('help', people, d.helpers)}</div>`}
      <button class="btn s w tap" type="button" data-change>${d.m ? 'Change Meal' : 'Pick a Meal'}</button><button class="btn s w tap" type="button" data-out>${d.out ? 'Change Place' : 'Eating Out'}</button>${add && d.out && d.place && !d.business ? V.businesses.addButton : ''}${x ? '<button class="btn s w tap" type="button" data-clear>Clear Night</button>' : ''}` : ''}`;
  };
  // Where they're eating: one on the list, dining ones first, or typed; it may be left blank. dining: their ids
  D.out = (d, businesses, dining) => `${V.businesses.pick({ id: 'dnBiz', label: 'Business', list: businesses, cur: d.business, typed: d.business ? '' : d.place, none: 'None', other: 'Not Listed', typedLabel: 'Place', first: dining, heading: 'Dining' })}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>Save</button>`;
  D.bindOut = (body) => V.businesses.bindPick(body, 'dnBiz');
  // { business } or { place }
  D.readOut = (body, businesses) => { const { business, typed } = V.businesses.readPick(body, 'dnBiz', businesses); return { business, place: typed || '' }; };
  // on: { who(key, id, pressed), change(), out(), clear(), business() }
  D.bindNight = (body, on) => {
    body.querySelectorAll('[data-cook],[data-help]').forEach((b) => b.addEventListener('click', () => {
      const now = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', String(now));
      on.who(b.dataset.cook ? 'cook' : 'helpers', b.dataset.cook || b.dataset.help, now);
    }));
    body.querySelector('[data-change]')?.addEventListener('click', on.change);
    body.querySelector('[data-out]')?.addEventListener('click', on.out);
    body.querySelector('[data-clear]')?.addEventListener('click', on.clear);
    body.querySelector('[data-addbiz]')?.addEventListener('click', on.business);
  };

  D.meals = ({ meals, people, person }) => (meals.length ? `<div class="rows">${D.sorted(meals).map((m) => `<button class="row tap" type="button" data-meal="${ui.esc(m.id)}">${D.photo(m.photo, 'sm')}<span class="t"><b>${ui.esc(m.name)}</b><span>${ui.esc((m.tags || []).join(' · '))}</span></span>${D.avs(person, likers(people, m), 3)}</button>`).join('')}</div>` : ui.empty('chef', 'No meals'));
  D.bindMeals = (body, fn) => body.querySelectorAll('[data-meal]').forEach((b) => b.addEventListener('click', () => fn(b.dataset.meal)));
  D.meal = ({ m, people, person }) => `<div class="dn-hero">${D.photo(m.photo, 'xl')}${m.sub ? `<span class="muted">${ui.esc(m.sub)}</span>` : ''}<span class="tags">${tags(m)}</span></div>${likes(people, person, m)}`;

  // The meal form's fields; each side adds its own Save under them
  D.fields = (m, people) => {
    const text = (id, label, val) => `<label class="field"><span>${label}</span><input id="${id}" type="text" value="${ui.esc(val ?? '')}"></label>`;
    return `${text('mlName', 'Name', m?.name)}
      ${text('mlTags', 'Tags', (m?.tags || []).join(', '))}
      <div class="field" id="mlLikes"><span>Who likes it</span>${pick('pk', people, m?.likes || [])}</div>
      <label class="field"><span>Notes</span><textarea id="mlNotes">${ui.esc(m?.sub ?? '')}</textarea></label>`;
  };
  // favorites(name): whose favorite dinner it is; they start out picked, and saving keeps them (decision 176)
  D.bindFields = (body, m, favorites = () => []) => {
    const pickThem = () => { for (const id of favorites(body.querySelector('#mlName').value)) body.querySelector(`#mlLikes [data-pk="${CSS.escape(id)}"]`)?.setAttribute('aria-pressed', 'true'); };
    pickThem();
    body.querySelector('#mlName').addEventListener('change', pickThem);
    body.querySelectorAll('#mlLikes [data-pk]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
    if (!m) body.querySelector('#mlName').focus();
  };
  // m: the meal being changed. Someone archived who likes it stays on it.
  D.read = (body, m) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), all = [...body.querySelectorAll('#mlLikes [data-pk]')], shown = all.map((b) => b.dataset.pk);
    if (!val('mlName')) return { error: 'Name is required' };
    return { value: { name: val('mlName'), tags: [...new Set(val('mlTags').split(',').map((t) => t.trim()).filter(Boolean))], sub: val('mlNotes') || undefined,
      likes: [...(m?.likes || []).filter((id) => !shown.includes(id)), ...all.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.pk)] } };
  };

  // Tonight's dinner, on the Family tab; nothing when it isn't set
  D.tonight = ({ d, person, all }) => {
    if (!d || !D.isSet(d)) return '';
    const x = face(d), sub = d.out ? d.place : d.cook.length ? `Cook: ${D.names(person, all, d.cook)}` : '';
    return `<a class="hero tonight tap" href="#dinner">${x.pic('big')}<span><span class="lbl">Tonight</span><b>${ui.esc(x.name)}</b>${sub ? `<span class="sub">${ui.esc(sub)}</span>` : ''}</span></a>`;
  };
})();
