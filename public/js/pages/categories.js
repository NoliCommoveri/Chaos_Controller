// Categories (adults), from Transactions: the list transactions are sorted into, added, changed, archived and deleted.
// What it looks like is js/shared/views-categories.js; the rules, js/core/transactions.js and js/core/keep.js.
// Plan: docs/plan/03-money.md (Transactions)
import { keepButtons, said } from './keep.js';
import { run } from './settings.js';

const { ui, views: V } = globalThis.CC;
const C = V.categories;

export const categories = {
  tab: 'money',
  back: 'transactions',
  title: 'Categories',
  right: ({ adult }) => (adult ? `<button class="ib tap" type="button" id="addCat" aria-label="Add category">${ui.ic('plus')}</button>` : '<span></span>'),
  render: ({ app, st, adult }) => (adult ? C.screen(app.cats, st.more) : ui.empty('lock', 'Adults only')),
  bind(m, { app, st, adult }) {
    if (!adult) return;
    C.bind(m, (id) => form(app, app.cats.find((c) => c.id === id)), (k) => { (st.more ??= {})[k] = true; app.refresh(); });
    app.root.querySelector('#addCat').onclick = () => form(app);
  },
};

function form(app, c) {
  app.sheet(c ? `Edit ${ui.esc(c.name)}` : 'Add Category', `${C.fields(c)}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${c ? 'Save' : `${ui.ic('plus')}Add Category`}</button>`, (body) => {
    const err = body.querySelector('[data-err]');
    C.bindFields(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = C.read(body, app.cats, c);
      if (error) { err.textContent = error; return; }
      const undo = await app.txs.saveCategory(value, c?.id);
      await app.load(); app.closeSheet(); app.refresh(); said(app, c ? 'Saved' : 'Category added', undo); app.syncNow();
    });
    if (c) keepButtons(app, body, { kind: 'category', id: c.id, name: c.name });
  });
}
