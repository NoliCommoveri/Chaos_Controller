/* Who sees what, and the totals each screen shows, for the viewer chosen in the prototype.
   Adults see everything; kids see only kids' accounts, items marked Kids can see, and never an adult
   account's balance, transactions, pay or promotions. Household Balance includes pending charges. Bill
   payments are found the way Lifehack finds them. Tested in tests/prototype.test.js.
   Plan: docs/plan/03-money.md, docs/plan/04-family.md ("What kids see"), CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});

  // Pending for one account, from its pending transactions: deposits add, charges subtract (decision 66).
  // On a card, balances are amounts owed, so a pending charge adds to what's owed and a credit takes away.
  CC.pending = (data, a) => {
    const tx = data.transactions.filter((t) => t.account === a.id && t.pending);
    const ins = round(tx.filter((t) => t.amount > 0).reduce((n, t) => n + t.amount, 0));
    const outs = round(tx.filter((t) => t.amount < 0).reduce((n, t) => n - t.amount, 0));
    const net = a.kind === 'card' ? round(outs - ins) : round(ins - outs);
    return { ins, outs, net, after: round(a.bank + net) };
  };

  // Payments against bills due within the week, the way Lifehack finds them (decisions 71-72). Looked for
  // from 10 days before the due date (and after the last payment) to today; each charge counts once.
  // - A payment on the bill's loan account (money in that the lender calls a payment) marks it paid by itself.
  // - Otherwise, money out of the account that pays it, with the bill's statement name or its exact amount,
  //   is "Payment found" until an adult taps Mark Paid.
  const PAY = /PAYMENT|PYMT|\bPMT\b|THANK ?YOU|AUTO ?PAY/i;
  const NOT_PAY = /REFUND|RETURN|REVERSAL|ADJUSTMENT|INTEREST|\bFEE\b/i;
  const squash = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const nameIn = (name, line) => squash(name).length >= 3 && String(name).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean).every((w) => squash(line).includes(w));
  const addDays = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  // Days an unpaid bill is past its due date; 0 when it isn't (decision 73)
  CC.daysOverdue = (b, today) => (b.paid && b.due > today ? 0 : Math.max(0, Math.round((new Date(today + 'T12:00') - new Date(b.due + 'T12:00')) / 864e5)));
  CC.nextDue = (b) => { const d = new Date(b.due + 'T12:00'); if (b.repeat === 'Yearly') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return d.toISOString().slice(0, 10); };
  CC.billPayments = (data) => {
    const used = new Set(data.bills.map((b) => b.paidTx).filter(Boolean)), paid = [], found = {};
    const open = data.bills.filter((b) => !(b.paid && b.due > data.today) && b.due <= addDays(data.today, 7)).sort((x, y) => (x.due < y.due ? -1 : 1));
    for (const b of open) {
      const from = [addDays(b.due, -10), b.paid ? addDays(b.paid, 1) : ''].sort().pop();
      const inWindow = (t) => !used.has(t.id) && t.date >= from && t.date <= data.today;
      const own = b.loan && data.transactions.find((t) => inWindow(t) && t.account === b.loan && t.amount > 0 && PAY.test(t.name) && !NOT_PAY.test(t.name));
      if (own) { used.add(own.id); paid.push({ bill: b, tx: own }); continue; }
      const out = data.transactions.find((t) => inWindow(t) && t.account === b.account && t.amount < 0 && (nameIn(b.statement, t.name) || Math.abs(-t.amount - b.amount) < 0.01));
      if (out) { used.add(out.id); found[b.id] = out; }
    }
    return { paid, found };
  };
  // A payment on the loan's own account is kept on the bill when the data loads
  CC.applyBillPayments = (data) => {
    for (const { bill, tx } of CC.billPayments(data).paid) {
      bill.paid = tx.date; bill.paidTx = tx.id; bill.due = CC.nextDue(bill);
      (bill.history ||= []).unshift([tx.date, tx.amount]);
    }
  };

  CC.view = (data, viewerId) => {
    const person = (id) => data.people.find((p) => p.id === id);
    const viewer = person(viewerId);
    const adult = !!viewer.adult;
    const isKid = (id) => !person(id).adult;
    const kidAccount = (a) => a.owners.some(isKid);
    const day = (s) => new Date(s + 'T12:00');
    const today = day(data.today);
    const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23);

    const accounts = data.accounts.filter((a) => adult || kidAccount(a));
    const accountIds = new Set(accounts.map((a) => a.id));
    const transactions = data.transactions.filter((t) => accountIds.has(t.account)).sort((a, b) => (a.date < b.date ? 1 : -1));
    const bills = data.bills.filter((b) => adult || b.kids);
    const subs = data.subs.filter((s) => adult || s.kids);
    const retailers = data.retailers.filter((r) => adult || r.kids);

    // Bills due by the month's end and not yet paid, overdue ones included (decision 73), plus subscription
    // charges from today. A bill whose payment was found is left out: the charge already comes off the balance.
    const { found } = CC.billPayments(data);
    const dueThisMonth = [
      ...bills.filter((b) => !b.paid || day(b.due) > today).filter((b) => !found[b.id] && day(b.due) <= monthEnd),
      ...subs.filter((s) => !s.canceled && day(s.next) >= today && day(s.next) <= monthEnd),
    ].map((x) => ({ ...x, date: x.due || x.next, overdue: x.due ? CC.daysOverdue(x, data.today) : 0 })).sort((a, b) => (a.date < b.date ? -1 : 1));
    const billsDue = round(dueThisMonth.reduce((n, x) => n + x.amount, 0));

    // Household Balance: checking accounts the adults own, kids' accounts left out (decision 49), each as
    // posted plus or minus pending, what the bank makes available (decision 66). Adults only.
    const household = adult
      ? round(data.accounts.filter((a) => a.kind === 'checking' && a.owners.every((o) => person(o).adult)).reduce((n, a) => n + CC.pending(data, a).after, 0))
      : null;

    return {
      viewer, adult, person, accounts, transactions, bills, subs, retailers, dueThisMonth, billsDue, household,
      leftAfterBills: adult ? round(household - billsDue) : null,
      promos: adult ? data.promos : [],
      rewards: adult ? data.rewards : [],
      jobs: adult ? data.jobs : [],
      suggestions: adult ? data.suggestions : [],
      billFound: adult ? found : {},
      // Paydays reach kids as dates only (no amounts)
      paydays: data.jobs.map((j) => ({ date: j.paydays[0], owner: j.owner, amount: adult ? j.takeHome : null })),
      myAccounts: data.accounts.filter((a) => a.owners[0] === viewerId),
      // What a kid sees of a bill or subscription: no account, card or payer (decision 54)
      showPayment: adult,
    };
  };

  function round(n) { return Math.round(n * 100) / 100; }
  if (CC.data) CC.applyBillPayments(CC.data);
})();
