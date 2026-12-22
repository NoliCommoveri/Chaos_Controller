/* Bill payments: days overdue, payments in parts, and finding payments the way Lifehack finds them
   (decisions 71-75). A loan or card bill names the card or loan account it pays (`toAccount`). A bill keeps the name its charge has on each account's bank statement
   (`statements`, by account), so a part paid from any account is picked up whatever its amount.
   Looked for on bills due within the week, from 10 days before the due date (and after the last
   time it was paid in full) to today; each charge counts once.
   - A payment on the bill's card or loan account (money in that the lender calls a payment) is recorded by
     itself, from the account the same money left when that shows (decision 75).
   - Money out of a family account with that account's statement name, or the usual account's charge for
     exactly what's left (never a move between the family's own accounts), is "Payment found" until an adult taps Mark Paid. The same money seen leaving
     checking and then landing on the loan account counts once.
   A bill is paid when its parts add up to its amount; until then it shows what's left and stays due. A card
   bill is paid by any payment, whatever the amount (decision 75).
   Tested in tests/prototype.test.js. Plan: docs/plan/03-money.md ("Bills and subscriptions") */
(() => {
  const CC = (globalThis.CC ||= {});
  const PAY = /PAYMENT|PYMT|\bPMT\b|THANK ?YOU|AUTO ?PAY/i;
  const NOT_PAY = /REFUND|RETURN|REVERSAL|ADJUSTMENT|INTEREST|\bFEE\b/i;
  const SAME_MONEY_DAYS = 4;
  const round = (n) => Math.round(n * 100) / 100;
  const squash = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const nameIn = (name, line) => squash(name).length >= 3 && String(name).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean).every((w) => squash(line).includes(w));
  // The phone's own calendar date, never UTC (decision 90)
  const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return local(d); };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);

  CC.nextDue = (b) => { const d = new Date(b.due + 'T12:00'); if (b.repeat === 'Yearly') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); return local(d); };
  // Days an unpaid bill is past its due date; 0 when it isn't (decision 73)
  CC.daysOverdue = (b, today) => (b.paid && b.due > today ? 0 : Math.max(0, daysBetween(b.due, today)));
  CC.billPaidSoFar = (b) => round((b.parts || []).reduce((n, p) => n + p.amount, 0));
  CC.billLeft = (b) => round(b.amount - CC.billPaidSoFar(b));
  CC.isCardBill = (data, b) => !!b.toAccount && CC.find(data, 'account', b.toAccount)?.kind === 'card';

  // A part paid: { date, amount, account, tx, fromTx }. Paid in full (or any payment, on a card) moves the
  // parts to History and the bill to its next due date.
  CC.recordPart = (data, b, part) => {
    (b.parts ||= []).push(part);
    for (const id of [part.tx, part.fromTx]) if (id) (b.usedTx ||= []).push(id);
    if (CC.billLeft(b) > 0.005 && !CC.isCardBill(data, b)) return false;
    b.paid = b.parts[b.parts.length - 1].date;
    (b.history ||= []).unshift(...[...b.parts].reverse().map((p) => [p.date, p.amount, p.account]));
    b.parts = [];
    b.due = CC.nextDue(b);
    return true;
  };

  CC.billPayments = (data) => {
    const used = new Set(data.bills.flatMap((b) => b.usedTx || []));
    const adultAcct = new Set(CC.withArchived(data, 'account').filter((a) => a.kind !== 'loan' && a.kind !== 'retirement' && a.owners.every((o) => CC.find(data, 'person', o).adult)).map((a) => a.id));
    const auto = [], found = {};
    const open = data.bills.filter((b) => !(b.paid && b.due > data.today) && b.due <= addDays(data.today, 7)).sort((x, y) => (x.due < y.due ? -1 : 1));
    for (const b of open) {
      const from = [addDays(b.due, -10), b.paid ? addDays(b.paid, 1) : ''].sort().pop();
      const inWindow = (t) => !used.has(t.id) && t.date >= from && t.date <= data.today;
      // The same money leaving a family account up to 4 days before it lands (t: money out, l: money in)
      const sameMoney = (t, l) => Math.abs(l.amount + t.amount) < 0.01 && daysBetween(t.date, l.date) >= 0 && daysBetween(t.date, l.date) <= SAME_MONEY_DAYS;
      const own = b.toAccount ? data.transactions.filter((t) => inWindow(t) && t.account === b.toAccount && t.amount > 0 && PAY.test(t.name) && !NOT_PAY.test(t.name)) : [];
      for (const t of own) {
        used.add(t.id);
        const from = data.transactions.find((o) => inWindow(o) && adultAcct.has(o.account) && o.account !== b.toAccount && o.amount < 0 && sameMoney(o, t));
        if (from) used.add(from.id);
        auto.push({ bill: b, tx: t, from });
      }
      // Money seen landing on the card or loan account, recorded or just found
      const landed = [...own, ...data.transactions.filter((t) => (b.usedTx || []).includes(t.id) && t.account === b.toAccount)];
      const left = round(CC.billLeft(b) - own.reduce((n, t) => n + t.amount, 0));
      const names = b.statements || {};
      const outs = data.transactions.filter((t) => inWindow(t) && adultAcct.has(t.account) && t.account !== b.toAccount && t.amount < 0 && !landed.some((l) => sameMoney(t, l))
        && (nameIn(names[t.account], t.name) || (t.account === b.account && t.cat !== 'Transfer' && Math.abs(-t.amount - left) < 0.01)));
      outs.forEach((t) => used.add(t.id));
      if (outs.length) found[b.id] = outs;
    }
    return { auto, found };
  };

  // A payment on a card's or loan's own account is recorded on its bill when the data loads (decisions 72, 75),
  // as coming from the account the money left when that shows
  CC.applyBillPayments = (data) => {
    for (const { bill, tx, from } of CC.billPayments(data).auto) {
      if (!(bill.paid && bill.due > data.today)) CC.recordPart(data, bill, { date: tx.date, amount: tx.amount, account: from ? from.account : tx.account, tx: tx.id, fromTx: from && from.id });
    }
  };
  // Every past payment names the account it was paid from, so changing the bill's account never changes them (decision 149)
  CC.nameHistory = (data) => data.bills.forEach((b) => (b.history || []).forEach((h) => { h[2] ||= b.account; }));
  if (CC.data) { CC.nameHistory(CC.data); CC.applyBillPayments(CC.data); }
})();
