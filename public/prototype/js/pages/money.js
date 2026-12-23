/* Money tab: Bills due this month hero (adults add Left after bills) and a tile per money screen.
   Kids get only the screens they may see: no promotions, no jobs and pay. Plan: docs/plan/03-money.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;

  CC.pages.money = {
    tab: 'money',
    title: 'Money',
    render(c) {
      const { v } = c;
      const next = v.dueThisMonth.find((x) => !x.overdue);
      const r7 = v.retailers.reduce((n, r) => n + r.totals.d7, 0);
      const live = v.promos.filter((p) => p.status === 'progress').length;
      const payday = [...v.jobs].map((j) => j.paydays[0]).sort()[0];
      const tiles = [
        ['accounts', v.adult ? 'bank' : 'piggy', 'Accounts', `(${v.accounts.length})`],
        ['transactions', 'transfer', 'Transactions', `(${v.transactions.length})`],
        ['bills', 'bill', 'Bills & Subscriptions', `(${v.bills.length + v.subs.filter((s) => !s.canceled).length})`],
        ['retailers', 'store', 'Retailer Totals', `${ui.money(r7)} · 7 days`],
        ...(v.adult ? [
          ['businesses', 'cart', 'Businesses', `(${c.data.businesses.length})`],
          ['promotions', 'promo', 'Bank Promotions', `${live} in progress`],
          ['jobs', 'briefcase', 'Jobs & Pay', `Payday ${ui.date(payday)}`],
        ] : []),
      ];
      return `<a class="hero tap" href="#bills" style="text-decoration:none">
          <div class="lbl">Bills due this month</div>
          <div class="num">${ui.money(v.billsDue)}</div>
          <div class="sub">${v.dueThisMonth.length} bills${next ? ` · next ${ui.date(next.date)}` : ''}</div>
          ${v.adult ? `<div class="split"><span>Household Balance<br><b>${ui.money(v.household)}</b></span><span style="text-align:right">Left after bills<br><b>${ui.money(v.leftAfterBills)}</b></span></div>` : ''}
        </a>
        <div class="tiles">${tiles.map(([h, i, l, s]) => `<a class="tile2 tap" href="#${h}">${ui.ic(i)}${l}<span>${s}</span></a>`).join('')}</div>`;
    },
  };
})();
