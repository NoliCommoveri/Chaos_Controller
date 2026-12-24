/* Purchases logged before the bank sends them (decisions 183, 195-199): which bank charge each one is, which charge may
   be, and which have none. Plain functions shared by the app and the prototype; no records or screens.
   An item is a transaction: { id, account, date, amount (dollars, out negative), logged (a logged purchase), bank (sent
   by the bank), charge (the one it's paired with), apart (charges an adult said it isn't), kept (left without one),
   business, name, line, from (the pending one a posted charge replaced) }. Plan: docs/plan/03-money.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const P = (CC.purchases = {});
  P.DAYS = 3; // how many days after the purchase a charge may be dated (decision 195)
  P.KINDS = ['checking', 'savings', 'card']; // accounts a purchase can be logged on
  const WITHIN = 100, NEAR = 10; // cents off a pair may be; days either side a charge to choose from may be dated
  const day = (iso) => Date.parse(`${iso}T00:00:00Z`) / 864e5;
  const off = (p, c) => Math.abs(Math.round((p.amount - c.amount) * 100));
  const later = (p, c) => day(c.date) - day(p.date);
  const isCharge = (t) => t.bank && t.amount < 0;
  // A posted charge stands in for the pending one it replaced
  const isApart = (p, c) => (p.apart || []).some((x) => x === c.id || x === c.from);
  const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

  // Purchase id → its charge's id. A charge belongs to one purchase, the first by id on every phone, so two phones
  // pairing at once agree; one whose charge the bank took back has none again.
  P.pairs = (items) => {
    const charges = new Map(), heirs = new Map(), taken = new Set(), out = new Map();
    for (const t of items) if (isCharge(t)) { charges.set(t.id, t); if (t.from) heirs.set(t.from, t); }
    for (const p of items.filter((t) => t.logged && t.charge).sort(byId)) {
      const c = charges.get(p.charge) ?? heirs.get(p.charge);
      if (c && c.account === p.account && !taken.has(c.id)) { taken.add(c.id); out.set(p.id, c.id); }
    }
    return out;
  };
  // One not on the list of businesses is compared by its name
  const same = (p, c) => (p.business ? p.business === c.business : !!p.name && CC.charges.fits(p.name, c.line));
  const free = (items, pairs) => { const used = new Set(pairs.values()); return [items.filter((t) => t.logged && !pairs.has(t.id)), items.filter((t) => isCharge(t) && !used.has(t.id))]; };
  // The closest first: by day, then amount. Each purchase and each charge once.
  const closest = (purchases, charges, ok) => {
    const all = purchases.flatMap((p) => charges.filter((c) => c.account === p.account && later(p, c) >= 0 && later(p, c) <= P.DAYS && !isApart(p, c) && same(p, c) && ok(p, c)).map((c) => ({ p, c })));
    all.sort((a, b) => later(a.p, a.c) - later(b.p, b.c) || off(a.p, a.c) - off(b.p, b.c) || byId(a.p, b.p) || byId(a.c, b.c));
    const out = new Map(), used = new Set();
    for (const { p, c } of all) if (!out.has(p.id) && !used.has(c.id)) { out.set(p.id, c.id); used.add(c.id); }
    return out;
  };
  // Pairs still to be made: same business, within $1, dated the day of the purchase or up to 3 days later
  P.find = (items) => closest(...free(items, P.pairs(items)), (p, c) => off(p, c) <= WITHIN);
  // What adults look over: { possible: [{ id, charge }], unmatched: [id] }, newest first. possible: the amount is
  // further off, as with a tip or a gas hold (decision 196). asOf(account): the day its bank data is from, or nothing.
  P.review = (items, asOf) => {
    const pairs = P.pairs(items), [purchases, charges] = free(items, pairs), possible = closest(purchases, charges, () => true);
    const shown = [...purchases].sort((a, b) => b.date.localeCompare(a.date) || byId(a, b));
    return { possible: shown.filter((p) => possible.has(p.id)).map((p) => ({ id: p.id, charge: possible.get(p.id) })),
      unmatched: shown.filter((p) => !possible.has(p.id) && !p.kept && asOf(p.account) > p.date).map((p) => p.id) };
  };
  // Charges an adult can choose from for one, the closest amount first
  P.choices = (items, id) => {
    const p = items.find((t) => t.id === id);
    return p ? free(items, P.pairs(items))[1].filter((c) => c.account === p.account && Math.abs(later(p, c)) <= NEAR).sort((a, b) => off(p, a) - off(p, b) || Math.abs(later(p, a)) - Math.abs(later(p, b)) || byId(a, b)).map((c) => c.id) : [];
  };
  // Logged and not in the bank's data yet, by account, in dollars
  P.waiting = (items) => {
    const pairs = P.pairs(items), out = new Map();
    for (const p of items) if (p.logged && !pairs.has(p.id)) out.set(p.account, Math.round(((out.get(p.account) ?? 0) - p.amount) * 100) / 100);
    return out;
  };
})();
