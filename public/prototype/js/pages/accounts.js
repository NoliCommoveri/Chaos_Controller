/* Accounts: kind filter chips for adults (All, Checking, Savings, Cards, Loans, Retirement, Kids; kids get
   All and each kid), accounts grouped by kind with the highest balance first and whose name is on each
   account on its row and in its sheet (decision 70), each row showing posted plus pending deposits minus pending charges (decision 66), and a detail
   sheet with balances labeled by kind (never mixed) and recent transactions. Retirement accounts (adults only)
   sit in their own group with its total, and never count toward Household Balance (decisions 67-69). A checking
   account's Dec 31 projection adds its share of each check deposited there (decision 82). An adult's All shows
   Checking, Savings and Kids open, then Cards, Loans and Retirement folded into headings with counts (decision 108);
   Cards and Loans show their totals like Retirement (decision 109). Cash envelopes are accounts of kind cash, in a
   Cash group after Kids with its total, folded on All like Cards; a kid's piggy bank sits in Kids (decision 132). Kids
   folds on an adult's All too, with its count and total (decision 133).
   The pencil edits, archives or deletes an account (decision 148).
   Plan: docs/plan/03-money.md ("Accounts, owners and balances") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const KIND_ICON = { checking: 'bank', savings: 'piggy', cash: 'cash', card: 'card', loan: 'coins', retirement: 'nest' };
  const GROUPS = [['checking', 'Checking'], ['savings', 'Savings'], ['cash', 'Cash'], ['card', 'Cards'], ['loan', 'Loans'], ['retirement', 'Retirement'], ['kids', 'Kids']];

  function owned(v, a) {
    const names = a.owners.map((o) => v.person(o));
    if (names.length > 1 && names.every((p) => p.adult)) return 'Joint Account';
    const first = names[0];
    return `${first.name}'s ${a.kind === 'card' ? 'Card' : a.kind === 'loan' ? 'Loan' : 'Account'}`;
  }
  // Adults: one group per kind, kids' accounts in Kids. Kids: one group per kid.
  function group(v, a) {
    const ps = a.owners.map((o) => v.person(o));
    if (ps.some((p) => !p.adult)) return v.adult ? 'kids' : ps[0].id;
    return a.kind;
  }
  const shownBal = (a) => (['retirement', 'loan', 'cash'].includes(a.kind) ? a.bank : CC.pending(CC.data, a).after);
  CC.accountLabel = owned;
  // Adults' groups on screen: kinds used day to day open first, then Cards, Loans and Retirement folded on All (decision 108)
  const ORDER = ['checking', 'savings', 'kids', 'cash', 'card', 'loan', 'retirement'];
  const FOLDED = ['kids', 'cash', 'card', 'loan', 'retirement'];

  function row(v, a) {
    if (a.kind === 'retirement') return ui.row({ icon: KIND_ICON[a.kind], title: ui.esc(a.name), sub: `${v.person(a.owners[0]).name} · ${ui.esc(a.type)}`, amt: ui.money(a.bank), amtSub: `as of ${ui.date(a.asOf)}`, act: 'acct', attrs: `data-id="${a.id}"` });
    return ui.row({ icon: a.icon || KIND_ICON[a.kind], title: ui.esc(a.name), sub: owned(v, a), amt: ui.money(shownBal(a)), amtSub: a.kind === 'card' || a.kind === 'loan' ? 'owed' : '', act: 'acct', attrs: `data-id="${a.id}"` });
  }

  function detail(c, id) {
    const { v, data } = c;
    const a = data.accounts.find((x) => x.id === id);
    if (a.kind === 'retirement') {
      return `<div class="card pad"><dl class="kv"><div><dt>Balance</dt><dd>${ui.money(a.bank)}</dd></div><div><dt>As of</dt><dd>${ui.dateY(a.asOf)}</dd></div><div><dt>Type</dt><dd>${ui.esc(a.type)}</dd></div>
        <div><dt>Owner</dt><dd>${a.owners.map((o) => { const p = v.person(o); return `<span style="display:inline-flex;align-items:center;gap:6px;margin-left:10px">${ui.dot(p)}${p.name}</span>`; }).join('')}</dd></div></dl></div>`;
    }
    const pd = CC.pending(data, a);
    const owners = `<div><dt>Owners</dt><dd>${a.owners.map((o) => { const p = v.person(o); return `<span style="display:inline-flex;align-items:center;gap:6px;margin-left:10px">${ui.dot(p)}${p.name}</span>`; }).join('')}</dd></div>`;
    if (a.kind === 'loan') return `<div class="card pad"><dl class="kv"><div><dt>Owed</dt><dd>${ui.money(a.bank)}</dd></div>${owners}</dl></div>`;
    if (a.kind === 'cash') {
      const ctx = c.v.transactions.filter((t) => t.account === id);
      return `<div class="card pad"><dl class="kv"><div><dt>Balance</dt><dd>${ui.money(a.bank)}</dd></div>${owners}</dl></div>
        ${ui.sec('Transactions')}<div class="rows">${ctx.length ? ctx.map((t) => CC.txRow(t, c)).join('') : ui.empty('cash', 'No transactions')}</div>`;
    }
    const after = pd.after;
    // Pending deposits add and pending charges subtract (decision 66); each shows only when there is one
    const lines = a.kind === 'card'
      ? [['Owed', a.bank], ['Pending charges', pd.outs], ...(pd.ins ? [['Pending credits', -pd.ins]] : []), ['Owed after pending', after]]
      : [['Bank balance', a.bank], ...(pd.ins ? [['Pending deposits', pd.ins]] : []), ['Pending charges', -pd.outs], ['Available', after]];
    if (v.adult && a.kind === 'checking') {
      const due = v.dueThisMonth.filter((x) => x.account === a.id).reduce((n, x) => n + x.amount, 0);
      // Each check paid by Dec 31 adds this account's share of its take-home (decision 82)
      const inc = data.jobs.flatMap((j) => CC.pay.checks(j, data).filter((k) => k.paid <= '2026-12-31').flatMap((k) => CC.pay.split(j.deposits, k.takeHome)))
        .filter((d) => d.account === a.id).reduce((n, d) => n + d.amount, 0);
      lines.push(['After bills due this month', after - due], ['Projected Dec 31 (estimate)', after - due + inc]);
    }
    const tx = v.transactions.filter((t) => t.account === id);
    return `<div class="card pad"><dl class="kv">${lines.map(([k, n]) => `<div><dt>${k}</dt><dd>${ui.money(n)}</dd></div>`).join('')}
        ${owners}</dl></div>
      ${ui.sec('Transactions')}
      <div class="rows">${tx.length ? tx.map((t) => CC.txRow(t, c)).join('') : ui.empty('transfer', 'No transactions')}</div>`;
  }

  const KINDS = [['checking', 'Checking'], ['savings', 'Savings'], ['card', 'Credit Card'], ['loan', 'Loan'], ['retirement', 'Retirement'], ['cash', 'Cash']];
  // A balance is typed for cash, retirement and anything added by hand; the bank sends the rest
  const typedBal = (a) => !a || a.typed || a.kind === 'cash' || a.kind === 'retirement';

  // Adding an account, or changing a
  function form(c, a) {
    const F = CC.form, kind = a?.kind || 'checking';
    c.app.sheet(a ? `Edit ${ui.esc(a.name)}` : 'Add Account', `${F.text('acName', 'Name', a?.name)}
      <div class="field"><span>Kind</span>${ui.chips('acKind', KINDS, kind)}</div>
      <div class="fields" id="acRet"${kind === 'retirement' ? '' : ' hidden'}>${F.select('acType', 'Type', ['401(k)', 'IRA', 'Roth IRA'], a?.type)}${F.date('acAsOf', 'As of', a?.asOf || c.data.today)}</div>
      <div class="field"><span>Owners</span><div class="chips">${c.data.people.map((p) => `<button class="chip tap" type="button" data-own="${p.id}" aria-pressed="${!!a?.owners.includes(p.id)}">${ui.dot(p)}${ui.esc(p.name)}</button>`).join('')}</div></div>
      <div class="fields" id="acLoan"${kind === 'loan' ? '' : ' hidden'}>${F.select('acProv', 'Lender', [['', 'None'], ...c.data.providers.map((p) => [p.id, p.name])], a?.provider || '')}</div>
      ${typedBal(a) ? F.money('acBal', 'Balance', a?.bank) : ''}
      ${F.save(a && { kind: 'account', rec: a }, c, 'Add Account')}`, (body) => {
      F.press(body, 'acKind');
      body.querySelectorAll('[data-chip=acKind]').forEach((b) => b.addEventListener('click', () => { body.querySelector('#acRet').hidden = b.dataset.v !== 'retirement'; body.querySelector('#acLoan').hidden = b.dataset.v !== 'loan'; }));
      body.querySelectorAll('[data-own]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
      F.bindSave(body, c, a && { kind: 'account', rec: a }, (val) => {
        const owners = [...body.querySelectorAll('[data-own][aria-pressed=true]')].map((b) => b.dataset.own);
        // Whoever was listed first stays first: the account is shown under that name
        if (a) owners.sort((x, y) => (a.owners.indexOf(x) + 1 || 9) - (a.owners.indexOf(y) + 1 || 9));
        const k = F.pressed(body, 'acKind'), bal = typedBal(a) ? F.num(val('acBal')) : a.bank;
        if (!val('acName')) return 'Name is required';
        if (!owners.length) return 'Select an owner';
        if (!(bal >= 0) && typedBal(a)) return 'Balance is required';
        const n = { name: val('acName'), kind: k, owners, bank: bal, provider: (k === 'loan' && val('acProv')) || undefined, ...(k === 'retirement' ? { type: val('acType'), asOf: val('acAsOf') || c.data.today } : {}) };
        if (a) F.change(c, a, n); else F.add(c, c.data.accounts, { id: 'a' + Date.now(), typed: true, ...n }, 'Account added');
      });
    });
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
        ? [['all', 'All'], ...GROUPS]
        : [['all', 'All'], ...[...new Set(kids.map((a) => a.owners[0]))].map((id) => [id, v.person(id).name])];
      const f = st.acctKind || 'all';
      const shown = v.accounts.filter((a) => f === 'all' || group(v, a) === f);
      const label = (g) => (v.adult ? GROUPS.find((x) => x[0] === g)[1] : v.person(g).name);
      // Retirement (decision 69), Cards and Loans show their group's total, the sum of the balances on their rows (decision 109)
      const total = (g, l) => ((v.adult && g === 'kids') || ['cash', 'retirement', 'card', 'loan'].includes(g) ? `<span class="amt grp-total">${ui.money(l.reduce((n, a) => n + shownBal(a), 0))}</span>` : '');
      const order = v.adult ? ORDER : chipList.slice(1).map(([g]) => g);
      const groups = order.map((g) => [g, shown.filter((a) => group(v, a) === g).sort((x, y) => shownBal(y) - shownBal(x))]).filter(([, l]) => l.length);
      // On All, an adult's Cards, Loans and Retirement groups fold into their headings with a count; tap opens in place
      const folds = v.adult && f === 'all' ? FOLDED : [];
      const head = (g, l) => {
        if (!folds.includes(g)) return `<h2 class="grp">${label(g)}${total(g, l)}</h2>`;
        const open = !!st.aOpen?.[g];
        return `<button class="sec-h fold tap" type="button" id="af-${g}" data-af="${g}" aria-expanded="${open}"><span>${label(g)}<span class="n">${l.length}</span></span><span class="fr">${total(g, l)}${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>`;
      };
      const body = (g, l) => (folds.includes(g) && !st.aOpen?.[g] ? '' : `<div class="rows">${l.map((a) => row(v, a)).join('')}</div>`);
      return `${ui.chips('acctKind', chipList, f)}
        ${groups.length ? groups.map(([g, l]) => head(g, l) + body(g, l)).join('') : ui.empty('bank', 'No accounts')}`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-af]').forEach((b) => b.addEventListener('click', () => { c.st.aOpen = { ...c.st.aOpen, [b.dataset.af]: !c.st.aOpen?.[b.dataset.af] }; c.app.refresh(); }));
      m.querySelectorAll('[data-act=acct]').forEach((b) => b.addEventListener('click', () => {
        const a = c.data.accounts.find((x) => x.id === b.dataset.id);
        c.app.sheet(`${ui.esc(a.name)}<small class="muted" style="display:block;font:500 14px var(--font-body)">${owned(c.v, a)}</small>`, detail(c, a.id), (body) => CC.bindTxRows(body, c), c.v.adult ? () => form(c, a) : null);
      }));
      document.getElementById('addAcct')?.addEventListener('click', () => form(c));
    },
  };
})();
