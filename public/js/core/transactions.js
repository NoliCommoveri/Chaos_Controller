// Transactions on this phone: the list the screens show, ones typed in, a bank charge's category, and, on an adult's
// phone, what a bank charge is when it arrives: its business (decision 184), its category (decision 160), and whether it's a transfer between the
// family's own accounts or money between an adult's account and a kid's (decisions 161, 162).
// A bank charge keeps the category the app gave it in `category` and an adult's in `pick`, which always wins, so two
// phones saving at once never mix them up. `pick` is a list of one, { category, at, once, parts }, since merging keeps
// a list whole. once: not used for similar charges; parts: split into categories, never used for them either.
// A split's last part is whatever the others leave, so it still adds up when a pending amount changes (decision 163). Amounts are whole cents, money out negative.
// A charge's category is an adult's pick on it, else its business's, read and not copied, else the app's own.
// Plan: docs/plan/03-money.md (Transactions), docs/plan/13-businesses-and-locations.md, docs/plan/02-data-model.md
import { kidIn } from './money.js';
import { sha256b64 } from './crypto.js';
import { CATEGORIES, clear, isPay, kindFor, learned } from './categorize.js';
import { findMoves } from './moves.js';
import { matcher } from './businesses.js';
import { canLog, createPurchases, items } from './purchases.js';

const V = 1, cents = (dollars) => Math.round(dollars * 100);
const FIXED = ['Transfer', 'Deposit', 'Other']; // what a charge falls back on, so never archived
const GROUPS = ['spending', 'income', 'transfer', 'fees', 'other'];
let made = null;
// A starting category's id comes from its name, so two phones save one list
const idsByName = () => (made ??= Promise.all(CATEGORIES.map(async ([name]) => [name, (await sha256b64('category|' + name)).slice(0, 32)])).then((l) => new Map(l)));
export const fixedIds = async () => { const ids = await idsByName(); return new Set(FIXED.map((n) => ids.get(n))); };
export const picksOf = (txs) => txs.map((t) => t.body).filter((b) => b.pick && !b.pick[0].once && !b.pick[0].parts).map((b) => ({ lines: [b.line, ...(b.was ?? [])], amount: b.amount, category: b.pick[0].category, at: b.pick[0].at }));
export const split = (parts, amount) => {
  let left = Math.abs(amount);
  const out = (parts ?? []).map((p, i) => { const n = i === parts.length - 1 ? left : Math.min(p.amount, left); left -= n; return { category: p.category, amount: n }; }).filter((p) => p.amount > 0);
  return out.length > 1 ? out : null;
};

