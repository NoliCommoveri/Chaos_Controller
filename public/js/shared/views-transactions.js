/* What Transactions, an account's own list, a transaction's details and its form look like, and how the list filters,
   searches and shows more, shared by the app and the prototype so their words and order can't differ. A transaction:
   { id, date, account, name (its business's, else the bank's wording; decision 190), line (the bank's wording), cat, kind, amount (dollars, out negative), icon, pending, logged, purchase (the logged one a charge is paired with) }, and one split into categories
   has parts, [{ category, name, amount }], which add up to it (decision 163). Newest 10 first, the rest 10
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
  // Lists show them by group, the starting ones first, then by name; the app's are in this order already
  const GROUPS = ['spending', 'income', 'transfer', 'fees', 'other'];
  X.sortedCats = (l) => { const at = (c) => { const i = X.CATS.findIndex(([n]) => n === c.id); return i < 0 ? 99 : i; }; return [...l].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || at(a) - at(b) || a.name.localeCompare(b.name)); };
  // A bank transaction's kind follows its category's group; fees and Other, which way the money went
  X.kindFor = (group, amount) => (['income', 'spending', 'transfer'].includes(group) ? group : amount > 0 ? 'income' : 'spending');
  const KIND = { spending: 'Spending', income: 'Income', transfer: 'Move' };
  const cls = (t) => (t.kind === 'income' ? 'in' : t.kind === 'transfer' ? 'mv' : 'out');

  // Newest first; on one day, pending ones first, then by name
  X.sorted = (list) => [...list].sort((a, b) => b.date.localeCompare(a.date) || !!b.pending - !!a.pending || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const cats = (t) => (t.parts ? t.parts.map((p) => p.name).join(', ') : t.cat);
  // A purchase logged before the bank sends it (decisions 183, 195-199); `review` is set for adults: possible | unmatched
  const LOGGED = { possible: 'Possible Match', unmatched: 'Unmatched' };
  const logged = (t) => t.logged && (LOGGED[t.review] || 'Logged');
  const row = (t) => ui.row({ icon: t.icon, title: ui.esc(t.name), sub: `${ui.date(t.date)} · ${ui.esc(cats(t))}`, amt: ui.money(t.amount, true), amtCls: cls(t), amtSub: logged(t) ? logged(t) : t.pending ? 'Pending' : t.kind === 'transfer' ? 'Move' : '', act: 'tx', attrs: `data-id="${t.id}"` });

  // st: { kind, q, more }, what the screen remembers. all: sorted. empty: the icon when there are none.
  X.list = (all, st, empty = 'search') => {
    const f = st.kind || 'all', q = (st.q || '').trim().toLowerCase();
    const shown = all.filter((t) => (f === 'all' || t.kind === f) && (!q || `${t.name} ${t.line || ''} ${cats(t)}`.toLowerCase().includes(q)));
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
  // Top right: Categories for adults, and + when there's an account to type one on
  X.right = (adult, can) => {
    const add = can ? `<button class="ib tap" type="button" id="addTx" aria-label="Add transaction">${ui.ic('plus')}</button>` : '';
    return adult ? `<span class="rgt">${V.categories.button}${add}</span>` : add || '<span></span>';
  };
  // review: { possible, unmatched }, adults only; the row shows only when something waits (decision 198)
  X.reviewRow = (r) => { const n = [r.possible.length, r.unmatched.length]; return n[0] + n[1] ? `<div class="rows">${ui.row({ icon: 'bell', title: `To Review<span class="n">${n[0] + n[1]}</span>`, sub: [n[0] && `${n[0]} possible ${n[0] > 1 ? 'matches' : 'match'}`, n[1] && `${n[1]} unmatched`].filter(Boolean).join(' · '), href: '#transactions-review' })}</div>` : ''; };
  // possible: [{ t, charge }]; unmatched: [t]; where(t): its account, as named in a list
  X.review = ({ possible, unmatched }, where) => {
    if (!possible.length && !unmatched.length) return ui.empty('check', 'Nothing to review');
    const btn = (what, t, label, main) => `<button class="btn ${main ? 'p' : 's'} sm tap" type="button" data-${what}="${t.id}">${label}</button>`;
    const one = (t, sub, btns) => `<div class="row sug rev">${ui.ic(t.icon)}<span class="t"><b>${ui.esc(t.name)}</b><span>${sub}</span></span><span class="amt out">${ui.money(t.amount, true)}</span><span class="btns">${btns}</span></div>`;
    const sec = (title, l) => (l.length ? `${ui.sec(`${title}<span class="n">${l.length}</span>`)}<div class="rows">${l.join('')}</div>` : '');
    return sec('Possible Matches', possible.map(({ t, charge: c }) => one(t, `Logged ${ui.date(t.date)} · ${ui.esc(where(t))}<br>Charged ${ui.date(c.date)} · ${ui.money(c.amount, true)}<br>${ui.esc(c.line)}`, btn('yes', t, 'Yes', true) + btn('no', t, 'Not this one'))))
      + sec('Unmatched', unmatched.map((t) => one(t, `Logged ${ui.date(t.date)} · ${ui.esc(where(t))}`, btn('edit', t, 'Edit') + btn('keep', t, 'Keep') + btn('match', t, 'Match', true))));
  };
  // on: { yes, no, edit, keep, match }, each given the purchase's id
  X.bindReview = (el, on) => { for (const [k, fn] of Object.entries(on)) el.querySelectorAll(`[data-${k}]`).forEach((b) => b.addEventListener('click', () => fn(b.dataset[k]))); };
  // Charges to choose from for one purchase
  X.choose = (charges) => (charges.length ? `<div class="rows plain">${charges.map(row).join('')}</div>` : ui.empty('search', 'No charges'));

  // An adult's buttons in the details of one logged, or of the charge it's paired with
  X.purchaseButtons = (t) => (t.purchase ? '<button class="btn s w tap" type="button" data-unmatch>Unmatch</button>' : t.logged ? '<button class="btn s w tap" type="button" data-rematch>Match to Charge</button>' : '');
  X.screen = (all, st, review) => `${review ? X.reviewRow(review) : ''}<label class="search">${ui.ic('search')}<input id="txq" type="search" placeholder="Search transactions..." value="${ui.esc(st.q || '')}" aria-label="Search transactions"></label>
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

  // account: as named in a list, "Checking · Jen's Account"; more: rows after Status;
  // add: whether it offers Add Business (decision 192); adult: whether a logged purchase can be matched
  X.detail = (t, account, more = '', add, adult) => `<div class="card pad" style="text-align:center"><div class="amt ${cls(t)}" style="font:700 32px var(--font-display)">${ui.money(t.amount, true)}</div><div class="muted">${ui.dateY(t.date)}</div></div>
    <div class="card pad"><dl class="kv">
      <div><dt>Account</dt><dd>${ui.esc(account)}</dd></div>
      <div><dt>Category</dt><dd>${t.parts ? t.parts.map((p) => `${ui.esc(p.name)} ${ui.money(p.amount)}`).join('<br>') : ui.esc(t.cat)}</dd></div>
      <div><dt>Kind</dt><dd>${KIND[t.kind]}</dd></div>
      <div><dt>Status</dt><dd>${logged(t) || (t.pending ? 'Pending' : 'Posted')}</dd></div>${t.purchase ? `<div><dt>Logged</dt><dd>${ui.date(t.purchase.date)} · ${ui.money(t.purchase.amount, true)}</dd></div>` : ''}${t.line && t.line !== t.name ? `<div><dt>Bank description</dt><dd>${ui.esc(t.line)}</dd></div>` : ''}${more}
    </dl></div>${add ? V.businesses.addButton : ''}${adult ? X.purchaseButtons(t) : ''}`;

  // ---------- the form ----------
  // The category, or several with an amount each. cats: [[value, name]]; cat: the value it has; parts: how it's split;
  // similar: whether later charges worded alike take this one, a switch only a bank charge has
  X.category = ({ cats, cat, parts, similar }) => `<div class="fields" data-cats>
    <div class="fields" data-one${parts ? ' hidden' : ''}>${select('txCat', 'Category', cats, cat)}
      ${similar === undefined ? '' : `<label class="switch"><span>Use for similar charges</span><input type="checkbox" id="txSame"${similar ? ' checked' : ''}><i aria-hidden="true"></i></label>`}
      <button class="btn s w tap" type="button" data-split>Split</button></div>
    <div class="fields" data-many${parts ? '' : ' hidden'}><div class="fields" data-parts>${(parts || []).map((p, i) => part(cats, p.category, i < parts.length - 1 ? p.amount.toFixed(2) : '')).join('')}</div>
      <button class="btn s w tap" type="button" data-more-cat>${ui.ic('plus')}Add Category</button></div>
  </div>`;
  const part = (cats, cat, amt) => `<div class="txpart" data-part>${select('', 'Category', cats, cat).replace(' id=""', '')}<label class="field"><span data-lbl>Amount</span><input type="text" inputmode="decimal" autocomplete="off" value="${amt}"></label><button class="ib tap" type="button" data-drop aria-label="Remove category">${ui.ic('close')}</button></div>`;
  const num = (s) => Math.round(parseFloat(String(s).replace(/[$,]/g, '')) * 100) / 100;
  // The last one takes whatever the others leave, so they always add up. total(): the transaction's amount now
  X.bindCategory = (body, cats, total) => {
    const box = body.querySelector('[data-parts]'), one = body.querySelector('[data-one]'), many = body.querySelector('[data-many]');
    const rows = () => [...box.children];
    const left = () => {
      const all = rows(), last = all.at(-1);
      all.forEach((r) => { const i = r.querySelector('input'), end = r === last; if (i.readOnly && !end) i.value = ''; i.readOnly = end; r.querySelector('[data-lbl]').textContent = end ? 'Remaining' : 'Amount'; });
      if (!last) return;
      const rest = Math.round(((total() || 0) - all.slice(0, -1).reduce((n, r) => n + (num(r.querySelector('input').value) || 0), 0)) * 100) / 100;
      last.querySelector('input').value = ui.money(rest).slice(rest < 0 ? 0 : 1);
    };
    const add = (cat) => { box.insertAdjacentHTML('beforeend', part(cats, cat, '')); };
    const free = () => { const used = rows().map((r) => r.querySelector('select').value); return cats.map((c) => (Array.isArray(c) ? c[0] : c)).find((c) => !used.includes(c)); };
    body.querySelector('[data-split]').addEventListener('click', () => { one.hidden = true; many.hidden = false; add(body.querySelector('#txCat').value); add(free()); left(); box.querySelector('input').focus({ preventScroll: true }); });
    body.querySelector('[data-more-cat]').addEventListener('click', () => { const c = free(); if (c === undefined) return; add(c); left(); rows().at(-2).querySelector('input').focus(); });
    box.addEventListener('input', left);
    body.querySelector('#txAmt')?.addEventListener('input', left);
    box.addEventListener('click', (e) => {
      const drop = e.target.closest('[data-drop]');
      if (!drop) return;
      drop.closest('[data-part]').remove();
      if (rows().length > 1) { left(); return; }
      // One left is not split
      body.querySelector('#txCat').value = rows()[0].querySelector('select').value; box.innerHTML = '';
      many.hidden = true; one.hidden = false; body.querySelector('[data-split]').focus({ preventScroll: true });
    });
    left();
  };
  // { error } or { category, parts, similar }; a split one's category is its largest part's
  X.readCategory = (body, total) => {
    const rows = [...body.querySelectorAll('[data-part]')];
    if (!rows.length) return { category: body.querySelector('#txCat').value, parts: undefined, similar: body.querySelector('#txSame')?.checked };
    const parts = rows.slice(0, -1).map((r) => ({ category: r.querySelector('select').value, amount: num(r.querySelector('input').value) }));
    if (parts.some((p) => !(p.amount > 0))) return { error: 'Amount is required' };
    const rest = Math.round((total - parts.reduce((n, p) => n + p.amount, 0)) * 100) / 100;
    if (!(rest > 0)) return { error: 'Amounts must total less than the transaction' };
    parts.push({ category: rows.at(-1).querySelector('select').value, amount: rest });
    if (new Set(parts.map((p) => p.category)).size < parts.length) return { error: 'Each category can be used once' };
    return { category: X.largest(parts).category, parts, similar: false };
  };
  X.largest = (parts) => parts.reduce((a, b) => (b.amount > a.amount ? b : a));
  // One typed in, new or changed. accts: accounts it may be on, in order; person(id) names their owners
  // businesses: the ones it may name; one that isn't on the list has a name typed
  X.fields = ({ t, accts, person, cats, cat, parts, today, businesses }) => {
    const kind = t?.kind || 'spending', first = t?.account || (accts.find((a) => a.kind === 'cash') || accts[0]).id;
    return `${V.businesses.pick({ id: 'txBiz', label: 'Business', list: businesses, cur: t?.business, typed: t?.business ? '' : t?.name, other: 'Not Listed' })}
      <div class="field"><span>Kind</span>${ui.chips('txKind', Object.entries(KIND), kind)}</div>
      <div class="fields" id="txDirBox"${kind === 'transfer' ? '' : ' hidden'}>${select('txDir', 'Direction', [['in', 'Into the account'], ['out', 'Out of the account']], t && t.amount < 0 ? 'out' : 'in')}</div>
      ${field('txAmt', 'Amount', t ? Math.abs(t.amount).toFixed(2) : '', 'type="text" inputmode="decimal"')}
      ${field('txDate', 'Date', t?.date || today, 'type="date"')}
      ${select('txAcct', 'Account', accts.map((a) => [a.id, `${a.name} · ${V.accounts.label(person, a)}`]), first)}
      ${X.category({ cats, cat, parts })}`;
  };
  // businesses: for a new one, choosing a business sets its category, until one is chosen
  X.bindFields = (body, cats, businesses) => {
    V.businesses.bindPick(body, 'txBiz');
    const cat = body.querySelector('#txCat'); let chosen = !businesses;
    cat.addEventListener('change', () => { chosen = true; });
    body.querySelector('#txBiz').addEventListener('change', (e) => { const its = businesses?.find((b) => b.id === e.target.value)?.category; if (!chosen && [...cat.options].some((o) => o.value === its)) cat.value = its; });
    X.bindCategory(body, cats, () => num(body.querySelector('#txAmt').value));
    const chips = [...body.querySelectorAll('[data-chip=txKind]')];
    chips.forEach((b) => b.addEventListener('click', () => {
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      body.querySelector('#txDirBox').hidden = b.dataset.v !== 'transfer';
    }));
  };
  // What was filled in: { error } or { value: { name or business, kind, amount, date, account, category, parts } }
  X.read = (body, businesses) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), kind = body.querySelector('[data-chip=txKind][aria-pressed=true]').dataset.v;
    const amt = num(val('txAmt'));
    const who = V.businesses.readPick(body, 'txBiz', businesses);
    if (!who.business && !who.typed) return { error: 'Name is required' };
    if (!(amt > 0)) return { error: 'Amount is required' };
    if (!val('txDate')) return { error: 'Date is required' };
    const { error, category, parts } = X.readCategory(body, amt);
    if (error) return { error };
    const out = kind === 'spending' || (kind === 'transfer' && val('txDir') === 'out');
    return { value: { name: who.typed, business: who.business, kind, amount: out ? -amt : amt, date: val('txDate'), account: val('txAcct'), category, parts } };
  };
})();
