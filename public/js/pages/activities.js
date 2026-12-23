// Activity Log: each activity's month or year, its pop-up, logging and changing entries; and Activities (adults), the
// list they're kept in with Schoolwork's subjects. What they look like is js/shared/views-activities.js; the records,
// js/core/activities.js. Plan: docs/plan/04-family.md (Activity log)
import { about } from './dinner.js';
import { drawn, keepButtons, said } from './keep.js';
import { run } from './settings.js';

const { ui, views: V } = globalThis.CC;
const A = V.activities;
const ctx = (app) => ({ today: app.today(), ...about(app) });
const find = (app, id) => app.acts.find((a) => a.id === id);

export const activities = {
  tab: 'family',
  back: 'family',
  title: 'Activity Log',
  right: ({ app, adult }) => A.right(adult, app.acts.length > 0),
  render: ({ app, st }) => A.screen({ list: app.acts, reading: find(app, app.reading), per: st.per, ...ctx(app) }),
  bind(m, { app, st }) {
    m.querySelectorAll('[data-chip=per]').forEach((b) => b.addEventListener('click', () => { st.per = b.dataset.v; app.refresh(); }));
    A.bind(m, app.root, {
      open: (id) => openActivity(app, find(app, id), st.per),
      add: () => app.sheet('Log Activity', A.pick(app.acts), (body, close) => A.bindPick(body, (id) => { close(); setTimeout(() => entryForm(app, find(app, id)), 230); })),
    });
  },
};

const openActivity = (app, a, per) => app.sheet(ui.esc(globalThis.CC.activity.title(a)), A.detail(ctx(app), a, per), (body, close) => A.bindDetail(body, ctx(app), a, {
  entry: (id) => { const l = a.entries.find((x) => x.id === id); app.sheet(ui.esc(a.name), A.entry(ctx(app), a, l), null, app.activities.canChange(l) ? () => entryForm(app, a, l) : null); },
  log: () => { close(); setTimeout(() => entryForm(app, a), 230); },
}));

// Logging, or changing entry l
function entryForm(app, a, l) {
  app.sheet(l ? `Edit ${ui.esc(a.name)}` : 'Log Activity', A.fields(ctx(app), a, l, app.phone.me.member), (body) => {
    const err = body.querySelector('[data-err]');
    A.bindFields(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = A.read(body, ctx(app), a, l);
      if (error) { err.textContent = error; return; }
      let undo;
      if (l) undo = await app.activities.change(l.id, value);
      else {
        const id = await app.activities.log(a, value);
        // The server takes a delete only from an adult's phone, so a kid's undo puts it in Recently Deleted
        undo = () => (app.phone.me.role === 'adult' ? app.store.remove(id) : app.keep.remove({ kind: 'log', id }, 'deleted'));
      }
      app.closeSheet(); await drawn(app); said(app, l ? 'Saved' : `Logged: ${a.name}`, undo);
    });
    if (l) keepButtons(app, body, { kind: 'log', id: l.id, name: `${a.name}, ${ui.date(l.date)}` });
  });
}

export const activitylist = {
  tab: 'family',
  back: 'activities',
  title: 'Activities',
  right: ({ adult }) => (adult ? A.listRight : '<span></span>'),
  render: ({ app, adult }) => (adult ? A.listScreen(app.acts) : ui.empty('lock', 'Adults only')),
  bind(m, { app, adult }) {
    if (adult) A.bindList(m, app.root, { open: (id) => typeForm(app, find(app, id)), add: () => typeForm(app) });
  },
};

function typeForm(app, a) {
  app.sheet(a ? `Edit ${ui.esc(a.name)}` : 'Add Activity', A.typeFields(a, a?.entries.length > 0), (body) => {
    const err = body.querySelector('[data-err]');
    A.bindType(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = A.readType(body, app.acts, a);
      if (error) { err.textContent = error; return; }
      const { undo } = await app.activities.save(value, a?.id);
      app.closeSheet(); await drawn(app); said(app, a ? 'Saved' : 'Activity added', undo);
    });
    if (a) keepButtons(app, body, { kind: 'logType', id: a.id, name: a.name });
  });
}
