// Dinner Planner: a week of nights with arrows to other weeks, setting a night, and the meals list. What it looks
// like is js/shared/views-dinner.js; the rules, js/core/dinner.js. Plan: docs/plan/04-family.md (Dinner planner)
import { members, person } from './accounts.js';
import { drawn, keepButtons, said } from './keep.js';
import { run } from './settings.js';
import { businessForm } from './businesses.js';

const { ui, views: V } = globalThis.CC;
const D = V.dinner;

export const nightOn = (app, date) => app.nights[date] ?? { date, m: null, out: false, place: '', cook: [], helpers: [] };
export const about = (app) => ({ people: members(app), person: person(app, true), all: (ids) => app.list.length > 0 && app.list.every((p) => ids.includes(p.member)) });
const nights = (app, st) => ui.week(st.week || app.today()).map((date) => nightOn(app, date));

export const dinner = {
  tab: 'family',
  back: 'family',
  title: 'Dinner Planner',
  right: D.right,
  enter: ({ st }) => { st.week = null; }, // opens on this week
  render: ({ app, st }) => D.screen({ nights: nights(app, st), today: app.today(), ...about(app) }),
  bind: (m, { app, st }) => D.bind(m, app.root, {
    week: (n) => { const w = ui.addDays(ui.weekStart(st.week || app.today()), n); st.week = w === ui.weekStart(app.today()) ? null : w; app.refresh(); },
    night: (date) => openNight(app, date),
    plan: () => openNight(app, D.toPlan(nights(app, st), app.today()).date),
    list: () => app.sheet('Meals List', D.meals({ meals: app.meals, ...about(app) }), (body) => D.bindMeals(body, (id) => openMeal(app, app.meals.find((m) => m.id === id)))),
    add: () => mealForm(app),
  }),
};

const dining = (app) => app.cats.find((c) => c.name === 'Dining')?.id;
const failed = (app) => (e) => { console.error(e); app.toast(app.says(e)); };
function openNight(app, date) {
  const d = nightOn(app, date);
  // Someone else may have set it since this pop-up opened: then it shows what they set
  const taken = async () => { await drawn(app); app.closeSheet(); };
  const save = (n, close) => app.dinner.set(date, n).then(async (undo) => {
    if (!undo) return taken();
    close(); await drawn(app); said(app, 'Dinner set', undo);
  });
  app.sheet(D.title(date), D.night({ d, can: app.dinner.canSet(d), add: app.phone.me.role === 'adult', ...about(app) }), (body, close) => D.bindNight(body, {
    who: (key, id, on) => app.dinner.set(date, { [key]: (ids) => (on ? [...ids.filter((x) => x !== id), id] : ids.filter((x) => x !== id)) }).then((undo) => (undo ? drawn(app) : taken())).catch(failed(app)),
    clear: () => app.dinner.clear(date).then(async (undo) => { close(); await drawn(app); said(app, 'Night cleared', undo); }).catch(failed(app)),
    change: () => {
      close();
      setTimeout(() => app.sheet('Pick a Meal', D.meals({ meals: app.meals, ...about(app) }), (b2, close2) => D.bindMeals(b2, (id) => save({ meal: id }, close2).catch(failed(app)))), 230);
    },
    out: () => app.sheet('Eating Out', D.out(d, app.biz, app.biz.filter((b) => b.category === dining(app)).map((b) => b.id)), (b2, close2) => { D.bindOut(b2); run(app, b2.querySelector('[data-save]'), b2.querySelector('[data-err]'), () => { const { business, place } = D.readOut(b2, app.biz); return save({ out: place, business }, close2); }); }),
    business: () => businessForm(app, null, { name: d.place, category: dining(app) }),
  }));
}

const openMeal = (app, m) => app.sheet(ui.esc(m.name), D.meal({ m, ...about(app) }), null, app.dinner.canChange(m) ? () => mealForm(app, m) : null);

// Adding a meal, or changing m. A kid removes theirs only when no coming night they can't change has it.
function mealForm(app, m) {
  const stay = m && Object.values(app.nights).some((d) => d.date >= app.today() && d.m?.id === m.id && !app.dinner.canSet(d));
  app.sheet(m ? `Edit ${ui.esc(m.name)}` : 'Add Meal', `${D.fields(m, members(app))}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>Save</button>`, (body) => {
    const err = body.querySelector('[data-err]');
    D.bindFields(body, m, (name) => globalThis.CC.profile.favorites(app.answers, members(app), name));
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = D.read(body, m);
      if (error) { err.textContent = error; return; }
      let undo;
      if (m) undo = await app.dinner.change(m.id, value);
      else {
        const id = await app.dinner.add(value);
        // The server takes a delete only from an adult's phone, so a kid's undo puts it in Recently Deleted
        undo = () => (app.phone.me.role === 'adult' ? app.store.remove(id) : app.keep.remove({ kind: 'meal', id }, 'deleted'));
      }
      app.closeSheet(); await drawn(app); said(app, m ? 'Saved' : 'Meal added', undo);
    });
    if (m && !stay) keepButtons(app, body, { kind: 'meal', id: m.id, name: m.name });
  });
}
