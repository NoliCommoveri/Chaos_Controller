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
      X.bindFields(body, cats);
      F.bindSave(body, c, item, () => {
        const { error, value } = X.read(body, CC.visibleBusinesses(c));
        if (error) return error;
        const { category, parts, ...rest } = value, n = { ...rest, ...looks(category), parts: named(parts) };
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

  // What it's matched to, by id
  const MATCH = { quicklog: ['Quick log', (d, id) => d.quickLogs.find((q) => q.id === id)], bill: ['Bill', (d, id) => CC.find(d, 'bill', id)], sub: ['Subscription', (d, id) => CC.find(d, 'sub', id)] };
  const matched = (c, m) => Object.entries(m).map(([k, id]) => `${MATCH[k][0]}: ${c.v.nameOf(MATCH[k][1](c.data, id) || {})}`).join(', ');

  // One tapped, from any list
  CC.openTx = (c, id) => {
    const t = c.data.transactions.find((x) => x.id === id), s = c.v.shown(t), a = CC.find(c.data, 'account', t.account);
    const more = `${t.match ? `<div><dt>Matched to</dt><dd>${ui.esc(matched(c, t.match))}</dd></div>` : ''}${t.where && !c.v.adult ? `<div><dt>Where</dt><dd>${WHERE[t.where]}</dd></div>` : ''}`;
    const where = t.where && c.v.adult ? `<div class="field"><span>Where</span>${ui.chips('txWhere', Object.entries(WHERE), t.where)}</div>` : '';
    c.app.sheet(ui.esc(s.name), X.detail(s, `${a.name} · ${CC.accountLabel(c.v, a)}`, more, c.v.adult && !t.typed && s.kind !== 'transfer' && !CC.businessOf(t)) + where, (body) => { body.querySelector('[data-addbiz]')?.addEventListener('click', () => CC.businessForm(c, null, CC.fromCharge(c, t))); body.querySelectorAll('[data-chip=txWhere]').forEach((x) => x.addEventListener('click', () => {
      const before = t.where; t.where = x.dataset.v;
      body.querySelectorAll('[data-chip=txWhere]').forEach((y) => y.setAttribute('aria-pressed', String(y === x)));
      c.app.toast(`Marked ${WHERE[t.where].toLowerCase()}`, () => { t.where = before; });
    })); }, canChange(c, t) ? () => form(c, t) : null);
  };

  CC.pages.transactions = {
    tab: 'money',
    back: 'money',
    title: 'Transactions',
    right: (c) => X.right(c.v.adult, typeOn(c).length),
    render: (c) => X.screen(c.v.transactions, c.st),
    bind(m, c) {
      X.bindScreen(m, c.v.transactions, c.st, (id) => CC.openTx(c, id));
      document.getElementById('addTx')?.addEventListener('click', () => form(c));
    },
  };
})();
