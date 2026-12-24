// Purchases logged before the bank sends them, on this phone: which charge each is paired with, and an adult's answers.
// The pair is kept on the purchase (`charge`), never on the bank's record, which every adult's phone writes. Only ones
// saved with `logged` count; those typed before it existed carry none and leave balances alone. The rules are
// js/shared/purchase-match.js. Plan: docs/plan/03-money.md (Purchases logged before the bank sends them)
const P = () => globalThis.CC.purchases;

export const items = (rows) => rows.filter((r) => r.body.active !== false).map(({ id, body: b }) => ({ id, account: b.account, date: b.date, amount: b.amount / 100, logged: b.source === 'typed' && b.logged === true, bank: b.source === 'bank',
  charge: b.charge, apart: b.apart, kept: b.kept, business: b.business ?? undefined, name: b.name, line: b.line, from: b.from }));
// A purchase on an account whose balance the bank sends; a balance typed by hand already says what's left
export const canLog = (account, kind) => kind === 'spending' && !account.typed && P().KINDS.includes(account.kind);

export function createPurchases({ store, phone }) {
  const all = async () => items(await store.rows('transaction'));
  const p = {
    // On an adult's phone. Changes only what isn't settled; returns how many it paired.
    async pair() {
      if (phone.me.role !== 'adult') return 0;
      let n = 0;
      for (const [id, charge] of P().find(await all())) if (await store.patch(id, (b) => ({ ...b, charge }))) n++;
      return n;
    },
    review: async (asOf) => P().review(await all(), asOf),
    choices: async (id) => P().choices(await all(), id),
    // An adult's answers; each returns its undo
    match: (id, charge) => answer(id, (b) => ({ charge, apart: b.apart?.filter((x) => x !== charge) })),
    // Not this charge, whether it was suggested or paired
    part: (id, charge) => answer(id, (b) => ({ charge: undefined, apart: [...new Set([...(b.apart ?? []), charge])] })),
    keep: (id) => answer(id, () => ({ kept: true })),
  };
  async function answer(id, change) {
    let was;
    await store.patch(id, (b) => { was = { charge: b.charge, apart: b.apart, kept: b.kept }; return { ...b, ...change(b) }; });
    await p.pair();
    return () => store.patch(id, (b) => ({ ...b, ...was }));
  }
  return p;
}
