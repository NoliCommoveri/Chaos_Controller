/* What Transactions, an account's own list, a transaction's details and its form look like, and how the list filters,
   searches and shows more, shared by the app and the prototype so their words and order can't differ. A transaction:
   { id, date, account, name, cat, kind, amount (dollars, out negative), icon, pending }. Newest 10 first, the rest 10
   at a time behind Show More (decision 103). Each side finds the records and saves them.
   Plan: docs/plan/03-money.md ("Transactions") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, V = (CC.views ||= {}), { field, select } = V.accounts;
  const FIRST = 10;
  const X = (V.transactions = {});

  // The starting categories: name, group, icon. The app saves these (js/core/categorize.js); a test compares the two.
  X.CATS = [['Shopping', 'spending', 'cart'], ['Dining', 'spending', 'fork'], ['Gas', 'spending', 'cart'], ['Utility', 'spending', 'drop'], ['Subscription', 'spending', 'bill'],
    ['Direct Deposit', 'income', 'income'], ['Deposit', 'income', 'income'], ['Transfer', 'transfer', 'transfer'], ['Loan Payment', 'transfer', 'coins'], ['Card Payment', 'transfer', 'card'],
    ['Fees & Interest', 'fees', 'coins'], ['Other', 'other', 'coin']];
  // A bank transaction's kind follows its category's group; fees and Other, which way the money went
  X.kindFor = (group, amount) => (['income', 'spending', 'transfer'].includes(group) ? group : amount > 0 ? 'income' : 'spending');
  const KIND = { spending: 'Spending', income: 'Income', transfer: 'Move' };
  const cls = (t) => (t.kind === 'income' ? 'in' : t.kind === 'transfer' ? 'mv' : 'out');

  // Newest first; on one day, pending ones first, then by name
  X.sorted = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || !!b.pending - !!a.pending || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const row = (t) => ui.row({ icon: t.icon, title: ui.esc(t.name), sub: `${ui.date(t.date)} · ${ui.esc(t.cat)}`, amt: ui.money(t.amount, true), amtCls: cls(t), amtSub: t.pending ? 'Pending' : t.kind === 'transfer' ? 'Move' : '', act: 'tx', attrs: `data-id="${t.id}"` });

  // st: { kind, q, more }, what the screen remembers. all: sorted. empty: the icon when there are none.
  X.list = (all, st, empty = 'search') => {
    const f = st.kind || 'all', q = (st.q || '').trim().toLowerCase();
    const shown = all.filter((t) => (f === 'all' || t.kind === f) && (!q || `${t.name} ${t.cat}`.toLowerCase().includes(q)));
    if (st.moreKey !== f + '|' + q) { st.more = 0; st.moreKey = f + '|' + q; } // a new filter or search starts at the newest again
    if (!shown.length) return ui.empty(empty, 'No transactions');
    const n = FIRST + (st.more || 0), left = shown.length - Math.min(n, shown.length);
    return `<div class="rows plain">${shown.slice(0, n).map(row).join('')}</div>
      ${left ? `<button class="btn s w tap" type="button" id="moreTx" data-more>${ui.ic('chev', 'dn')}Show ${Math.min(10, left)} More</button>` : ''}`;
  };
  // onOpen gets the id tapped
  X.bindList = (el, all, st, onOpen, empty) => {
    el.querySelector('[data-more]')?.addEventListener('click', () => {
      const before = el.querySelectorAll('.row').length;
      st.more = (st.more || 0) + 10; el.innerHTML = X.list(all, st, empty); X.bindList(el, all, st, onOpen, empty);
      // With nothing left to show, the button goes; focus moves to the first transaction it added
      (el.querySelector('#moreTx') || el.querySelectorAll('.row')[before])?.focus({ preventScroll: true });
    });
    el.querySelectorAll('[data-act=tx]').forEach((b) => b.addEventListener('click', () => onOpen(b.dataset.id)));
  };
  X.screen = (all, st) => `<label class="search">${ui.ic('search')}<input id="txq" type="search" placeholder="Search transactions..." value="${ui.esc(st.q || '')}" aria-label="Search transactions"></label>
    ${ui.chips('kind', [['all', 'All'], ['income', 'Income'], ['spending', 'Spending'], ['transfer', 'Transfers']], st.kind || 'all')}
    <div id="txlist">${X.list(all, st)}</div>`;
  X.bindScreen = (m, all, st, onOpen) => {
    const box = m.querySelector('#txlist');
    m.querySelector('#txq').addEventListener('input', (e) => { st.q = e.target.value; box.innerHTML = X.list(all, st); X.bindList(box, all, st, onOpen); });
    X.bindList(box, all, st, onOpen);
  };
  // In an account's pop-up; loans and retirement have none
  X.has = (a) => !['retirement', 'loan'].includes(a.kind);
  X.under = (a, all, st) => `${ui.sec('Transactions')}<div data-txs>${X.list(all, st, a.kind === 'cash' ? 'cash' : 'transfer')}</div>`;
  X.bindUnder = (body, a, all, st, onOpen) => { const el = body.querySelector('[data-txs]'); if (el) X.bindList(el, all, st, onOpen, a.kind === 'cash' ? 'cash' : 'transfer'); };

  // account: as named in a list, "Checking · Jen's Account"; more: rows after Status
  X.detail = (t, account, more = '') => `<div class="card pad" style="text-align:center"><div class="amt ${cls(t)}" style="font:700 32px var(--font-display)">${ui.money(t.amount, true)}</div><div class="muted">${ui.dateY(t.date)}</div></div>
    <div class="card pad"><dl class="kv">
      <div><dt>Account</dt><dd>${ui.esc(account)}</dd></div>
      <div><dt>Category</dt><dd>${ui.esc(t.cat)}</dd></div>
      <div><dt>Kind</dt><dd>${KIND[t.kind]}</dd></div>
      <div><dt>Status</dt><dd>${t.pending ? 'Pending' : 'Posted'}</dd></div>${more}
    </dl></div>`;

  // ---------- the form ----------
  // A bank transaction takes only a category. cats: [[value, name]]; cat: the value it has
  X.category = (cats, cat) => select('txCat', 'Category', cats, cat);
  // One typed in, new or changed. accts: accounts it may be on, in order; person(id) names their owners
  X.fields = ({ t, accts, person, cats, cat, today }) => {
    const kind = t?.kind || 'spending', first = t?.account || (accts.find((a) => a.kind === 'cash') || accts[0]).id;
    return `${field('txName', 'Name', t?.name)}
      <div class="field"><span>Kind</span>${ui.chips('txKind', Object.entries(KIND), kind)}</div>
      <div class="fields" id="txDirBox"${kind === 'transfer' ? '' : ' hidden'}>${select('txDir', 'Direction', [['in', 'Into the account'], ['out', 'Out of the account']], t && t.amount < 0 ? 'out' : 'in')}</div>
      ${field('txAmt', 'Amount', t ? Math.abs(t.amount).toFixed(2) : '', 'type="text" inputmode="decimal"')}
      ${field('txDate', 'Date', t?.date || today, 'type="date"')}
      ${select('txAcct', 'Account', accts.map((a) => [a.id, `${a.name} · ${V.accounts.label(person, a)}`]), first)}
      ${X.category(cats, cat)}`;
  };
  X.bindFields = (body) => {
    const chips = [...body.querySelectorAll('[data-chip=txKind]')];
    chips.forEach((b) => b.addEventListener('click', () => {
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      body.querySelector('#txDirBox').hidden = b.dataset.v !== 'transfer';
    }));
  };
  // What was filled in: { error } or { value: { name, kind, amount, date, account, category } }
  X.read = (body) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), kind = body.querySelector('[data-chip=txKind][aria-pressed=true]').dataset.v;
    const amt = Math.round(parseFloat(val('txAmt').replace(/[$,]/g, '')) * 100) / 100;
    if (!val('txName')) return { error: 'Name is required' };
    if (!(amt > 0)) return { error: 'Amount is required' };
    if (!val('txDate')) return { error: 'Date is required' };
    const out = kind === 'spending' || (kind === 'transfer' && val('txDir') === 'out');
    return { value: { name: val('txName'), kind, amount: out ? -amt : amt, date: val('txDate'), account: val('txAcct'), category: val('txCat') } };
  };
})();
