/* Dinner Planner: this week's dinners with food photos, cook and helpers; kids suggest a dinner for a night
   and an adult approves it; a warning when a meal breaks one of the family's food rules; the meals list with
   tags and who likes it. Plan: docs/plan/04-family.md ("Dinner planner") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const meal = (c, id) => c.data.meals.find((m) => m.id === id);
  const broken = (c, m) => c.data.foodRules.filter((r) => m.tags.includes(r.tag));

  function night(c, f, d) {
    const dd = new Date(d.date + 'T12:00');
    const m = d.meal && meal(c, d.meal);
    const lines = [];
    if (m && d.cook.length) lines.push(`Cook: ${d.cook.length === 2 && d.cook.every((id) => !f.person(id).adult) ? 'Kids' : fam.names(f, d.cook)}`);
    if (d.helpers.length) lines.push(`Helpers: ${fam.names(f, d.helpers)}`);
    const tags = [];
    if (d.suggestedBy) tags.push(`<span class="tag inf">Suggested by ${f.person(d.suggestedBy).name}</span>`);
    if (m) broken(c, m).forEach((r) => tags.push(`<span class="tag warn">${ui.ic('flag')}${ui.esc(r.text)}</span>`));
    const approve = d.suggestedBy && f.canSetDinner
      ? `<span class="btns dn-ok"><button class="btn p sm tap" type="button" data-ok="${d.date}">Approve</button><button class="btn s sm tap" type="button" data-no="${d.date}">Decline</button></span>` : '';
    return `<div class="dn${d.date === c.data.today ? ' today' : ''}${d.suggestedBy ? ' sug' : ''}">
      <button class="dn-main tap" type="button" data-night="${d.date}">
        <span class="dd"><b>${DOW[dd.getDay()]}</b><span>${ui.date(d.date)}</span></span>
        ${m ? fam.photo(m.photo) : `<span class="food none">${ui.ic('plus')}</span>`}
        <span class="dm"><b>${m ? ui.esc(m.name) : 'Open'}</b>${m && m.sub ? `<span>${ui.esc(m.sub)}</span>` : ''}${lines.map((l) => `<span>${l}</span>`).join('')}${tags.length ? `<span class="tags">${tags.join('')}</span>` : ''}</span>
      </button>${approve}</div>`;
  }

  function nightSheet(c, f, d) {
    const m = d.meal && meal(c, d.meal);
    const people = c.data.people;
    const pick = (key, ids) => `<div class="pick">${people.map((p) => `<button class="pk tap" type="button" data-${key}="${p.id}" aria-pressed="${ids.includes(p.id)}"${f.canSetDinner ? '' : ' disabled'}>${ui.av(p, 'sm')}${p.name}</button>`).join('')}</div>`;
    const head = m ? `<div class="dn-hero">${fam.photo(m.photo, 'xl')}<b>${ui.esc(m.name)}</b>${m.sub ? `<span class="muted">${ui.esc(m.sub)}</span>` : ''}<span class="tags">${m.tags.map((t) => `<span class="tag">${ui.esc(t)}</span>`).join('')}</span></div>
      <div class="card pad likes"><span>Who likes it</span>${fam.avs(f, m.likes, 6)}</div>` : '';
    const set = f.canSetDinner
      ? `<div class="field"><span>Cook</span>${pick('cook', d.cook)}</div><div class="field"><span>Helpers</span>${pick('help', d.helpers)}</div>
         <button class="btn s w tap" type="button" data-change>${m ? 'Change Meal' : 'Pick a Meal'}</button>`
      : `<button class="btn p w tap kidbig" type="button" data-change>Suggest a Dinner</button>`;
    return `${head}${set}`;
  }

  function mealPicker(c, f, onPick) {
    return `<div class="rows">${c.data.meals.map((m) => `<button class="row tap" type="button" data-meal="${m.id}">${fam.photo(m.photo, 'sm')}<span class="t"><b>${ui.esc(m.name)}</b><span>${m.tags.join(' · ')}</span></span>${fam.avs(f, m.likes, 3)}</button>`).join('')}</div>`;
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
      body.querySelector('[data-change]').addEventListener('click', () => {
        close();
        setTimeout(() => c.app.sheet(f.canSetDinner ? 'Pick a Meal' : 'Suggest a Dinner', mealPicker(c, f), (b2, close2) => {
          b2.querySelectorAll('[data-meal]').forEach((x) => x.addEventListener('click', () => {
            const before = { ...d };
            d.meal = x.dataset.meal;
            if (f.canSetDinner) d.suggestedBy = undefined; else d.suggestedBy = c.v.viewer.id;
            close2(); c.app.refresh();
            c.app.toast(f.canSetDinner ? 'Dinner set' : 'Suggestion sent', () => Object.assign(d, before));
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
          <div class="btns"><button class="btn p sm tap" type="button" id="dnPlan">${f.canSetDinner ? 'Plan This Week' : 'Suggest a Dinner'}</button><button class="btn s sm tap" type="button" id="dnList">Meals List</button></div></div></section>
        <section class="card dn-week">${days.map((d) => night(c, f, d)).join('')}</section>
        ${f.canSetDinner ? `<button class="btn p w tap" type="button" id="dnAdd">${ui.ic('plus')}Add Meal</button>` : ''}`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      main.querySelectorAll('[data-night]').forEach((b) => b.addEventListener('click', () => openNight(c, f, b.dataset.night)));
      main.querySelectorAll('[data-ok]').forEach((b) => b.addEventListener('click', () => {
        const d = c.data.dinners.find((x) => x.date === b.dataset.ok);
        const by = d.suggestedBy; d.suggestedBy = undefined; c.app.refresh();
        c.app.toast('Dinner approved', () => { d.suggestedBy = by; });
      }));
      main.querySelectorAll('[data-no]').forEach((b) => b.addEventListener('click', () => {
        const d = c.data.dinners.find((x) => x.date === b.dataset.no);
        const before = { ...d }; d.suggestedBy = undefined; d.meal = undefined; c.app.refresh();
        c.app.toast('Suggestion declined', () => Object.assign(d, before));
      }));
      main.querySelector('#dnPlan').addEventListener('click', () => {
        const open = c.data.dinners.find((d) => d.date >= c.data.today && (!d.meal || d.suggestedBy)) || c.data.dinners.find((d) => d.date >= c.data.today);
        openNight(c, f, open.date);
      });
      const list = () => c.app.sheet('Meals List', mealPicker(c, f));
      main.querySelector('#dnList').addEventListener('click', list);
      document.getElementById('dnMeals')?.addEventListener('click', list);
      main.querySelector('#dnAdd')?.addEventListener('click', () => {
        c.app.sheet('Add Meal', `<label class="field"><span>Name</span><input id="mlName" type="text"></label><label class="field"><span>Tags</span><input id="mlTags" type="text"></label><label class="field"><span>Notes</span><textarea id="mlNotes"></textarea></label><button class="btn p w tap" type="button" id="mlSave">Save</button>`, (body, close) => {
          body.querySelector('#mlName').focus();
          body.querySelector('#mlSave').addEventListener('click', () => {
            const name = body.querySelector('#mlName').value.trim();
            if (!name) return;
            const m = { id: 'm' + Date.now(), name, photo: null, tags: body.querySelector('#mlTags').value.split(',').map((t) => t.trim()).filter(Boolean), likes: [] };
            c.data.meals.push(m);
            close(); c.app.toast('Meal added', () => c.data.meals.splice(c.data.meals.indexOf(m), 1));
          });
        });
      });
    },
  };
})();
