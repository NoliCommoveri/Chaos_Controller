/* Transactions: search, All / Income / Spending / Transfers, a plain list as in the concept, signed amounts (transfers between your own
   accounts are moves, not spending), and a detail sheet with what each one is matched to.
   Kids see only kids' accounts' transactions. Plan: docs/plan/03-money.md ("Transactions") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;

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
      </dl></div>`;
  }

  function list(c) {
    const { v, st } = c;
    const f = st.kind || 'all';
    const q = (st.q || '').trim().toLowerCase();
    const shown = v.transactions.filter((t) => (f === 'all' || t.kind === f) && (!q || (t.name + ' ' + t.cat).toLowerCase().includes(q)));
    return shown.length ? shown.map((t) => CC.txRow(t, c)).join('') : ui.empty('search', 'No transactions');
  }

  function bindRows(el, c) {
    el.querySelectorAll('[data-act=tx]').forEach((b) => b.addEventListener('click', () => {
      const t = c.data.transactions.find((x) => x.id === b.dataset.id);
      c.app.sheet(ui.esc(t.name), detail(c, t));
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
        <div class="rows plain" id="txlist">${list(c)}</div>`;
    },
    bind(m, c) {
      const box = m.querySelector('#txlist');
      m.querySelector('#txq').addEventListener('input', (e) => { c.st.q = e.target.value; box.innerHTML = list(c); bindRows(box, c); });
      bindRows(box, c);
    },
  };
})();
