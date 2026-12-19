/* Accounts: owner filter chips (All, Joint, each adult, Kids; kids get All and each kid), accounts grouped
   by owner, each row showing posted plus pending deposits minus pending charges (decision 66), and a detail
   sheet with balances labeled by kind (never mixed) and recent transactions. Retirement accounts (adults only)
   sit in their own group with its total, and never count toward Household Balance (decisions 67-69).
   Plan: docs/plan/03-money.md ("Accounts, owners and balances") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const KIND_ICON = { checking: 'bank', savings: 'piggy', card: 'card', retirement: 'nest' };

  function owned(v, a) {
    const names = a.owners.map((o) => v.person(o));
    if (names.length > 1 && names.every((p) => p.adult)) return 'Joint Account';
    const first = names[0];
    return `${first.name}'s ${a.kind === 'card' ? 'Card' : 'Account'}`;
  }
  function group(v, a) {
    if (a.kind === 'retirement') return 'retirement';
    const ps = a.owners.map((o) => v.person(o));
    if (ps.some((p) => !p.adult)) return v.adult ? 'kids' : ps[0].id;
    return ps.length > 1 ? 'joint' : ps[0].id;
  }
  CC.accountLabel = owned;

  function row(v, a) {
    if (a.kind === 'retirement') return ui.row({ icon: KIND_ICON[a.kind], title: ui.esc(a.name), sub: `${v.person(a.owners[0]).name} · ${ui.esc(a.type)}`, amt: ui.money(a.bank), amtSub: `as of ${ui.date(a.asOf)}`, act: 'acct', attrs: `data-id="${a.id}"` });
    return ui.row({ icon: KIND_ICON[a.kind], title: ui.esc(a.name), sub: owned(v, a), amt: ui.money(CC.pending(CC.data, a).after), amtSub: a.kind === 'card' ? 'owed' : '', act: 'acct', attrs: `data-id="${a.id}"` });
  }

  function detail(c, id) {
    const { v, data } = c;
    const a = data.accounts.find((x) => x.id === id);
    if (a.kind === 'retirement') {
      return `<div class="card pad"><dl class="kv"><div><dt>Balance</dt><dd>${ui.money(a.bank)}</dd></div><div><dt>As of</dt><dd>${ui.dateY(a.asOf)}</dd></div><div><dt>Type</dt><dd>${ui.esc(a.type)}</dd></div>
        <div><dt>Owner</dt><dd>${a.owners.map((o) => { const p = v.person(o); return `<span style="display:inline-flex;align-items:center;gap:6px;margin-left:10px">${ui.dot(p)}${p.name}</span>`; }).join('')}</dd></div></dl></div>`;
    }
    const pd = CC.pending(data, a);
    const after = pd.after;
    // Pending deposits add and pending charges subtract (decision 66); each shows only when there is one
    const lines = a.kind === 'card'
      ? [['Owed', a.bank], ['Pending charges', pd.outs], ...(pd.ins ? [['Pending credits', -pd.ins]] : []), ['Owed after pending', after]]
      : [['Bank balance', a.bank], ...(pd.ins ? [['Pending deposits', pd.ins]] : []), ['Pending charges', -pd.outs], ['Available', after]];
    if (v.adult && a.kind === 'checking') {
      const due = v.dueThisMonth.filter((x) => x.account === a.id).reduce((n, x) => n + x.amount, 0);
      const pay = data.jobs.filter((j) => j.paydays[0] <= '2026-12-31' && a.owners.length === 1 && a.owners[0] === j.owner).reduce((n, j) => n + j.takeHome, 0);
      lines.push(['After bills due this month', after - due], ['Projected Dec 31 (estimate)', after - due + pay]);
    }
    const tx = v.transactions.filter((t) => t.account === id);
    return `<div class="card pad"><dl class="kv">${lines.map(([k, n]) => `<div><dt>${k}</dt><dd>${ui.money(n)}</dd></div>`).join('')}
        <div><dt>Owners</dt><dd>${a.owners.map((o) => { const p = v.person(o); return `<span style="display:inline-flex;align-items:center;gap:6px;margin-left:10px">${ui.dot(p)}${p.name}</span>`; }).join('')}</dd></div></dl></div>
      ${ui.sec('Transactions')}
      <div class="rows">${tx.length ? tx.map((t) => CC.txRow(t, c)).join('') : ui.empty('transfer', 'No transactions')}</div>`;
  }

  function addForm(c) {
    const { data } = c;
    return `<label class="field"><span>Name</span><input id="acName" type="text" autocomplete="off"></label>
      <div class="field"><span>Kind</span>${ui.chips('acKind', [['checking', 'Checking'], ['savings', 'Savings'], ['card', 'Credit Card'], ['retirement', 'Retirement'], ['cash', 'Cash']], 'checking')}</div>
      <div class="field"><span>Owners</span><div class="chips">${data.people.map((p) => `<button class="chip tap" type="button" data-own="${p.id}" aria-pressed="false">${ui.dot(p)}${p.name}</button>`).join('')}</div></div>
      <button class="btn p w tap" type="button" data-add>${ui.ic('plus')}Add Account</button>`;
  }

  CC.pages.accounts = {
    tab: 'money',
    back: 'money',
    title: 'Accounts',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="addAcct" aria-label="Add account">${ui.ic('plus')}</button>` : '<span></span>'),
    render(c) {
      const { v, st } = c;
      const kids = v.accounts.filter((a) => a.owners.some((o) => !v.person(o).adult));
      const chipList = v.adult
        ? [['all', 'All'], ['joint', 'Joint'], ...['jen', 'ray'].map((id) => [id, v.person(id).name]), ['kids', 'Kids'], ['retirement', 'Retirement']]
        : [['all', 'All'], ...[...new Set(kids.map((a) => a.owners[0]))].map((id) => [id, v.person(id).name])];
      const f = st.owner || 'all';
      const shown = v.accounts.filter((a) => f === 'all' || (f === 'joint' ? group(v, a) === 'joint' : f === 'kids' || f === 'retirement' ? group(v, a) === f : a.owners.includes(f)));
      const order = v.adult ? ['joint', 'jen', 'ray', 'kids', 'retirement'] : chipList.slice(1).map((x) => x[0]);
      const label = (g) => (g === 'joint' ? 'Joint Accounts' : g === 'kids' ? 'Kids' : g === 'retirement' ? 'Retirement' : v.person(g).name);
      // The Retirement group shows its own total (decision 69)
      const total = (g, l) => (g === 'retirement' ? `<span class="amt grp-total">${ui.money(l.reduce((n, a) => n + a.bank, 0))}</span>` : '');
      const groups = order.map((g) => [g, shown.filter((a) => group(v, a) === g)]).filter(([, l]) => l.length);
      return `${ui.chips('owner', chipList, f)}
        ${groups.length ? groups.map(([g, l]) => `<h2 class="grp">${label(g)}${total(g, l)}</h2><div class="rows">${l.map((a) => row(v, a)).join('')}</div>`).join('') : ui.empty('bank', 'No accounts')}`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-act=acct]').forEach((b) => b.addEventListener('click', () => {
        const a = c.data.accounts.find((x) => x.id === b.dataset.id);
        c.app.sheet(`${ui.esc(a.name)}<small class="muted" style="display:block;font:500 14px var(--font-body)">${owned(c.v, a)}</small>`, detail(c, a.id), (body) => CC.bindTxRows(body, c));
      }));
      document.getElementById('addAcct')?.addEventListener('click', () => c.app.sheet('Add Account', addForm(c), (body, close) => {
        body.querySelectorAll('[data-chip=acKind]').forEach((b) => b.addEventListener('click', () => body.querySelectorAll('[data-chip=acKind]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
        body.querySelectorAll('[data-own]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
        body.querySelector('[data-add]').addEventListener('click', () => { close(); c.app.toast('Account added'); });
      }));
    },
  };
})();
