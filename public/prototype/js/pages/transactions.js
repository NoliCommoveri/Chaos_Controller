/* Transactions: what it looks like, how it filters and shows more are public/js/shared/views-transactions.js. Here:
   the sample transactions, the details with what each is matched to and, for a retailer's or place's charge, Online or
   In Store, which adults can change (decision 111), and saving the form.
   Transactions entered by hand, such as cash, are added, edited, archived and deleted here; a bank transaction's
   category can be changed. A kid adds and changes their own on accounts they own (decision 140).
   Kids see only kids' accounts' transactions. Plan: docs/plan/03-money.md ("Transactions") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const X = CC.views.transactions;

  CC.data.categories = X.CATS.map(([name, group, icon]) => ({ id: name, name, group, icon, ...(['Transfer', 'Deposit', 'Other'].includes(name) && { fixed: true }) }));

  const WHERE = { online: 'Online', store: 'In Store' };
  const ownAccts = (c) => (c.v.adult ? c.v.accounts : c.v.accounts.filter((a) => a.owners.includes(c.v.viewer.id)));
  const typeOn = (c) => CC.views.accounts.sorted(ownAccts(c).filter(X.has));
  // Adults change any; a kid changes ones a kid typed, on accounts they own
  const canChange = (c, t) => c.v.adult || (!!t.typed && !c.v.person(t.by).adult && ownAccts(c).some((a) => a.id === t.account));

  // Adding a transaction by hand, or changing t. A bank transaction only takes a category.
  function form(c, t) {
    const F = CC.form, R = CC.records, { data } = c;
    const live = X.sortedCats(data.categories), cats = [...live.map((x) => x.name), ...(t && !live.some((x) => x.name === t.cat) ? [t.cat] : [])];
    const catOf = (name) => CC.withArchived(data, 'category').find((x) => x.name === name);
    const looks = (cat) => ({ cat, icon: catOf(cat)?.icon ?? 'coin' });
    const named = (parts) => parts?.map((p) => ({ ...p, name: p.category }));
    if (t && !t.typed) {
      c.app.sheet(`Edit ${ui.esc(CC.nameOf(t))}`, `${X.category({ cats, cat: c.v.shown(t).cat, parts: t.parts, similar: !t.once })}<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>Save</button>`, (body) => { const total = Math.abs(t.amount); X.bindCategory(body, cats, () => total); body.querySelector('[data-save]').addEventListener('click', () => {
        const { error, category: cat, parts, similar } = X.readCategory(body, total);
        if (error) { body.querySelector('[data-err]').textContent = error; return; }
        F.change(c, t, { ...looks(cat), parts: named(parts), picked: true, once: !similar && !parts, kind: cat === t.cat ? t.kind : X.kindFor(catOf(cat)?.group, t.amount) });
      }); });
      return;
    }
    const item = t && { kind: 'transaction', rec: t }, accts = typeOn(c), at = t && CC.find(data, 'account', t.account);
    c.app.sheet(t ? `Edit ${ui.esc(CC.nameOf(t))}` : 'Add Transaction', X.fields({ t, businesses: CC.visibleBusinesses(c), accts: at && !accts.includes(at) ? [...accts, at] : accts, person: c.v.person, cats, cat: t?.cat, parts: t?.parts, today: data.today }) + F.save(item, c, 'Add Transaction'), (body) => {
      X.bindFields(body, cats, t ? null : CC.visibleBusinesses(c));
      F.bindSave(body, c, item, () => {
        const { error, value } = X.read(body, CC.visibleBusinesses(c));
        if (error) return error;
        const { category, parts, ...rest } = value, n = { ...rest, ...looks(category), parts: named(parts) };
        const on = CC.find(data, 'account', n.account);
        n.logged = n.kind === 'spending' && !on.typed && CC.purchases.KINDS.includes(on.kind);
        // A cash account's balance follows what's typed on it
        const move = (x, sign) => R.cash(data, { kind: 'transaction', rec: x }, sign);
        if (t) {
          const was = { ...t };
          move(was, -1); move(n, 1);
          CC.pairAfter(c, () => F.change(c, t, { ...n, logged: t.logged === undefined ? undefined : n.logged, kept: undefined, ...(n.account !== t.account && { charge: undefined, apart: undefined }) }, 'Saved', () => { move(n, -1); move(was, 1); }));
        } else {
          const x = { id: 't' + Date.now(), ...n, typed: true, by: c.v.viewer.id };
          move(x, 1);
          CC.pairAfter(c, () => F.add(c, data.transactions, x, 'Transaction added', () => move(x, -1)));
        }
      });
    });
  }

  // What it's matched to, by id
  const MATCH = { quicklog: ['Quick log', (d, id) => d.quickLogs.find((q) => q.id === id)], bill: ['Bill', (d, id) => CC.find(d, 'bill', id)], sub: ['Subscription', (d, id) => CC.find(d, 'sub', id)] };
  const matched = (c, m) => Object.entries(m).map(([k, id]) => `${MATCH[k][0]}: ${c.v.nameOf(MATCH[k][1](c.data, id) || {})}`).join(', ');

  // Pairs what now can be, after a purchase is added, changed or answered for
  CC.pairAfter = (c, save) => { save(); CC.pairPurchases(c.data); c.app.refresh(); };
  const whose = (c, t) => { const a = CC.find(c.data, 'account', t.account); return `${a.name} · ${CC.accountLabel(c.v, a)}`; };
  // Logged purchases for an adult to look over (decision 198), and their answers
  const toReview = (c) => { const at = (id) => c.v.transactions.find((t) => t.id === id); return { possible: c.v.review.possible.map((x) => ({ t: at(x.id), charge: at(x.charge) })), unmatched: c.v.review.unmatched.map(at) }; };
  const answer = (c, id, n, msg) => CC.pairAfter(c, () => CC.form.change(c, CC.find(c.data, 'transaction', id), n, msg));
  const match = (c, id, charge) => answer(c, id, { charge, apart: (CC.find(c.data, 'transaction', id).apart || []).filter((x) => x !== charge) }, 'Matched');
  const part = (c, id, charge, msg) => answer(c, id, { charge: undefined, apart: [...(CC.find(c.data, 'transaction', id).apart || []), charge] }, msg);
  const choose = (c, id) => c.app.sheet('Match to Charge', X.choose(CC.purchases.choices(CC.purchaseItems(c.data), id).map((x) => c.v.transactions.find((t) => t.id === x))), (body) => body.querySelectorAll('[data-act=tx]').forEach((b) => b.addEventListener('click', () => match(c, id, b.dataset.id))));
  function bindReview(m, c) {
    const its = (id) => c.v.review.possible.find((x) => x.id === id).charge;
    X.bindReview(m, { yes: (id) => match(c, id, its(id)), no: (id) => part(c, id, its(id), 'Saved'), keep: (id) => answer(c, id, { kept: true }, 'Saved'),
      edit: (id) => form(c, CC.find(c.data, 'transaction', id)), match: (id) => choose(c, id) });
  }

  // One tapped, from any list
  CC.openTx = (c, id) => {
    const t = c.data.transactions.find((x) => x.id === id), s = c.v.transactions.find((x) => x.id === id) ?? c.v.shown(t);
    const more = `${t.match ? `<div><dt>Matched to</dt><dd>${ui.esc(matched(c, t.match))}</dd></div>` : ''}${t.where && !c.v.adult ? `<div><dt>Where</dt><dd>${WHERE[t.where]}</dd></div>` : ''}`;
    const where = t.where && c.v.adult ? `<div class="field"><span>Where</span>${ui.chips('txWhere', Object.entries(WHERE), t.where)}</div>` : '';
    c.app.sheet(ui.esc(s.name), X.detail(s, whose(c, t), more, c.v.adult && !t.typed && s.kind !== 'transfer' && !CC.businessOf(t), c.v.adult) + where, (body) => { body.querySelector('[data-rematch]')?.addEventListener('click', () => choose(c, id)); body.querySelector('[data-unmatch]')?.addEventListener('click', () => part(c, s.purchase.id, id, 'Unmatched')); body.querySelector('[data-addbiz]')?.addEventListener('click', () => CC.businessForm(c, null, CC.fromCharge(c, t))); body.querySelectorAll('[data-chip=txWhere]').forEach((x) => x.addEventListener('click', () => {
      const before = t.where; t.where = x.dataset.v;
      body.querySelectorAll('[data-chip=txWhere]').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
      c.app.toast(`Marked ${WHERE[t.where].toLowerCase()}`, () => { t.where = before; });
    })); }, canChange(c, t) ? () => form(c, t) : null);
  };

  CC.pages.transactions = {
    tab: 'money',
    back: (c) => (c.arg === 'review' ? 'transactions' : 'money'),
    title: (c) => (c.arg === 'review' ? 'To Review' : 'Transactions'),
    right: (c) => (c.arg === 'review' ? '' : X.right(c.v.adult, typeOn(c).length)),
    render: (c) => (c.arg === 'review' ? X.review(toReview(c), (t) => whose(c, t)) : X.screen(c.v.transactions, c.st, c.v.adult && c.v.review)),
    bind(m, c) {
      if (c.arg === 'review') { bindReview(m, c); return; }
      X.bindScreen(m, c.v.transactions, c.st, (id) => CC.openTx(c, id));
      document.getElementById('addTx')?.addEventListener('click', () => form(c));
    },
  };
})();