export function createTransactions({ store, phone, family, now = () => Date.now() }) {
  const cats = async () => {
    const ids = await idsByName(), fixed = await fixedIds(), at = (id) => { const i = [...ids.values()].indexOf(id); return i < 0 ? 99 : i; };
    return (await store.rows('category')).map((c) => ({ id: c.id, name: c.body.name, group: c.body.group, icon: c.body.icon, active: c.body.active !== false, fixed: fixed.has(c.id) })).sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || at(a.id) - at(b.id) || a.name.localeCompare(b.name));
  };
  const row = async (kind, id) => (await store.rows(kind)).find((r) => r.id === id);
  const inCents = (parts) => parts?.map((p) => ({ category: p.category, amount: cents(p.amount) }));
  // business: its id, in place of a name
  const body = ({ name, business, kind, amount, date, account, category, parts }) => ({ name: business ? undefined : name, business, kind, amount: cents(amount), date, account, category, parts: inCents(parts) });

  const purchases = createPurchases({ store, phone });
  const t = {
    // Purchases logged before the bank sends them, and an adult's answers about them
    purchases,
    // Categories in use, for the forms
    categories: async () => (await cats()).filter((c) => c.active),
    // One added, or changed when it has an id: { name, group, icon }. Returns the undo. Its id comes from its name
    // where that's free, so two phones adding the same one save one.
    async saveCategory(v, id) {
      if (id) {
        const { name, group, icon } = (await row('category', id)).body;
        await store.patch(id, (b) => ({ ...b, ...v }));
        return () => store.patch(id, (b) => ({ ...b, name, group, icon }));
      }
      const own = (await sha256b64('category|' + v.name)).slice(0, 32), free = !(await store.known()).has(own);
      const made = await store.put('category', 'kidsMoney', { v: V, active: true, ...v }, free ? { id: own } : {});
      return () => store.remove(made);
    },
    // Everything not archived, in dollars. A logged purchase and the bank's charge it's paired with are one: the charge,
    // with the purchase in `purchase` and its category unless an adult picked another. One on an archived account stays; one on a deleted account doesn't.
    async list() {
      const all = new Map((await cats()).map((c) => [c.id, c])), accts = new Map((await store.rows('account')).map((a) => [a.id, a.body])), biz = new Map((await store.rows('business')).map((b) => [b.id, b.body]));
      const rows = await store.rows('transaction'), pairs = globalThis.CC.purchases.pairs(items(rows)), from = new Map(rows.filter((r) => pairs.has(r.id)).map((r) => [pairs.get(r.id), r]));
      return rows.filter(({ id, body: b }) => !pairs.has(id) && b.active !== false && accts.has(b.account) && accts.get(b.account).gone?.state !== 'deleted').map(({ id, addedBy, body: b }) => {
        const typed = b.source === 'typed', pick = b.pick?.[0], p = from.get(id), own = typed ? b : pick ? {} : p?.body ?? {}, parts = split(typed ? b.parts : pick ? pick.parts : own.parts, b.amount), its = biz.get(b.business);
        const main = parts?.reduce((x, y) => (y.amount > x.amount ? y : x)).category, c = all.get(main ?? pick?.category ?? (!typed && all.has(own.category) ? own.category : !typed && all.has(its?.category) ? its.category : b.category));
        return { id, date: b.date, account: b.account, name: its?.name ?? (typed ? b.name ?? c?.name ?? 'Other' : biz.get(p?.body.business)?.name ?? p?.body.name ?? b.line), business: its && b.business, ...(!typed && { line: b.line }), ...(typed && b.logged && { logged: true }), ...(p && { purchase: { id: p.id, date: p.body.date, amount: p.body.amount / 100 } }), amount: b.amount / 100, pending: !!b.pending, typed, by: addedBy,
          cat: c?.name ?? 'Other', category: c?.id ?? null, icon: c?.icon ?? 'coin', kind: typed ? b.kind : kindFor(c?.group, b.amount), once: !!pick?.once,
          ...(parts && { parts: parts.map((p) => ({ category: p.category, name: all.get(p.category)?.name ?? 'Other', amount: p.amount / 100 })) }) };
      });
    },
    // One typed in: { name, kind, amount (dollars, out negative), date, account, category }
    async add(v) {
      const a = await row('account', v.account);
      const id = await store.put('transaction', a.key, { v: V, source: 'typed', active: true, ...body(v), logged: canLog(a.body, v.kind) }, { owners: a.owners });
      await purchases.pair(); // the bank may have sent it already
      return id;
    },
    // Put on another account, it takes that account's owners; between an adult's account and a kid's it moves to the
    // other key with its history, which needs a connection
    async change(id, v) {
      const a = await row('account', v.account), was = await row('transaction', id);
      // One typed before purchases were logged stays uncounted. What was changed may be another charge now.
      const next = (b) => ({ ...b, ...body(v), ...(b.logged !== undefined && { logged: canLog(a.body, v.kind), kept: undefined, ...(b.account !== v.account && { charge: undefined, apart: undefined }) }) });
      if (was.key === a.key) { await store.put('transaction', a.key, next(was.body), { id, owners: a.owners }); await purchases.pair(); return; }
      await store.move(async () => {
        const [to, r] = [await row('account', v.account), await row('transaction', id)];
        return !r || r.key === to.key ? null : [{ id, key: to.key, owners: to.owners, body: next(r.body) }];
      });
      await purchases.pair();
    },
    // An adult's category for a bank charge, or how it's split; returns the undo
    async pick(id, { category, parts, similar = true }) {
      let before;
      await store.patch(id, (b) => { before = b.pick; return { ...b, pick: [{ category, at: now(), ...(parts ? { parts: inCents(parts) } : !similar && { once: true }) }] }; });
      return () => store.patch(id, ({ pick, ...b }) => (before ? { ...b, pick: before } : b));
    },

    // On an adult's phone, after new ones arrive: the starting categories, then what each bank charge is. Changes only
    // what isn't settled, so it can run any number of times on any phone. Returns how many records changed.
    settle: () => (phone.me.role === 'adult' ? store.glance(settle) : 0),
  };

  async function settle() {
    let n = 0;
    const ids = await idsByName(), known = await store.known();
    // Other is saved last and never goes, so once it's here the rest were too, and one since deleted stays deleted
    if (!known.has(ids.get('Other'))) for (const [name, group, icon] of CATEGORIES) if (!known.has(ids.get(name))) { await store.put('category', 'kidsMoney', { v: V, active: true, name, group, icon }, { id: ids.get(name) }); n++; }
    const all = (await store.rows('transaction')).filter((r) => r.body.source === 'bank'), txs = all.filter((r) => r.body.active !== false);
    const accts = new Map((await store.rows('account')).map((a) => [a.id, a])), every = await cats(), group = new Map(every.map((c) => [c.id, c.group])), inUse = new Set(every.filter((c) => c.active).map((c) => c.id));
    const picks = picksOf(all).filter((p) => inUse.has(p.category)), byId = new Map(txs.map((r) => [r.id, r]));
    const next = new Map(); // id → { business?, category?, transfer? }
    const now_ = (r) => next.get(r.id)?.category ?? r.body.category, set = (r, x) => next.set(r.id, { ...next.get(r.id), ...x });
    // Its business, by every wording it has had. Worked out again each time, so a changed descriptor reaches earlier ones
    const list = await store.rows('business'), match = matcher(list), its = new Map();
    for (const r of all) {
      const b = match([r.body.line, ...(r.body.was ?? [])]);
      its.set(r.id, b);
      if (b !== (r.body.business ?? undefined)) set(r, { business: b });
    }
    const bizCat = new Map(list.filter((b) => group.has(b.body.category)).map((b) => [b.id, b.body.category])), ofBiz = (r) => bizCat.get(its.get(r.id));
    const taught = new Map(), teach = (r) => { if (!taught.has(r.id)) taught.set(r.id, learned(picks, r.body)); return taught.get(r.id); };
    for (const r of txs) {
      if (r.body.category || !accts.has(r.body.account)) continue;
      const c = teach(r) ?? ids.get(clear({ ...r.body, kind: accts.get(r.body.account).body.kind }) ?? 'Other');
      // One archived or deleted takes no new charges; what's left keeps the money counted the same way
      set(r, { category: inUse.has(c) ? c : ids.get({ transfer: 'Transfer', income: 'Deposit' }[group.get(c) ?? CATEGORIES.find(([n]) => ids.get(n) === c)?.[1]] ?? 'Other') });
    }
    // Both sides of the same money
    const banks = new Map();
    for (const r of txs) {
      const a = accts.get(r.body.account);
      if (!a || !['checking', 'savings'].includes(a.body.kind)) continue;
      if (!banks.has(a.id)) banks.set(a.id, { id: a.id, kind: 'bank', tx: [] });
      banks.get(a.id).tx.push({ id: r.id, amount: r.body.amount, desc: r.body.line, day: r.body.date, pending: r.body.pending });
    }
    const pairs = Object.entries(findMoves([...banks.values()], { isPay })).filter(([, m]) => m.dir === 'to').map(([k, m]) => [k, m.other].map((x) => byId.get(x.slice(x.indexOf('|') + 1))));
    const moved = (r) => group.get(r.body.pick?.[0].category ?? ofBiz(r) ?? now_(r)) === 'transfer';
    // An adult said what this is, on it, on its business or on one worded like it
    const said = (r) => { const c = r.body.pick?.[0].category ?? ofBiz(r) ?? teach(r); return c && group.get(c) !== 'transfer'; };
    // A transfer stays between adults' accounts, or between accounts the same kid owns. A parent on two kids' accounts
    // doesn't make money between them one (decisions 161, 162, 165)
    const isKid = kidIn(family), kids = (r) => accts.get(r.body.account).owners.filter(isKid);
    const within = (a, b) => (a.key === 'kidsMoney' && b.key === 'kidsMoney' ? kids(a).some((k) => kids(b).includes(k)) : a.key === b.key);
    for (const [out, into] of pairs) {
      if (within(out, into)) {
        if (said(out) || said(into)) continue;
        for (const r of [out, into]) if (!r.body.pick && !moved(r)) set(r, { category: ids.get('Transfer') });
        if (!byId.has(out.body.transfer)) set(out, { transfer: into.id });
      } else { // spending where it left, income where it went, whatever the bank calls it
        if (!out.body.pick && moved(out)) set(out, { category: ids.get('Other') });
        if (!into.body.pick && (moved(into) || now_(into) === ids.get('Other'))) set(into, { category: ids.get('Deposit') });
        if (out.body.transfer) set(out, { transfer: undefined });
      }
    }
    for (const [id, x] of next) {
      if (await store.patch(id, (b) => (Object.entries(x).every(([k, v]) => b[k] === v) ? null : { ...b, ...x }))) n++;
    }
    return n + await purchases.pair(); // once each charge has its business
  }
  return t;
}
