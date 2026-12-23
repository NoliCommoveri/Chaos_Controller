// Accounts: accounts the banks sent that nobody has added wait at the top, each added with its owners and kind, or
// hidden (decision 156); then the family's accounts by kind, each with its balances and the pencil, and + to add
// one by hand. An account's pop-up lists its own transactions.
// What it looks like is js/shared/views-accounts.js. Plan: docs/plan/03-money.md
import { confirmKids, keepButtons, said } from './keep.js';
import { openTx } from './transactions.js';
import { ago, run } from './settings.js';

const { ui, views: V } = globalThis.CC;
const A = V.accounts, X = V.transactions;
// Owners are member numbers, so the shared markup gets people by theirs
export const members = (app) => app.list.map((p) => ({ ...p, id: p.member }));
// past: archived people too, for what still names them.
export const person = (app, past) => { const all = past && app.everyone.length ? app.everyone : members(app); return (m) => all.find((p) => p.id === m); };

export const accounts = {
  tab: 'money',
  back: 'money',
  title: 'Accounts',
  right: ({ adult }) => (adult ? `<button class="ib tap" type="button" id="addAcct" aria-label="Add account">${ui.ic('plus')}</button>` : ''),
  render: ({ app, adult, st }) => A.screen({ adult, person: person(app), accounts: app.accounts, filter: st.acctKind, open: st.aOpen, allNew: st.allNew, fresh: adult ? app.bank.waiting() : [] }),
  bind(m, { app, adult, st }) {
    const on = (sel, fn) => m.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => fn(b)));
    on('[data-chip=acctKind]', (b) => { st.acctKind = b.dataset.v; app.refresh(); });
    on('[data-af]', (b) => { st.aOpen = { ...st.aOpen, [b.dataset.af]: !st.aOpen?.[b.dataset.af] }; app.refresh(); });
    const plus = app.root.querySelector('#addAcct');
    if (plus) plus.onclick = () => add(app); // in the bar, which isn't drawn again with the screen
    on('#moreNew', () => { st.allNew = true; app.refresh(); });
    on('[data-act=newacct]', (b) => setUp(app, app.bank.waiting().find((x) => x.id === b.dataset.id)));
    on('[data-act=acct]', (b) => {
      const a = app.accounts.find((x) => x.id === b.dataset.id);
      const its = app.tx.filter((t) => t.account === a.id), list = {}, from = adult && app.bank.dates().find((x) => x.account === a.id)?.at;
      app.sheet(A.title(person(app), a), A.balances(person(app), { ...a, at: from && ago(from) }) + (X.has(a) ? X.under(a, its, list) : ''), (body) => X.bindUnder(body, a, its, list, (id) => openTx(app, id)), adult ? () => edit(app, a) : null);
    });
  },
};
const done = async (app, close, msg, undo) => { await app.load(); close(); app.refresh(); said(app, msg, undo); app.syncNow(); };

function setUp(app, b) {
  if (!b) return;
  app.sheet(ui.esc(b.name), A.setup(b, members(app), app.bank.open(app.accounts), person(app)), (body, close) => {
    const err = body.querySelector('[data-err]');
    A.bindSetup(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const same = A.same(body);
      if (same) { await app.bank.match(b.id, same); await done(app, close, 'Account matched'); return; }
      const { error, value } = A.read(body, null, app.today());
      if (error) { err.textContent = error; return; }
      await app.bank.add(b.id, value);
      await done(app, close, 'Account added');
    });
    run(app, body.querySelector('[data-hide]'), err, async () => {
      await app.bank.hide(b.id);
      await done(app, close, `${b.name} hidden`, () => app.bank.hide(b.id, false));
    });
  });
}

// One added by hand: cash, retirement, or anything the banks don't send
function add(app) {
  app.sheet('Add Account', `${A.fields({ people: members(app), today: app.today() })}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${ui.ic('plus')}Add Account</button>`, (body, close) => {
    const err = body.querySelector('[data-err]');
    A.bindFields(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = A.read(body, null, app.today());
      if (error) { err.textContent = error; return; }
      const id = await app.money.addTyped(value);
      await done(app, close, 'Account added', () => app.store.remove(id));
    });
  });
}

function edit(app, a) {
  const fromBank = app.bank.feeds(a.id);
  app.sheet(`Edit ${ui.esc(a.name)}`, `${A.fields({ a, people: members(app), today: app.today(), fromBank })}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>Save</button>`, (body) => {
    const err = body.querySelector('[data-err]');
    A.bindFields(body);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = A.read(body, a, app.today());
      if (error) { err.textContent = error; return; }
      if (value.bank === a.sent && value.kind === a.kind) delete value.bank; // not changed, so what's added to it meanwhile counts
      const save = async () => {
        await app.money.change(a.id, value);
        await done(app, app.closeSheet, 'Saved', () => app.money.change(a.id, { name: a.name, kind: a.kind, type: a.type, asOf: a.asOf, owners: a.owners, netted: a.netted, ...(!fromBank && { bank: a.sent }) }));
      };
      if (app.money.keyFor(a.owners) === 'money' && app.money.keyFor(value.owners) !== 'money') confirmKids(app, person(app), [value], save); else await save();
    });
    keepButtons(app, body, { kind: 'account', id: a.id, name: a.name });
  });
}
