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
   Accounts the banks sent that nobody has added wait at the top, each added with its owners and kind, or hidden (decision 156).
   What it looks like is public/js/shared/views-accounts.js. The pencil edits, archives or deletes an account (decision 148).
   Plan: docs/plan/03-money.md ("Accounts, owners and balances") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const A = CC.views.accounts;
  CC.accountLabel = (v, a) => A.label(v.person, a);

  const shownOf = (a) => { const p = ['retirement', 'loan', 'cash'].includes(a.kind) ? { ins: 0, outs: 0, after: a.bank } : CC.pending(CC.data, a); return { ...a, bank: p.bank ?? a.bank, ins: p.ins, outs: p.outs, logged: p.logged, after: p.after }; };

  const X = CC.views.transactions, on = (v, id) => v.transactions.filter((t) => t.account === id);
  // st: how far its list of transactions is open
  function detail(c, id, st) {
    const { v, data } = c, a = shownOf(data.accounts.find((x) => x.id === id)), more = [];
    if (v.adult && a.kind === 'checking') {
      const due = v.dueThisMonth.filter((x) => x.account === a.id).reduce((n, x) => n + x.amount, 0);
      // Each check paid by Dec 31 adds this account's share of its take-home (decision 82)
      const inc = data.jobs.flatMap((j) => CC.pay.checks(j, data).filter((k) => k.paid <= '2026-12-31').flatMap((k) => CC.pay.split(j.deposits, k.takeHome)))
        .filter((d) => d.account === a.id).reduce((n, d) => n + d.amount, 0);
      more.push(['After bills due this month', a.after - due], ['Projected Dec 31 (estimate)', a.after - due + inc]);
    }
    return `${A.balances(v.person, v.adult ? { ...a, at: CC.bankDate(a) } : a, more)}
      ${X.has(a) ? X.under(a, on(v, id), st) : ''}`;
  }

  // A balance is typed for cash, retirement and anything added by hand; the bank sends the rest
  const typedBal = (a) => !a || a.typed || a.kind === 'cash' || (a.kind === 'retirement' && !a.fromBank);

  // When the data the bank sent is from (decision 178); nothing for a typed balance
  CC.bankDate = (a) => (typedBal(a) || !CC.data.bank.state.connected ? '' : a.at || CC.data.bank.at);
  CC.bankDates = (c) => [...c.data.bank.accounts.filter((b) => !b.hidden).map((b) => ({ name: b.name, sub: b.org, at: b.at || c.data.bank.at })),
    ...c.data.accounts.filter(CC.bankDate).map((a) => ({ name: a.name, sub: A.label(c.v.person, a), at: CC.bankDate(a) }))].sort((x, y) => (y.at !== c.data.bank.at) - (x.at !== c.data.bank.at));

  // Adding an account, or changing a
  function form(c, a) {
    const F = CC.form, { data } = c, item = a && { kind: 'account', rec: a };
    c.app.sheet(a ? `Edit ${ui.esc(a.name)}` : 'Add Account', A.fields({ a, people: data.people, today: data.today, banks: CC.visibleBusinesses(c), fromBank: !typedBal(a) }) + F.save(item, c, 'Add Account'), (body) => {
      A.bindFields(body);
      F.bindSave(body, c, item, () => {
        const { error, value: n } = A.read(body, a, data.today);
        if (error) return error;
        const biz = n.kind === 'cash' ? { undo() {} } : CC.bizPicked(c, body, 'acBiz');
        if (biz.error) return biz.error;
        n.business = biz.id;
        if (a && CC.keep.opens(c, a.owners, n.owners)) CC.keep.confirmKids(c, [n], () => F.change(c, a, n, 'Saved', biz.undo)); else if (a) F.change(c, a, n, 'Saved', biz.undo); else F.add(c, data.accounts, { id: 'a' + Date.now(), typed: true, ...n }, 'Account added', biz.undo);
      });
    });
  }

  // One the bank sent: whose it is and what kind, or hidden
  function setUp(c, b) {
    const { data, app } = c;
    app.sheet(ui.esc(b.name), A.setup(b, data.people, data.accounts.filter((a) => a.kind !== 'cash' && typedBal(a)), c.v.person), (body, close) => {
      A.bindSetup(body);
      body.querySelector('[data-save]').addEventListener('click', () => {
        const same = data.accounts.find((a) => a.id === A.same(body));
        if (same) {
          Object.assign(same, { bank: b.bank, asOf: data.today, fromBank: true }); delete same.typed;
          data.bank.accounts.splice(data.bank.accounts.indexOf(b), 1);
          close(); app.refresh(); app.toast('Account matched'); return;
        }
        const { error, value: n } = A.read(body, null, data.today);
        if (error) { body.querySelector('[data-err]').textContent = error; return; }
        const rec = { id: 'a' + Date.now(), fromBank: true, bank: b.bank, asOf: data.today, ...(b.at && { at: b.at }), ...n }, at = data.bank.accounts.indexOf(b);
        data.bank.accounts.splice(at, 1); data.accounts.push(rec);
        close(); app.refresh(); app.toast('Account added');
      });
      body.querySelector('[data-hide]').addEventListener('click', () => { b.hidden = true; close(); app.refresh(); app.toast(`${b.name} hidden`, () => { b.hidden = false; }); });
    });
  }

  CC.pages.accounts = {
    tab: 'money',
    back: 'money',
    title: 'Accounts',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="addAcct" aria-label="Add account">${ui.ic('plus')}</button>` : '<span></span>'),
    render: ({ v, st, data }) => A.screen({ adult: v.adult, person: v.person, accounts: v.accounts.map(shownOf), filter: st.acctKind || 'all', open: st.aOpen, allNew: st.allNew,
      fresh: v.adult && data.bank.state.connected ? data.bank.accounts.filter((b) => !b.hidden) : [] }),
    bind(m, c) {
      m.querySelectorAll('[data-af]').forEach((b) => b.addEventListener('click', () => { c.st.aOpen = { ...c.st.aOpen, [b.dataset.af]: !c.st.aOpen?.[b.dataset.af] }; c.app.refresh(); }));
      m.querySelector('#moreNew')?.addEventListener('click', () => { c.st.allNew = true; c.app.refresh(); });
      m.querySelectorAll('[data-act=newacct]').forEach((b) => b.addEventListener('click', () => setUp(c, c.data.bank.accounts.find((x) => x.id === b.dataset.id))));
      m.querySelectorAll('[data-act=acct]').forEach((b) => b.addEventListener('click', () => {
        const a = c.data.accounts.find((x) => x.id === b.dataset.id);
        const st = {};
        c.app.sheet(A.title(c.v.person, a), detail(c, a.id, st), (body) => X.bindUnder(body, a, on(c.v, a.id), st, (id) => CC.openTx(c, id)), c.v.adult ? () => form(c, a) : null);
      }));
      document.getElementById('addAcct')?.addEventListener('click', () => form(c));
    },
  };
})();
