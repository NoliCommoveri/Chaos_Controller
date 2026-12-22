/* Transactions: search, All / Income / Spending / Transfers, a plain list as in the concept, the newest 10 first and the rest 10 at a time behind Show More (decision 103), signed amounts (transfers between your own
   accounts are moves, not spending), and a detail sheet with what each one is matched to and, for a
   retailer's or place's charge, Online or In Store, which adults can change (decision 111).
   Transactions entered by hand, such as cash, are added, edited, archived and deleted here; a bank transaction's
   category can be changed. A kid adds and changes their own on accounts they own (decision 140).
   Kids see only kids' accounts' transactions. Plan: docs/plan/03-money.md ("Transactions") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;

  const WHERE = { online: 'Online', store: 'In Store' };
  const FIRST = 10; // newest first; the rest 10 at a time behind Show More

  CC.txRow = (t, c) => {
    const cls = t.kind === 'income' ? 'in' : t.kind === 'transfer' ? 'mv' : 'out';
    return ui.row({ icon: t.icon, title: ui.esc(t.name), sub: `${ui.date(t.date)} · ${ui.esc(t.cat)}`, amt: ui.money(t.amount, true), amtCls: cls, amtSub: t.pending ? 'Pending' : t.kind === 'transfer' ? 'Move' : '', act: 'tx', attrs: `data-id="${t.id}"` });
  };

  const CATS = [['Shopping', 'cart'], ['Dining', 'fork'], ['Gas', 'cart'], ['Utility', 'drop'], ['Subscription', 'bill'], ['Direct Deposit', 'income'], ['Deposit', 'income'], ['Transfer', 'transfer'], ['Loan Payment', 'coins'], ['Card Payment', 'card'], ['Other', 'coin']];
  const ownAccts = (c) => (c.v.adult ? c.v.accounts : c.v.accounts.filter((a) => a.owners.includes(c.v.viewer.id)));
  // Adults change any; a kid changes ones a kid typed, on accounts they own
  const canChange = (c, t) => c.v.adult || (!!t.typed && !c.v.person(t.by).adult && ownAccts(c).some((a) => a.id === t.account));

  // Adding a transaction by hand, or changing t. A bank transaction only takes a category.
  function form(c, t) {
    const F = CC.form, R = CC.records, { data } = c;
    const catOpts = [...CATS.map(([n]) => n), ...(t && !CATS.some(([n]) => n === t.cat) ? [t.cat] : [])];
    const iconFor = (cat) => (t && t.cat === cat ? t.icon : CATS.find(([n]) => n === cat)[1]);
    if (t && !t.typed) {
      c.app.sheet(`Edit ${ui.esc(t.name)}`, `${F.select('txCat', 'Category', catOpts, t.cat)}<button class="btn p w tap" type="button" data-save>Save</button>`, (body) => body.querySelector('[data-save]').addEventListener('click', () => {
        const cat = body.querySelector('#txCat').value;
        F.change(c, t, { cat, icon: iconFor(cat) });
      }));
      return;
    }
    const accts = ownAccts(c).filter((a) => a.kind !== 'retirement' && a.kind !== 'loan');
    const first = t?.account || (accts.find((a) => a.kind === 'cash') || accts[0]).id;
    const kind = t?.kind || 'spending', item = t && { kind: 'transaction', rec: t };
    c.app.sheet(t ? `Edit ${ui.esc(t.name)}` : 'Add Transaction', `${F.text('txName', 'Name', t?.name)}
      <div class="field"><span>Kind</span>${ui.chips('txKind', [['spending', 'Spending'], ['income', 'Income'], ['transfer', 'Move']], kind)}</div>
      <div class="fields" id="txDirBox"${kind === 'transfer' ? '' : ' hidden'}>${F.select('txDir', 'Direction', [['in', 'Into the account'], ['out', 'Out of the account']], t && t.amount < 0 ? 'out' : 'in')}</div>
      ${F.money('txAmt', 'Amount', t && Math.abs(t.amount))}
      ${F.date('txDate', 'Date', t?.date || data.today)}
      ${F.select('txAcct', 'Account', accts.map((a) => [a.id, `${a.name} · ${CC.accountLabel(c.v, a)}`]), first)}
      ${F.select('txCat', 'Category', catOpts, t?.cat)}
      ${F.save(item, c, 'Add Transaction')}`, (body) => {
      F.press(body, 'txKind');
      body.querySelectorAll('[data-chip=txKind]').forEach((b) => b.addEventListener('click', () => { body.querySelector('#txDirBox').hidden = b.dataset.v !== 'transfer'; }));
      F.bindSave(body, c, item, (val) => {
        const k = F.pressed(body, 'txKind'), amt = F.num(val('txAmt'));
        if (!val('txName')) return 'Name is required';
        if (!(amt > 0)) return 'Amount is required';
        if (!val('txDate')) return 'Date is required';
        const out = k === 'spending' || (k === 'transfer' && val('txDir') === 'out');
        const n = { name: val('txName'), kind: k, amount: out ? -amt : amt, date: val('txDate'), account: val('txAcct'), cat: val('txCat'), icon: iconFor(val('txCat')) };
        // A cash account's balance follows what's typed on it
        const move = (x, sign) => R.cash(data, { kind: 'transaction', rec: x }, sign);
        if (t) {
          const was = { ...t };
          move(was, -1); move(n, 1);
          F.change(c, t, n, 'Saved', () => { move(n, -1); move(was, 1); });
        } else {
          const x = { id: 't' + Date.now(), ...n, typed: true, by: c.v.viewer.id };
          move(x, 1);
          F.add(c, data.transactions, x, 'Transaction added', () => move(x, -1));
        }
      });
    });
  }

  function detail(c, t) {
    const a = CC.find(c.data, 'account', t.account);
    return `<div class="card pad" style="text-align:center"><div class="amt ${t.kind === 'income' ? 'in' : t.kind === 'transfer' ? 'mv' : 'out'}" style="font:700 32px var(--font-display)">${ui.money(t.amount, true)}</div><div class="muted">${ui.dateY(t.date)}</div></div>
      <div class="card pad"><dl class="kv">
        <div><dt>Account</dt><dd>${ui.esc(a.name)} · ${CC.accountLabel(c.v, a)}</dd></div>
        <div><dt>Category</dt><dd>${ui.esc(t.cat)}</dd></div>
        <div><dt>Kind</dt><dd>${t.kind === 'transfer' ? 'Move' : t.kind === 'income' ? 'Income' : 'Spending'}</dd></div>
        <div><dt>Status</dt><dd>${t.pending ? 'Pending' : 'Posted'}</dd></div>
        ${t.match ? `<div><dt>Matched to</dt><dd>${ui.esc(t.match)}</dd></div>` : ''}
        ${t.where && !c.v.adult ? `<div><dt>Where</dt><dd>${WHERE[t.where]}</dd></div>` : ''}
      </dl></div>
      ${t.where && c.v.adult ? `<div class="field"><span>Where</span>${ui.chips('txWhere', Object.entries(WHERE), t.where)}</div>` : ''}`;
  }

  function list(c) {
    const { v, st } = c;
    const f = st.kind || 'all';
    const q = (st.q || '').trim().toLowerCase();
    const shown = v.transactions.filter((t) => (f === 'all' || t.kind === f) && (!q || (t.name + ' ' + t.cat).toLowerCase().includes(q)));
    if (st.moreKey !== f + '|' + q) { st.more = 0; st.moreKey = f + '|' + q; } // a new filter or search starts at the newest again
    if (!shown.length) return ui.empty('search', 'No transactions');
    const n = FIRST + (st.more || 0), left = shown.length - Math.min(n, shown.length);
    return `<div class="rows plain">${shown.slice(0, n).map((t) => CC.txRow(t, c)).join('')}</div>
      ${left ? `<button class="btn s w tap" type="button" id="moreTx" data-more>${ui.ic('chev', 'dn')}Show ${Math.min(10, left)} More</button>` : ''}`;
  }

  function bindRows(el, c) {
    el.querySelector('[data-more]')?.addEventListener('click', () => {
      const before = el.querySelectorAll('.row').length;
      c.st.more = (c.st.more || 0) + 10; el.innerHTML = list(c); bindRows(el, c);
      // With nothing left to show, the button goes; focus moves to the first transaction it added
      (el.querySelector('#moreTx') || el.querySelectorAll('.row')[before])?.focus({ preventScroll: true });
    });
    el.querySelectorAll('[data-act=tx]').forEach((b) => b.addEventListener('click', () => {
      const t = c.data.transactions.find((x) => x.id === b.dataset.id);
      c.app.sheet(ui.esc(t.name), detail(c, t), (body) => body.querySelectorAll('[data-chip=txWhere]').forEach((x) => x.addEventListener('click', () => {
        const before = t.where; t.where = x.dataset.v;
        body.querySelectorAll('[data-chip=txWhere]').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
        c.app.toast(`Marked ${WHERE[t.where].toLowerCase()}`, () => { t.where = before; });
      })), canChange(c, t) ? () => form(c, t) : null);
    }));
  }
  CC.bindTxRows = bindRows;

  CC.pages.transactions = {
    tab: 'money',
    back: 'money',
    title: 'Transactions',
    right: (c) => (ownAccts(c).length ? `<button class="ib tap" type="button" id="addTx" aria-label="Add transaction">${ui.ic('plus')}</button>` : '<span></span>'),
    render(c) {
      const { st } = c;
      return `<label class="search">${ui.ic('search')}<input id="txq" type="search" placeholder="Search transactions..." value="${ui.esc(st.q || '')}" aria-label="Search transactions"></label>
        ${ui.chips('kind', [['all', 'All'], ['income', 'Income'], ['spending', 'Spending'], ['transfer', 'Transfers']], st.kind || 'all')}
        <div id="txlist">${list(c)}</div>`;
    },
    bind(m, c) {
      const box = m.querySelector('#txlist');
      m.querySelector('#txq').addEventListener('input', (e) => { c.st.q = e.target.value; box.innerHTML = list(c); bindRows(box, c); });
      bindRows(box, c);
      document.getElementById('addTx')?.addEventListener('click', () => form(c));
    },
  };
})();
