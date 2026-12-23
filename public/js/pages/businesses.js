// Businesses (adults), from a tile on Money: the list, one's details, and the form that adds and changes one, which
// also opens from a charge or an Eating Out night with no business (decisions 191-193). What it looks like is
// js/shared/views-businesses.js; the rules, js/core/businesses.js and js/core/keep.js.
// Plan: docs/plan/13-businesses-and-locations.md
import { drawn, keepButtons, said } from './keep.js';
import { run } from './settings.js';

const { ui, views: V } = globalThis.CC;
const B = V.businesses;
const cat = (app) => (id) => app.cats.find((c) => c.id === id)?.name;

export const businesses = {
  tab: 'money',
  back: 'money',
  title: 'Businesses',
  right: ({ adult }) => (adult ? B.right : '<span></span>'),
  render: ({ app, st, adult }) => (adult ? B.screen(B.sorted(app.biz), cat(app), st) : ui.empty('lock', 'Adults only')),
  bind(m, { app, st, adult }) {
    if (!adult) return;
    B.bind(m, B.sorted(app.biz), cat(app), st, (id) => { const b = app.biz.find((x) => x.id === id); app.sheet(ui.esc(b.name), B.detail(b, cat(app)), null, () => businessForm(app, b)); });
    app.root.querySelector('#addBiz').onclick = () => businessForm(app);
  },
};

// b: the one being changed. from: what a new one starts with, and charge: true when it's from a charge, which may
// belong to a business already on the list
export function businessForm(app, b, from = {}) {
  app.sheet(b ? `Edit ${ui.esc(b.name)}` : 'Add Business', `${B.fields({ b: b ?? from, cats: app.cats.map((c) => [c.id, c.name]), existing: from.charge && app.biz })}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${b ? 'Save' : `${ui.ic('plus')}Add Business`}</button>`, (body) => {
    const err = body.querySelector('[data-err]');
    B.bindFields(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, same, value } = B.read(body, app.biz, b);
      if (error) { err.textContent = error; return; }
      const at = same ?? b, undo = at ? await app.businesses.change(at.id, value) : await app.businesses.add(value);
      app.closeSheet(); await drawn(app); said(app, at ? 'Saved' : 'Business added', undo);
    });
    if (b) keepButtons(app, body, { kind: 'business', id: b.id, name: b.name });
  });
}
// From a charge: its wording, and its category when it has a clear one
export const fromCharge = (t) => ({ charge: true, category: t.cat === 'Other' ? undefined : t.category, ...globalThis.CC.charges.suggest(t.line) });
