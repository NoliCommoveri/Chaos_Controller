/* What leads Home, shared by the app and the prototype: Household Balance for an adult, a kid's own card for a kid.
   Plan: docs/plan/03-money.md ("Accounts, owners and balances"), decisions 49, 50, 66 */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, H = ((CC.views ||= {}).home = {});
  const DAYS = 30;
  const round = (n) => Math.round(n * 100) / 100 || 0;
  const back = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) - n * 864e5).toISOString().slice(0, 10);

  // The month's change and each day's closing balance for the past 30 days, worked back from today's balance through
  // the transactions. accounts: those that count, with `after`; txs: { account, date, amount, typed, logged }, in dollars
  H.past = (accounts, txs, today) => {
    const ids = new Set(accounts.map((a) => a.id)), by = new Map();
    const balance = round(accounts.reduce((n, a) => n + a.after, 0));
    let change = 0;
    for (const t of txs) {
      if ((t.typed && !t.logged) || !ids.has(t.account)) continue;
      const day = t.date > today ? today : t.date; // it's in today's balance already
      by.set(day, (by.get(day) ?? 0) + t.amount);
      if (day.slice(0, 7) === today.slice(0, 7)) change += t.amount;
    }
    const trend = [balance];
    for (let i = 0; i < DAYS; i++) trend.unshift(round(trend[0] - (by.get(back(today, i)) ?? 0)));
    return { balance, change: round(change), trend };
  };
  H.balance = ({ balance, change, trend }) => `<a class="hero tap" href="#accounts" style="text-decoration:none"><div class="ttl">Household Balance</div><div class="num" style="text-align:center">${ui.money(balance)}</div><div class="sub" style="text-align:center">${change ? `<span class="${change > 0 ? 'up">↑' : 'down">↓'} ${ui.money(change, true)}</span>` : ui.money(0)} this month</div>${ui.spark(trend)}</a>`;
  // accounts: the ones listed under this kid first
  H.kid = (p, accounts) => `<div class="hero"><div class="kidcard">${ui.av(p, 'big')}<div class="nm">${ui.esc(p.name)}</div><div class="sub">Savings <b style="color:var(--on-hero);font-variant-numeric:tabular-nums">${ui.money(round(accounts.reduce((n, a) => n + a.after, 0)))}</b></div></div></div>`;
})();
