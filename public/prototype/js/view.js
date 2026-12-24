/* Who sees what, and the totals each screen shows, for the viewer chosen in the prototype.
   Adults see everything; kids see only kids' accounts, items marked Kids can see, and never an adult
   account's balance, transactions, pay or promotions. Household Balance includes pending charges. Bill
   payments are worked out in bill-pay.js. Tested in tests/prototype.test.js.
   Plan: docs/plan/03-money.md, docs/plan/04-family.md ("What kids see"), CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});

  // A record by its id, archived and deleted ones included, so a past record still names what it points at
  // (decision 149). Lists and totals read the lists themselves, which hold only what's in use (js/records.js).
  const LISTS = { account: 'accounts', person: 'people', job: 'jobs', bill: 'bills', sub: 'subs', business: 'businesses', location: 'locations', transaction: 'transactions', category: 'categories',
    meal: 'meals', chore: 'chores', logType: 'activities' };
  CC.find = (data, kind, id) => data[LISTS[kind]].find((x) => x.id === id) || [...(data.removed || []), ...(data.gone || [])].find((e) => e.kind === kind && e.rec.id === id)?.rec;
  // In use plus archived, never deleted
  CC.withArchived = (data, kind) => [...(data[LISTS[kind]] || []), ...(data.removed || []).filter((e) => e.kind === kind && e.state === 'archived').map((e) => e.rec)];

  // The business a record names. A bank charge's comes from its line, archived ones included; a card or loan bill's and a
  // promotion's, from their account. Nothing else keeps a business's name (decision 186).
  CC.businessOf = (x, data = CC.data) => {
    if (x.line != null) return CC.charges.match(data.businesses, [x.line]) ?? CC.charges.match(CC.withArchived(data, 'business'), [x.line]);
    const from = x.toAccount || (x.reqs && x.account), id = from ? CC.find(data, 'account', from)?.business : x.business;
    return id ? CC.find(data, 'business', id) ?? null : null;
  };
  // What a record is called: its own name, else its business's; a card's reward, its card's; an unlinked charge, the bank's wording
  CC.nameOf = (x, data = CC.data) => x.name || CC.businessOf(x, data)?.name || x.line || (x.account && CC.find(data, 'account', x.account)?.name) || '';
  // Its picture: a bill's own icon, a provider's, or the mark of anyone else's business
  CC.PROVIDERS = { Insurance: 'shield', Utilities: 'bolt', Doctors: 'heart', Loans: 'bank' };
  CC.providerIcon = (b) => b.icon || CC.PROVIDERS[b.kind];
  CC.leadOf = (x, b = CC.businessOf(x)) => (x.icon || !b ? CC.ui.ic(x.icon || 'bill') : b.kind ? CC.ui.ic(CC.providerIcon(b)) : CC.ui.mark(b.name, b.mark || CC.views.businesses.color(b)));
  // A promotion's owner is its account's; before one is opened, its own. The same for a card's reward
  CC.ownerOf = (x, data = CC.data) => (x.account ? CC.find(data, 'account', x.account).owners[0] : x.owner);
  // A charge's category: an adult's pick on it, else its business's, read and not copied, else its own
  CC.categoryOf = (t, data = CC.data) => {
    const id = !t.typed && !t.picked && !t.parts && CC.businessOf(t, data)?.category;
    return id ? CC.withArchived(data, 'category').find((c) => c.id === id) : undefined;
  };

  // Pending for one account, from its pending transactions: deposits add, charges subtract (decision 66).
  // On a card, balances are amounts owed, so a pending charge adds to what's owed and a credit takes away.
  // netted: the bank's balance already has pending charges in it (decision 177), so `bank` is what it was before them.
  // logged: purchases the bank hasn't sent yet, taken off as well (decision 183).
  // The transactions as the matching rules read them (public/js/shared/purchase-match.js), and what adults look over
  CC.purchaseItems = (data) => data.transactions.map((t) => ({ ...t, bank: t.line != null, business: (t.line != null || t.logged) && CC.businessOf(t, data)?.id }));
  CC.toReview = (data) => CC.purchases.review(CC.purchaseItems(data), () => (data.bank.state.connected ? data.today : undefined));
  CC.pairPurchases = (data) => { for (const [p, charge] of CC.purchases.find(CC.purchaseItems(data))) CC.find(data, 'transaction', p).charge = charge; };
  CC.pending = (data, a) => {
    const tx = data.transactions.filter((t) => t.account === a.id && t.pending);
    const ins = round(tx.filter((t) => t.amount > 0).reduce((n, t) => n + t.amount, 0));
    const outs = round(tx.filter((t) => t.amount < 0).reduce((n, t) => n - t.amount, 0));
    const net = a.kind === 'card' ? round(outs - ins) : round(ins - outs), logged = data.transactions.some((t) => t.logged) ? CC.purchases.waiting(CC.purchaseItems(data)).get(a.id) ?? 0 : 0;
    const bank = a.netted ? round(a.bank + (a.kind === 'card' ? -outs : outs)) : a.bank;
    return { bank, ins, outs, net, logged, after: round(bank + net + (a.kind === 'card' ? logged : -logged)) };
  };

  CC.per = (s) => (s.repeat === 'Yearly' ? '/yr' : s.repeat === 'One time' ? '' : '/mo');
  // Who uses a subscription: names for text, and names with their color dots for rows (decision 146)
  // Everyone: each person in use is there
  CC.everyone = (ids) => CC.data.people.every((p) => ids.includes(p.id));
  CC.usersText = (v, s) => (CC.everyone(s.users) ? 'Everyone' : s.users.map((id) => v.person(id).name).join(', '));
  CC.usersLine = (v, s) => `<span class="users">${CC.everyone(s.users) ? 'Everyone' : s.users.map((id) => `<span class="who">${CC.ui.dot(v.person(id))}${CC.ui.esc(v.person(id).name)}</span>`).join('')}</span>`;

  CC.view = (data, viewerId) => {
    const person = (id) => CC.find(data, 'person', id);
    const viewer = person(viewerId);
    const adult = !!viewer.adult;
    const isKid = (id) => !person(id).adult;
    const kidAccount = (a) => a.owners.some(isKid);
    const day = (s) => new Date(s + 'T12:00');
    const today = day(data.today);
    // A kid's phone can't open a business that Kids can see is off for: a charge shows the bank's wording instead
    const business = (x) => { const b = CC.businessOf(x, data); return b && (adult || b.kids) ? b : null; };
    const nameOf = (x) => x.name || business(x)?.name || x.line || x.cat || (x.users ? 'Subscription' : 'Bill');
    const shown = (t) => { const c = data.categories && CC.categoryOf(t, data); return { ...t, name: nameOf(t), ...(c && { cat: c.name, icon: c.icon, ...(!data.categories.some((x) => x.name === t.cat && x.group === c.group) && { kind: ['income', 'spending', 'transfer'].includes(c.group) ? c.group : t.amount > 0 ? 'income' : 'spending' }) }) }; };
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23);

    const accounts = data.accounts.filter((a) => adult || kidAccount(a));
    // An archived account's transactions stay in the list; its balance doesn't
    const accountIds = new Set(CC.withArchived(data, 'account').filter((a) => adult || kidAccount(a)).map((a) => a.id));
    // A logged purchase and its charge are one: the charge, with the purchase's category unless an adult picked another
    const pairs = CC.purchases.pairs(CC.purchaseItems(data)), paired = new Map([...pairs].map(([p, c]) => [c, CC.find(data, 'transaction', p)]));
    const review = adult ? CC.toReview(data) : { possible: [], unmatched: [] }, waits = new Map([...review.possible.map((x) => [x.id, 'possible']), ...review.unmatched.map((id) => [id, 'unmatched'])]);
    const joined = (t) => { const p = paired.get(t.id), s = shown(t); return { ...s, ...(waits.has(t.id) && { review: waits.get(t.id) }), ...(p && { name: business(t) ? s.name : nameOf(p), purchase: { id: p.id, date: p.date, amount: p.amount }, ...(!t.picked && { cat: p.cat, icon: p.icon, parts: p.parts && [...p.parts.slice(0, -1), { ...p.parts.at(-1), amount: round(-t.amount - p.parts.slice(0, -1).reduce((n, x) => n + x.amount, 0)) }] }) }) }; };
    const transactions = data.transactions.filter((t) => accountIds.has(t.account) && !pairs.has(t.id)).map(joined)
      .sort((a, b) => b.date.localeCompare(a.date) || !!b.pending - !!a.pending || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)); // as views-transactions.js, X.sorted
    const bills = data.bills.filter((b) => adult || b.kids);
    const subs = data.subs.filter((s) => adult || s.kids);
    const retailers = data.businesses.filter((b) => b.retailer && (adult || b.kids)).map((b) => ({ ...b, totals: data.businessTotals[b.id] || { d7: 0, month: 0, d30: 0, year: 0 } }));

    // Bills due by the month's end and not yet paid, overdue ones included (decision 73), plus subscription
    // charges from today. A bill counts what's left to pay; a payment found already comes off the balance (decision 74).
    const { found } = CC.billPayments(data);
    // A card bill with a payment found owes nothing more this month (decision 75)
    const owed = (b) => (found[b.id] && CC.isCardBill(data, b) ? 0 : Math.round((CC.billLeft(b) - (found[b.id] || []).reduce((n, t) => n - t.amount, 0)) * 100) / 100);
    const dueThisMonth = [
      ...bills.filter((b) => !b.paid || day(b.due) > today).filter((b) => owed(b) > 0.005 && day(b.due) <= monthEnd).map((b) => ({ ...b, amount: owed(b) })),
      ...subs.filter((s) => !s.canceled && day(s.next) >= today && day(s.next) <= monthEnd),
    ].map((x) => ({ ...x, name: nameOf(x), date: x.due || x.next, overdue: x.due ? CC.daysOverdue(x, data.today) : 0 })).sort((a, b) => (a.date < b.date ? -1 : 1));
    const billsDue = round(dueThisMonth.reduce((n, x) => n + x.amount, 0));

    // Household Balance: checking accounts the adults own, kids' accounts left out (decision 49), each as
    // posted plus or minus pending, what the bank makes available (decision 66). Adults only.
    const counted = adult ? data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => person(o).adult)) : [];
    const household = adult ? round(counted.reduce((n, a) => n + CC.pending(data, a).after, 0)) : null;

    return {
      viewer, adult, person, business, nameOf, shown, accounts, transactions, review, bills, subs, retailers, dueThisMonth, billsDue, household, counted,
      leftAfterBills: adult ? round(household - billsDue) : null,
      promos: adult ? data.promos : [],
      rewards: adult ? data.rewards : [],
      jobs: adult ? data.jobs : [],
      suggestions: adult ? data.suggestions.filter((g) => [...data.bills, ...data.subs].some((x) => x.id === g.item)) : [],
      billFound: adult ? found : {},
      // Paydays reach kids as dates only (no amounts)
      paydays: data.jobs.map((j) => ({ date: j.paydays[0], owner: j.owner, amount: adult ? j.takeHome : null })),
      myAccounts: data.accounts.filter((a) => a.owners[0] === viewerId),
      // What a kid sees of a bill or subscription: no account, card or payer (decision 54)
      showPayment: adult,
    };
  };

  function round(n) { return Math.round(n * 100) / 100; }
})();
