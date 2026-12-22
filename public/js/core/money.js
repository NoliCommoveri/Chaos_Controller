// Accounts on this phone: each one's balance and what's pending on it, and changing one. Amounts are saved as whole
// cents with the bank's sign (money owed is negative) and handed to the screens in dollars, a card's or loan's as
// the amount owed. Plan: docs/plan/03-money.md (Accounts, owners and balances), docs/plan/02-data-model.md
const err = (code) => Object.assign(new Error(code), { code });
export const V = 1;
export const cents = (dollars) => Math.round(dollars * 100);
const OWED = ['card', 'loan'];
const typed = (kind, bank) => ({ balance: (OWED.includes(kind) ? -1 : 1) * cents(bank) || 0, typed: true });

export function createMoney({ store, family }) {
  const isKid = (m) => family.look()?.members.some((x) => x.id === m && x.role === 'kid') ?? false;
  const m = {
    keyFor: (owners) => (owners.some(isKid) ? 'kidsMoney' : 'money'),
    // Owners in the order chosen: the first is whose name the account shows
    ordered: ({ owners, body }) => (body.shown?.length === owners.length ? body.shown : owners),
    // What the Accounts screen shows. `after` is the main figure: posted plus pending deposits minus pending
    // charges (decision 66); on a card, a pending charge adds to what's owed. Loans, retirement and cash have none.
    async accounts() {
      const [accts, txs] = [await store.rows('account'), await store.rows('transaction')], pend = new Map();
      for (const { body: t } of txs) if (t.pending && t.active !== false) { const p = pend.get(t.account) ?? { ins: 0, outs: 0 }; if (t.amount > 0) p.ins += t.amount; else p.outs -= t.amount; pend.set(t.account, p); }
      return accts.filter((a) => a.body.active !== false).map(({ id, owners, body: a }) => {
        const plain = ['loan', 'retirement', 'cash'].includes(a.kind), { ins, outs } = (!plain && pend.get(id)) || { ins: 0, outs: 0 };
        const owed = OWED.includes(a.kind), bank = a.kind === 'loan' ? Math.abs(a.balance) : owed ? 0 - a.balance : a.balance;
        return { id, name: a.name, kind: a.kind, type: a.type, owners: m.ordered({ owners, body: a }), asOf: a.asOf,
          bank: bank / 100, ins: ins / 100, outs: outs / 100, after: (bank + (owed ? outs - ins : ins - outs)) / 100 };
      });
    },
    // Whoever is listed first is whose name the account shows; the server keeps owners in its own order, so
    // the order chosen is inside the record too
    add: (body, owners) => store.put('account', m.keyFor(owners), { v: V, active: true, ...body, shown: owners }, { owners }),
    // One added by hand, its balance typed as the form shows it
    addTyped: ({ owners, bank, ...fields }) => m.add({ ...fields, ...typed(fields.kind, bank) }, owners),
    // Its transactions go with it, since they carry its owners. Between an adult's account and a kid's, everything
    // has to move to the other key with its history: that comes with S07b-2 (docs/sessions/S07b-2-moving-accounts.md).
    // `bank` is a typed balance in dollars, a card's or loan's as the amount owed.
    async change(id, { owners, bank, ...fields }) {
      const a = (await store.rows('account')).find((r) => r.id === id);
      if (m.keyFor(owners) !== a.key) throw err('other_key');
      await store.put('account', a.key, { ...a.body, ...fields, ...(bank !== undefined && typed(fields.kind ?? a.body.kind, bank)), shown: owners }, { id, owners });
      if ([...owners].sort().join() === [...a.owners].sort().join()) return;
      for (const t of await store.rows('transaction')) if (t.body.account === id) await store.put('transaction', a.key, t.body, { id: t.id, owners });
    },
  };
  return m;
}
