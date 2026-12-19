/* Transactions: search, All / Income / Spending / Transfers, a plain list as in the concept, the newest 10 first and the rest 10 at a time behind Show More (decision 103), signed amounts (transfers between your own
   accounts are moves, not spending), and a detail sheet with what each one is matched to and, for a
   retailer's or place's charge, Online or In Store, which adults can change (decision 111).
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

  function detail(c, t) {
    const a = c.data.accounts.find((x) => x.id === t.account);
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
      })));
    }));
  }
  CC.bindTxRows = bindRows;

  CC.pages.transactions = {
    tab: 'money',
    back: 'money',
    title: 'Transactions',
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
    },
  };
})();
