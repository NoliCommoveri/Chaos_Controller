/* Who sees what, and the totals each screen shows, for the viewer chosen in the prototype.
   Adults see everything; kids see only kids' accounts, items marked Kids can see, and never an adult
   account's balance, transactions, pay or promotions. Household Balance includes pending charges. Bill
   payments are worked out in bill-pay.js. Tested in tests/prototype.test.js.
   Plan: docs/plan/03-money.md, docs/plan/04-family.md ("What kids see"), CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});

  // A record by its id, archived and deleted ones included, so a past record still names what it points at
  // (decision 149). Lists and totals read the lists themselves, which hold only what's in use (js/records.js).
  const LISTS = { account: 'accounts', person: 'people', job: 'jobs', bill: 'bills', sub: 'subs', retailer: 'retailers', transaction: 'transactions', category: 'categories',
    provider: 'providers', place: 'places', meal: 'meals', chore: 'chores', logType: 'activities' };
  CC.find = (data, kind, id) => data[LISTS[kind]].find((x) => x.id === id) || [...(data.removed || []), ...(data.gone || [])].find((e) => e.kind === kind && e.rec.id === id)?.rec;
  // In use plus archived, never deleted
  CC.withArchived = (data, kind) => [...data[LISTS[kind]], ...(data.removed || []).filter((e) => e.kind === kind && e.state === 'archived').map((e) => e.rec)];

  // Pending for one account, from its pending transactions: deposits add, charges subtract (decision 66).
  // On a card, balances are amounts owed, so a pending charge adds to what's owed and a credit takes away.
  // netted: the bank's balance already has pending charges in it (decision 177), so `bank` is what it was before them.
  CC.pending = (data, a) => {
    const tx = data.transactions.filter((t) => t.account === a.id && t.pending);
    const ins = round(tx.filter((t) => t.amount > 0).reduce((n, t) => n + t.amount, 0));
    const outs = round(tx.filter((t) => t.amount < 0).reduce((n, t) => n - t.amount, 0));
    const net = a.kind === 'card' ? round(outs - ins) : round(ins - outs);
    const bank = a.netted ? round(a.bank + (a.kind === 'card' ? -outs : outs)) : a.bank;
    return { bank, ins, outs, net, after: round(bank + net) };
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
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23);

    const accounts = data.accounts.filter((a) => adult || kidAccount(a));
    // An archived account's transactions stay in the list; its balance doesn't
    const accountIds = new Set(CC.withArchived(data, 'account').filter((a) => adult || kidAccount(a)).map((a) => a.id));
    const transactions = data.transactions.filter((t) => accountIds.has(t.account))
      .sort((a, b) => b.date.localeCompare(a.date) || !!b.pending - !!a.pending || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)); // as views-transactions.js, X.sorted
    const bills = data.bills.filter((b) => adult || b.kids);
    const subs = data.subs.filter((s) => adult || s.kids);
    const retailers = data.retailers.filter((r) => adult || r.kids);

    // Bills due by the month's end and not yet paid, overdue ones included (decision 73), plus subscription
    // charges from today. A bill counts what's left to pay; a payment found already comes off the balance (decision 74).
    const { found } = CC.billPayments(data);
    // A card bill with a payment found owes nothing more this month (decision 75)
    const owed = (b) => (found[b.id] && CC.isCardBill(data, b) ? 0 : Math.round((CC.billLeft(b) - (found[b.id] || []).reduce((n, t) => n - t.amount, 0)) * 100) / 100);
    const dueThisMonth = [
      ...bills.filter((b) => !b.paid || day(b.due) > today).filter((b) => owed(b) > 0.005 && day(b.due) <= monthEnd).map((b) => ({ ...b, amount: owed(b) })),
      ...subs.filter((s) => !s.canceled && day(s.next) >= today && day(s.next) <= monthEnd),
    ].map((x) => ({ ...x, date: x.due || x.next, overdue: x.due ? CC.daysOverdue(x, data.today) : 0 })).sort((a, b) => (a.date < b.date ? -1 : 1));
    const billsDue = round(dueThisMonth.reduce((n, x) => n + x.amount, 0));

    // Household Balance: checking accounts the adults own, kids' accounts left out (decision 49), each as
    // posted plus or minus pending, what the bank makes available (decision 66). Adults only.
    const counted = adult ? data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => person(o).adult)) : [];
    const household = adult ? round(counted.reduce((n, a) => n + CC.pending(data, a).after, 0)) : null;

    return {
      viewer, adult, person, accounts, transactions, bills, subs, retailers, dueThisMonth, billsDue, household, counted,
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
