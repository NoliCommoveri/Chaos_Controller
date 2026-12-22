// A stand-in for SimpleFIN, for tests and the dev server: hands out one access address per setup token and
// answers with the accounts it's given. Plan: docs/plan/03-money.md (SimpleFIN)
const DAY = 864e5, secs = (ms) => Math.floor(ms / 1000);
export function fakeSimplefin(now = Date.now()) {
  const f = {
    token: btoa('https://bridge.simplefin.org/simplefin/claim/ONE'), used: false, down: 0, asked: 0,
    connections: [{ conn_id: 'c1', name: 'Capital One - Jen' }, { conn_id: 'c2', name: 'Capital One - Ray' }, { conn_id: 'c3', name: 'Summit Bank' }], errlist: [],
    accounts: [
      acct('A1', 'c1', '360 Checking', 2430.17, [tx('t1', -54.2, 'KROGER 114', 1), tx('t2', 1450, 'PAYROLL MAPLE CLINIC', 3), tx('p1', -20.5, 'SHELL OIL', 0, true)]),
      acct('A2', 'c1', 'Quicksilver Card', -1243.67, [tx('t1', -88.1, 'AMAZON.COM', 2), tx('p2', -12, 'NETFLIX', 0, true)]),
      acct('A3', 'c2', '360 Checking', 1120.48, []),
      acct('A4', 'c3', 'Kids Savings', 245.67, [tx('t9', 10, 'DEPOSIT', 4)]),
      acct('A5', 'c3', 'Auto Loan', -14382.4, []),
      acct('A6', 'c3', 'Old Share', 5, []),
      acct('A7', 'c3', 'Roth IRA', 12860.1, []),
    ],
    async fetch(url, o = {}) {
      const u = new URL(url);
      if (o.method === 'POST') {
        if (f.used) return new Response('', { status: 403 });
        f.used = true;
        return new Response('https://user:pass@bridge.simplefin.org/simplefin');
      }
      f.asked++;
      if (f.down) return new Response('', { status: f.down });
      if (u.pathname !== '/simplefin/accounts' || o.headers.Authorization !== 'Basic ' + btoa('user:pass')) return new Response('', { status: 403 });
      return Response.json({ errlist: f.errlist, connections: f.connections, accounts: f.accounts });
    },
  };
  function acct(id, conn_id, name, balance, transactions) { return { id, conn_id, name, currency: 'USD', balance: String(balance), 'balance-date': secs(now), transactions }; }
  function tx(id, amount, description, daysAgo, pending) { return { id, amount: String(amount), description, posted: pending ? 0 : secs(now - daysAgo * DAY), transacted_at: secs(now - daysAgo * DAY), pending }; }
  f.tx = tx;
  return f;
}
