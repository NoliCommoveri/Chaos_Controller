// Accounts on this phone: each one's balance and what's pending on it, and changing one. Amounts are saved as whole
// cents with the bank's sign (money owed is negative) and handed to the screens in dollars, a card's or loan's as
// the amount owed. Plan: docs/plan/03-money.md (Accounts, owners and balances), docs/plan/02-data-model.md
import { BY_OWNER } from './backup.js';
import { items } from './purchases.js';

export const V = 1;
export const cents = (dollars) => Math.round(dollars * 100);
const OWED = ['card', 'loan'];
const typed = (kind, bank) => ({ balance: (OWED.includes(kind) ? -1 : 1) * cents(bank) || 0, typed: true });

// What the typed transactions on a cash account add up to. Its balance is worked out, not changed by each one, so a
// kid can add to their own, and two phones adding at once both count (decision 132).
const cashOn = (txs) => (id) => txs.reduce((n, { body: t }) => (t.source === 'typed' && t.active !== false && t.account === id ? n + t.amount : n), 0);

export const kidIn = (family) => (m) => family.look()?.members.some((x) => x.id === m && x.role === 'kid') ?? false;

export function createMoney({ store, family }) {
  const isKid = kidIn(family);
  const list = (a) => [...a].sort().join();
  const m = {
    keyFor: (owners) => (owners.some(isKid) ? 'kidsMoney' : 'money'),
    // Owners in the order chosen: the first is whose name the account shows
    ordered: ({ owners, body }) => (body.shown && list(body.shown) === list(owners) ? body.shown : owners),
    // What the Accounts screen shows. `after` is the main figure: posted plus pending deposits minus pending
    // charges (decision 66); on a card, a pending charge adds to what's owed. Loans, retirement and cash have none.
    // `logged`: purchases the bank hasn't sent yet, taken off as well (decision 183), also when it's netted.
    // `netted`: the bank's balance already has pending charges in it (decision 177), so they aren't counted again and
    // `bank` is worked back to what it was before them. `sent` is the balance exactly as the bank sent it or as typed.
    async accounts() {
      const [accts, txs] = [await store.rows('account'), await store.rows('transaction')], pend = new Map();
      const cash = cashOn(txs), waiting = globalThis.CC.purchases.waiting(items(txs));
      for (const { body: t } of txs) if (t.pending && t.active !== false) { const p = pend.get(t.account) ?? { ins: 0, outs: 0 }; if (t.amount > 0) p.ins += t.amount; else p.outs -= t.amount; pend.set(t.account, p); }
      return accts.filter((a) => a.body.active !== false).map(({ id, owners, body: a }) => {
        const plain = ['loan', 'retirement', 'cash'].includes(a.kind), { ins, outs } = (!plain && pend.get(id)) || { ins: 0, outs: 0 };
        const logged = plain ? 0 : cents(waiting.get(id) ?? 0);
        const owed = OWED.includes(a.kind), sent = a.kind === 'loan' ? Math.abs(a.balance) : owed ? 0 - a.balance : a.balance + (a.kind === 'cash' ? cash(id) : 0);
        const bank = a.netted ? sent + (owed ? -outs : outs) : sent;
        return { id, name: a.name, kind: a.kind, type: a.type, owners: m.ordered({ owners, body: a }), asOf: a.asOf, netted: a.netted, sent: sent / 100,
          bank: bank / 100, ins: ins / 100, outs: outs / 100, logged: logged / 100, after: (bank + (owed ? outs - ins + logged : ins - outs - logged)) / 100 };
      });
    },
    // The accounts Household Balance adds up: checking that only adults own (decision 49)
    counted: (accounts) => accounts.filter((a) => a.kind === 'checking' && m.keyFor(a.owners) === 'money'),
    // Every account by name and owners, archived ones too, for what still names them
    named: async () => (await store.rows('account')).map((a) => ({ id: a.id, name: a.body.name, kind: a.body.kind, owners: m.ordered(a) })),
    // Whoever is listed first is whose name the account shows; the server keeps owners in its own order, so
    // the order chosen is inside the record too
    add: (body, owners) => store.put('account', m.keyFor(owners), { v: V, active: true, ...body, shown: owners }, { owners }),
    // One added by hand, its balance typed as the form shows it
    addTyped: ({ owners, bank, ...fields }) => m.add({ ...fields, ...typed(fields.kind, bank) }, owners),
    // Its transactions go with it, since they carry its owners. Between an adult's account and a kid's, all of it
    // moves to the other key with its history, which needs a connection.
    // `bank` is a typed balance in dollars, a card's or loan's as the amount owed.
    async change(id, { owners, bank, ...fields }) {
      const saved = async () => (await store.rows('account')).find((r) => r.id === id), its = async () => (await store.rows('transaction')).filter((t) => t.body.account === id);
      const on = cashOn(await store.rows('transaction'))(id), before = (await saved()).body, kind = fields.kind ?? before.kind;
      // A cash account keeps the part of its balance that no transaction on it says
      const was = before.kind === 'cash' ? before.balance + on : before.balance, total = bank === undefined ? was : typed(kind, bank).balance;
      const balance = bank !== undefined || kind !== before.kind ? { balance: total - (kind === 'cash' ? on : 0), ...(bank !== undefined && { typed: true }) } : {};
      const next = (a) => ({ ...a.body, ...fields, ...balance, shown: owners });
      if (m.keyFor(owners) !== (await saved()).key) {
        const moved = await store.move(async () => {
          const a = await saved(), key = m.keyFor(owners);
          if (!a || a.key === key) return null; // another phone got there first
          return [{ id, key, owners, body: next(a) }, ...(await its()).filter((t) => t.key !== key).map((t) => ({ id: t.id, key, owners, body: t.body }))];
        });
        if (moved) return;
      }
      const a = await saved();
      await store.put('account', a.key, next(a), { id, owners });
      if (list(owners) === list(a.owners)) return;
      for (const t of await its()) if (t.key === a.key) await store.put('transaction', a.key, t.body, { id: t.id, owners });
    },
    // A role, and with it whatever they own that is locked by whether an owner is a kid
    async setRole(member, role) {
      try { return await family.setRole(member, role); } catch (e) { if (e.code !== 'records_first') throw e; }
      await store.move(async () => {
        await family.refresh();
        if (family.look().members.find((x) => x.id === member)?.role === role) return null; // the other adult already did
        const kid = (o) => (o === member ? role === 'kid' : isKid(o)), out = [];
        for (const [kind, kids] of Object.entries(BY_OWNER)) for (const r of await store.rows(kind)) {
          const key = r.owners.some(kid) ? kids : 'money';
          if (r.owners.includes(member) && r.key !== key) out.push({ id: r.id, key, owners: r.owners, body: r.body });
        }
        return out;
      }, () => family.roleSend(member, role));
      await family.refresh();
    },
    // After a sync, on an adult's phone: transactions another phone saved while their account was changing owners
    // follow it. Returns how many changed.
    async tidy() {
      const strays = async () => { const at = new Map((await store.rows('account')).map((a) => [a.id, a])); return (await store.rows('transaction')).map((t) => ({ t, a: at.get(t.body.account) })).filter(({ t, a }) => a && (t.key !== a.key || list(t.owners) !== list(a.owners))); };
      const found = await strays(), here = found.filter(({ t, a }) => t.key === a.key);
      for (const { t, a } of here) await store.put('transaction', a.key, t.body, { id: t.id, owners: a.owners });
      if (here.length === found.length) return here.length;
      return here.length + await store.move(async () => (await strays()).filter(({ t, a }) => t.key !== a.key).map(({ t, a }) => ({ id: t.id, key: a.key, owners: a.owners, body: t.body })));
    },
  };
  return m;
}
