/* Dinner Planner: a week of dinners, Sunday to Sabbath, with arrows to other weeks (decisions 167-169), food photos,
   cook and helpers; eating out with its business, or its place as typed (decisions 170, 193); kids set dinners on open nights and change the ones they set; a warning when a meal breaks one of
   the family's food rules; the meals list with tags and who likes it. What it looks like is
   public/js/shared/views-dinner.js. Plan: docs/plan/04-family.md ("Dinner planner") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const D = CC.views.dinner;
  const meal = (c, id) => CC.find(c.data, 'meal', id); // a past dinner still names an archived meal
  const saved = (c, date) => c.data.dinners.find((x) => x.date === date);
  // A night as it's drawn, whether or not anything is saved for it
  const nightOn = (c, date) => { const d = saved(c, date) || { date, cook: [], helpers: [] }; const b = c.v.business(d); return { ...d, business: b?.id, place: b?.name || d.place, m: d.meal ? meal(c, d.meal) : null }; };
  const nights = (c) => ui.week(c.st.week || c.data.today).map((date) => nightOn(c, date));
  const about = (c) => ({ people: c.data.people, person: c.v.person, all: CC.everyone });
  // Changes a night, starting one if there's none; returns the undo
  function set(c, date, n) {
    let d = saved(c, date);
    if (!d) c.data.dinners.push(d = { date, cook: [], helpers: [] });
    const before = { ...d };
    Object.assign(d, n);
    return () => { for (const k of Object.keys(d)) delete d[k]; Object.assign(d, before); };
  }

  function openMeal(c, f, m) {
    c.app.sheet(ui.esc(m.name), D.meal({ m, ...about(c) }), null, f.canChangePlan(m) ? () => mealForm(c, f, m) : null);
  }

  // Adding a meal, or changing m. A kid removes theirs only when no coming night they can't change uses it.
  function mealForm(c, f, m) {
    const F = CC.form, item = m && { kind: 'meal', rec: m };
    const stay = m && !c.v.adult && CC.records.uses(c.data, item).active.some((r) => !f.canSetNight(r.by.rec));
    c.app.sheet(m ? `Edit ${ui.esc(m.name)}` : 'Add Meal', `${D.fields(m, c.data.people)}${F.save(item, c, '', stay)}`, (body) => {
      D.bindFields(body, m, (name) => CC.profile.favorites(c.data.answers, c.data.people, name));
      F.bindSave(body, c, item, () => {
        const { error, value } = D.read(body, m);
        if (error) return error;
        if (m) F.change(c, m, value); else F.add(c, c.data.meals, { id: 'm' + Date.now(), photo: null, addedBy: c.v.viewer.id, ...value }, 'Meal added');
      });
    });
  }

  const picker = (c) => D.meals({ meals: c.data.meals, ...about(c) });

  function openNight(c, f, date) {
    c.app.sheet(D.title(date), D.night({ d: nightOn(c, date), can: f.canSetNight(nightOn(c, date)), add: c.v.adult, ...about(c) }), (body, close) => D.bindNight(body, {
      who: (key, id, on) => { const ids = nightOn(c, date)[key]; set(c, date, { [key]: on ? [...ids, id] : ids.filter((x) => x !== id) }); c.app.refresh(); },
      clear: () => { const undo = set(c, date, { meal: undefined, out: undefined, place: undefined, business: undefined, cook: [], helpers: [], addedBy: undefined }); close(); c.app.refresh(); c.app.toast('Night cleared', undo); },
      business: () => CC.businessForm(c, null, { name: nightOn(c, date).place, category: 'Dining' }),
      out: () => c.app.sheet('Eating Out', D.out(nightOn(c, date), CC.visibleBusinesses(c), CC.diningIds(c)), (b2, close2) => { D.bindOut(b2); b2.querySelector('[data-save]').addEventListener('click', () => {
        const undo = set(c, date, { meal: undefined, out: true, ...D.readOut(b2, CC.visibleBusinesses(c)), cook: [], helpers: [], addedBy: saved(c, date)?.addedBy || c.v.viewer.id });
        close2(); c.app.refresh(); c.app.toast('Dinner set', undo);
      }); }),
      change: () => {
        close();
        setTimeout(() => c.app.sheet('Pick a Meal', picker(c), (b2, close2) => D.bindMeals(b2, (id) => {
          const undo = set(c, date, { meal: id, out: undefined, place: undefined, business: undefined, addedBy: saved(c, date)?.addedBy || c.v.viewer.id });
          close2(); c.app.refresh(); c.app.toast('Dinner set', undo);
        })), 230);
      },
    }));
  }

  CC.pages.dinner = {
    tab: 'family',
    title: 'Dinner Planner',
    back: 'family',
    right: D.right,
    enter: (c) => { c.st.week = null; }, // opens on this week
    render: (c) => D.screen({ nights: nights(c), today: c.data.today, ...about(c), warn: (m) => c.data.foodRules.filter((r) => (m.tags || []).includes(r.tag)).map((r) => r.text) }),
    bind(main, c) {
      const f = fam.fv(c);
      D.bind(main, c.app.root, {
        week: (n) => { const w = ui.addDays(ui.weekStart(c.st.week || c.data.today), n); c.st.week = w === ui.weekStart(c.data.today) ? null : w; c.app.refresh(); },
        night: (date) => openNight(c, f, date),
        plan: () => openNight(c, f, D.toPlan(nights(c), c.data.today).date),
        list: () => c.app.sheet('Meals List', picker(c), (body) => D.bindMeals(body, (id) => openMeal(c, f, c.data.meals.find((m) => m.id === id)))),
        add: () => mealForm(c, f),
      });
    },
  };
})();
