// Transactions: the list with search and filters, one's details, a bank charge's category, and adding, changing and
// removing ones typed in. What it looks like is js/shared/views-transactions.js; the rules, js/core/transactions.js.
// Plan: docs/plan/03-money.md (Transactions)
import { keepButtons, said } from './keep.js';
import { members, person } from './accounts.js';
import { run } from './settings.js';
import { businessForm, fromCharge } from './businesses.js';

const { ui, views: V } = globalThis.CC;
const X = V.transactions;
const isAdult = (app) => app.phone.me?.role === 'adult';
const owned = (app) => (isAdult(app) ? app.accounts : app.accounts.filter((a) => a.owners.includes(app.phone.me.member)));
const typeOn = (app) => V.accounts.sorted(owned(app).filter(X.has));
// Adults change any; a kid changes ones a kid typed, on accounts they own
const canChange = (app, t) => isAdult(app) || (t.typed && !members(app).find((p) => p.id === t.by)?.adult && owned(app).some((a) => a.id === t.account));
const done = async (app, msg, undo) => { await app.load(); app.closeSheet(); app.refresh(); said(app, msg, undo); app.syncNow(); };
const SAVE = '<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>';

export const transactions = {
  tab: 'money',
  back: ({ arg }) => (arg === 'review' ? 'transactions' : 'money'),
  title: ({ arg }) => (arg === 'review' ? 'To Review' : 'Transactions'),
  right: ({ app, adult, arg }) => (arg === 'review' ? '' : X.right(adult, typeOn(app).length)),
  render: ({ app, adult, arg, st }) => (arg === 'review' ? X.review(toReview(app), (t) => whose(app, t)) : X.screen(app.tx, st, adult && app.review)),
  bind(m, { app, arg, st }) {
    if (arg === 'review') { bindReview(m, app); return; }
    X.bindScreen(m, app.tx, st, (id) => openTx(app, id));
    m.querySelectorAll('[data-chip=kind]').forEach((b) => b.addEventListener('click', () => { st.kind = b.dataset.v; app.refresh(); }));
    const plus = app.root.querySelector('#addTx');
    if (plus) plus.onclick = () => form(app); // in the bar, which isn't drawn again with the screen
  },
};

const whose = (app, t) => { const a = app.places.find((x) => x.id === t.account); return [a?.name, a && V.accounts.label(person(app, true), a)].filter(Boolean).join(' · '); };
// Logged purchases for an adult to look over (decision 198)
const toReview = (app) => {
  const at = new Map(app.tx.map((t) => [t.id, t]));
  return { possible: app.review.possible.map((x) => ({ t: at.get(x.id), charge: at.get(x.charge) })).filter((x) => x.t && x.charge), unmatched: app.review.unmatched.map((id) => at.get(id)).filter(Boolean) };
};
function bindReview(m, app) {
  const { purchases } = app.txs, its = (id) => app.review.possible.find((x) => x.id === id).charge;
  let busy = false; // one answer at a time, so a second tap never answers twice
  const answer = async (msg, fn) => { if (busy) return; busy = true; try { await done(app, msg, await fn()); } catch (e) { app.toast(app.says(e)); } finally { busy = false; } };
  X.bindReview(m, {
    yes: (id) => answer('Matched', () => purchases.match(id, its(id))),
    no: (id) => answer('Saved', () => purchases.part(id, its(id))),
    keep: (id) => answer('Saved', () => purchases.keep(id)),
    edit: (id) => form(app, app.tx.find((t) => t.id === id)),
    match: (id) => choose(app, id),
  });
}
// The bank charge a logged purchase is, chosen by an adult
async function choose(app, id) {
  const at = new Map(app.tx.map((t) => [t.id, t])), charges = (await app.txs.purchases.choices(id)).map((x) => at.get(x)).filter(Boolean);
  app.sheet('Match to Charge', `${X.choose(charges)}<p class="err" role="alert" data-err></p>`, (body) => body.querySelectorAll('[data-act=tx]').forEach((b) => run(app, b, body.querySelector('[data-err]'), async () => done(app, 'Matched', await app.txs.purchases.match(id, b.dataset.id)))));
}

// One tapped, from any list
export function openTx(app, id) {
  const t = app.tx.find((x) => x.id === id);
  if (!t) return;
  const add = isAdult(app) && !t.typed && !t.business && t.kind !== 'transfer';
  app.sheet(ui.esc(t.name), X.detail(t, whose(app, t), '', add, isAdult(app)), (body) => {
    body.querySelector('[data-addbiz]')?.addEventListener('click', () => businessForm(app, null, fromCharge(t)));
    body.querySelector('[data-rematch]')?.addEventListener('click', () => choose(app, t.id));
    const part = body.querySelector('[data-unmatch]');
    if (part) { part.insertAdjacentHTML('beforebegin', '<p class="err" role="alert" data-err></p>'); run(app, part, body.querySelector('[data-err]'), async () => done(app, 'Unmatched', await app.txs.purchases.part(t.purchase.id, t.id))); }
  }, canChange(app, t) ? () => form(app, t) : null);
}

function form(app, t) {
  // One in a category since archived keeps it in its list
  const cats = [...app.cats.map((c) => [c.id, c.name]), ...(t?.category && !app.cats.some((c) => c.id === t.category) ? [[t.category, t.cat]] : [])], cat = t?.category ?? (t && app.cats.find((c) => c.name === 'Other')?.id);
  if (t && !t.typed) {
    app.sheet(`Edit ${ui.esc(t.name)}`, `${X.category({ cats, cat, parts: t.parts, similar: !t.once })}${SAVE}Save</button>`, (body) => { const total = Math.abs(t.amount), err = body.querySelector('[data-err]'); X.bindCategory(body, cats, () => total); run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, ...v } = X.readCategory(body, total);
      if (error) { err.textContent = error; return; }
      const undo = await app.txs.pick(t.id, v);
      await done(app, 'Saved', undo);
    }); });
    return;
  }
  const accts = typeOn(app), at = t && app.places.find((a) => a.id === t.account);
  app.sheet(t ? `Edit ${ui.esc(t.name)}` : 'Add Transaction', `${X.fields({ t, businesses: app.biz, accts: at && !accts.some((a) => a.id === at.id) ? [...accts, at] : accts, person: person(app, true), cats, cat, parts: t?.parts, today: app.today() })}${SAVE}${t ? 'Save' : `${ui.ic('plus')}Add Transaction`}</button>`, (body) => {
    const err = body.querySelector('[data-err]');
    X.bindFields(body, cats, t ? null : app.biz);
    run(app, body.querySelector('[data-save]'), err, async () => {
      const { error, value } = X.read(body, app.biz);
      if (error) { err.textContent = error; return; }
      if (t) { await app.txs.change(t.id, value); await done(app, 'Saved', () => app.txs.change(t.id, t)); return; }
      const id = await app.txs.add(value);
      // The server takes a delete only from an adult's phone, so a kid's undo
      // puts it in Recently Deleted, which empties itself
      await done(app, 'Transaction added', () => (isAdult(app) ? app.store.remove(id) : app.keep.remove({ kind: 'transaction', id }, 'deleted')));
    });
    if (t) keepButtons(app, body, { kind: 'transaction', id: t.id, name: t.name });
  });
}
