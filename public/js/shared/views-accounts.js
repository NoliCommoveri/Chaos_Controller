/* What Accounts, New Accounts, the account form and Settings › Bank Connection look like, shared by the app and the
   prototype so their words, order and marks can't differ. Amounts come in dollars, a card's or loan's as the amount
   owed. `person(id)` gives { name, color, adult } for an owner. Only markup: each side binds the taps itself.
   Plan: docs/plan/03-money.md ("Accounts, owners and balances", "SimpleFIN") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, V = (CC.views ||= {});
  const KIND_ICON = { checking: 'bank', savings: 'piggy', cash: 'cash', card: 'card', loan: 'coins', retirement: 'nest' };
  const GROUPS = [['checking', 'Checking'], ['savings', 'Savings'], ['cash', 'Cash'], ['card', 'Cards'], ['loan', 'Loans'], ['retirement', 'Retirement'], ['kids', 'Kids']];
  const KINDS = [['checking', 'Checking'], ['savings', 'Savings'], ['card', 'Credit Card'], ['loan', 'Loan'], ['retirement', 'Retirement'], ['cash', 'Cash']];
  // On an adult's All: Checking and Savings open, the rest folded into headings with counts (decisions 108, 133)
  const ORDER = ['checking', 'savings', 'kids', 'cash', 'card', 'loan', 'retirement'];
  const FOLDED = ['kids', 'cash', 'card', 'loan', 'retirement'];
  const TOTALED = ['cash', 'retirement', 'card', 'loan'];
  const FIRST_NEW = 5; // New Accounts shown before Show More, to stay under 1250px (decision 84)
  const A = (V.accounts = { KIND_ICON });

  // Whose it is, by the owner listed first
  A.label = (person, a) => {
    const names = a.owners.map(person).filter(Boolean);
    if (names.length > 1 && names.every((p) => p.adult)) return 'Joint Account';
    return names.length ? `${names[0].name}'s ${a.kind === 'card' ? 'Card' : a.kind === 'loan' ? 'Loan' : 'Account'}` : '';
  };
  // Accounts to choose from or named in a list: by kind as the form lists them, then by name, the largest first of two alike.
  // acct finds the account in each item; an item without one stays where it is.
  A.sorted = (list, acct = (x) => x) => {
    const at = (a) => KINDS.findIndex(([k]) => k === a.kind);
    const l = list.filter(acct).sort((p, q) => { const a = acct(p), b = acct(q); return at(a) - at(b) || a.name.localeCompare(b.name) || b.bank - a.bank; });
    return list.map((x) => (acct(x) ? l.shift() : x));
  };
  const group = (adult, person, a) => {
    const ps = a.owners.map(person).filter(Boolean);
    const kid = ps.find((p) => !p.adult); // a kid's screen lists accounts by kid, also one an adult is listed first on
    if (kid) return adult ? 'kids' : kid.id;
    return a.kind;
  };
  const row = (person, a) => {
    if (a.kind === 'retirement') return ui.row({ icon: KIND_ICON[a.kind], title: ui.esc(a.name), sub: `${ui.esc(person(a.owners[0])?.name ?? '')} · ${ui.esc(a.type)}`, amt: ui.money(a.bank), amtSub: `as of ${ui.date(a.asOf)}`, act: 'acct', attrs: `data-id="${a.id}"` });
    return ui.row({ icon: a.icon || KIND_ICON[a.kind], title: ui.esc(a.name), sub: ui.esc(A.label(person, a)), amt: ui.money(a.after), amtSub: a.kind === 'card' || a.kind === 'loan' ? 'owed' : '', act: 'acct', attrs: `data-id="${a.id}"` });
  };

  // Accounts the banks sent that nobody has added yet, at the top until each is added or hidden (decision 156)
  const newRows = (list, all) => (!list.length ? '' : `<h2 class="grp">New Accounts<span class="n">${list.length}</span></h2>
    <div class="rows">${(all ? list : list.slice(0, FIRST_NEW)).map((a) => ui.row({ icon: KIND_ICON[a.kind], title: ui.esc(a.name), sub: ui.esc(a.org), amt: ui.money(a.bank), act: 'newacct', attrs: `data-id="${ui.esc(a.id)}"` })).join('')}</div>
    ${!all && list.length > FIRST_NEW ? '<button class="btn s w tap" type="button" id="moreNew">Show More</button>' : ''}`);

  const oldest = (a, b) => (a.birthday || '9').localeCompare(b.birthday || '9') || a.name.localeCompare(b.name); // kids, as Family Members lists them
  // accounts: each with `after`, its main figure; fresh: [{ id, name, org, bank, kind }], adults only
  A.screen = ({ adult, person, accounts, fresh = [], filter, open = {}, allNew }) => {
    const kids = accounts.filter((a) => a.owners.some((o) => person(o) && !person(o).adult));
    const chipList = adult ? [['all', 'All'], ...GROUPS] : [['all', 'All'], ...[...new Set(kids.map((a) => group(false, person, a)))].map(person).sort(oldest).map((p) => [p.id, p.name])];
    const f = chipList.some(([k]) => k === filter) ? filter : 'all';
    const shown = accounts.filter((a) => f === 'all' || group(adult, person, a) === f);
    const label = (g) => (adult ? GROUPS.find((x) => x[0] === g)[1] : ui.esc(person(g).name));
    // Retirement (decision 69), Cards and Loans show their group's total, the sum of the balances on their rows (decision 109)
    const total = (g, l) => ((adult && g === 'kids') || TOTALED.includes(g) ? `<span class="amt grp-total">${ui.money(l.reduce((n, a) => n + a.after, 0))}</span>` : '');
    const order = adult ? ORDER : chipList.slice(1).map(([g]) => g);
    const groups = order.map((g) => [g, shown.filter((a) => group(adult, person, a) === g).sort((x, y) => y.after - x.after)]).filter(([, l]) => l.length);
    const folds = adult && f === 'all' ? FOLDED : [];
    const head = (g, l) => {
      if (!folds.includes(g)) return `<h2 class="grp">${label(g)}${total(g, l)}</h2>`;
      return `<button class="sec-h fold tap" type="button" id="af-${g}" data-af="${g}" aria-expanded="${!!open[g]}"><span>${label(g)}<span class="n">${l.length}</span></span><span class="fr">${total(g, l)}${ui.ic('chev', `chev${open[g] ? ' up' : ''}`)}</span></button>`;
    };
    const body = (g, l) => (folds.includes(g) && !open[g] ? '' : `<div class="rows">${l.map((a) => row(person, a)).join('')}</div>`);
    const waiting = f === 'all' ? newRows(fresh, allNew) : '';
    return `${ui.chips('acctKind', chipList, f)}
      ${waiting}${groups.length ? groups.map(([g, l]) => head(g, l) + body(g, l)).join('') : waiting ? '' : ui.empty('bank', 'No accounts')}`;
  };

  // ---------- one account ----------
  const owners = (person, a, one) => `<div><dt>${one ? 'Owner' : 'Owners'}</dt><dd>${a.owners.map(person).filter(Boolean).map((p) => `<span style="display:inline-flex;align-items:center;gap:6px;margin-left:10px">${ui.dot(p)}${ui.esc(p.name)}</span>`).join('')}</dd></div>`;
  const kv = (rows, last) => `<div class="card pad"><dl class="kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}${last}</dl></div>`;
  // a: { bank, ins, outs, logged, after, at }, at: when the bank's data is from, ready to show (decision 178); more: [[label, dollars]] after the pending lines (bills due, projected)
  A.balances = (person, a, more = []) => {
    const at = a.at ? [['As of', a.at]] : [];
    if (a.kind === 'retirement') return kv([['Balance', ui.money(a.bank)], ['As of', a.at || ui.dateY(a.asOf)], ['Type', ui.esc(a.type)]], owners(person, a, true));
    if (a.kind === 'loan') return kv([['Owed', ui.money(a.bank)], ...at], owners(person, a));
    if (a.kind === 'cash') return kv([['Balance', ui.money(a.bank)]], owners(person, a));
    // Pending deposits add and pending charges subtract (decision 66); each shows only when there is one
    const lines = a.kind === 'card'
      ? [['Owed', a.bank], ['Pending charges', a.outs], ...(a.logged ? [['Logged purchases', a.logged]] : []), ...(a.ins ? [['Pending credits', -a.ins]] : []), ['Owed after pending', a.after]]
      : [['Bank balance', a.bank], ...(a.ins ? [['Pending deposits', a.ins]] : []), ['Pending charges', -a.outs], ...(a.logged ? [['Logged purchases', -a.logged]] : []), ['Available', a.after]];
    return kv([...[...lines, ...more].map(([k, n]) => [k, ui.money(n)]), ...at], owners(person, a));
  };
  A.title = (person, a) => `${ui.esc(a.name)}<small class="muted" style="display:block;font:500 14px var(--font-body)">${ui.esc(A.label(person, a))}</small>`;

  // Before an adult's account becomes a kid's too, its past included (decision 159). accounts: [{ name, owners }], as they will be
  A.opens = (person, accounts) => `<dl class="kv flat named">${accounts.map((a) => `<div><dt>${ui.esc(a.name)}</dt><dd>${ui.esc(a.owners.map(person).filter(Boolean).map((p) => p.name).join(', '))}</dd></div>`).join('')}<div><dt>Kids’ access</dt><dd>Balance, all transactions, change history</dd></div></dl>
    <p class="err" role="alert" data-err></p>
    <div class="btns"><button class="btn s tap" type="button" data-cancel>Cancel</button><button class="btn p tap" type="button" data-ok>Change</button></div>`;
  A.OPENS = 'Change Owners';

  // ---------- adding and changing one ----------
  // banks: [{ id, name }], the businesses it may name as its bank or lender; balance: typed in by hand (undefined when the bank sends it)
  const field = (id, label, val, more = 'type="text" autocomplete="off"') => `<label class="field"><span>${label}</span><input id="${id}" ${more} value="${ui.esc(val ?? '')}"></label>`;
  const select = (id, label, opts, cur) => `<label class="field"><span>${label}</span><select id="${id}">${opts.map((o) => (Array.isArray(o) ? o : [o, o])).map(([x, l]) => `<option value="${ui.esc(x)}"${x === cur ? ' selected' : ''}>${ui.esc(l)}</option>`).join('')}</select></label>`;
  Object.assign(A, { field, select });
  // Kinds whose pending charges count, so the bank's balance may already have them in it (decision 177)
  const PENDS = ['checking', 'savings', 'card'];
  // fromBank: the bank gives the balance and its date, so neither is typed
  A.fields = ({ a, people, today, banks = [], fromBank }) => {
    const kind = a?.kind || 'checking';
    return `${field('acName', 'Name', a?.name)}
      <div class="field"><span>Kind</span>${ui.chips('acKind', KINDS, kind)}</div>
      <div class="fields" id="acRet"${kind === 'retirement' ? '' : ' hidden'}>${select('acType', 'Type', ['401(k)', 'IRA', 'Roth IRA'], a?.type)}${fromBank ? '' : field('acAsOf', 'As of', a?.asOf || today, 'type="date"')}</div>
      <div class="field"><span>Owners</span><div class="chips">${people.map((p) => `<button class="chip tap" type="button" data-own="${p.id}" aria-pressed="${!!a?.owners?.includes(p.id)}">${ui.dot(p)}${ui.esc(p.name)}</button>`).join('')}</div></div>
      ${banks.length ? `<div class="fields" id="acBankBox"${kind === 'cash' ? ' hidden' : ''}>${V.businesses.pick({ id: 'acBiz', label: 'Bank or lender', list: banks, cur: a?.business, none: 'None', other: 'Not Listed' })}</div>` : ''}
      ${fromBank ? `<div class="card pad" id="acPend"${PENDS.includes(kind) ? '' : ' hidden'}><label class="switch"><span>Balance includes pending charges</span><input type="checkbox" id="acNet"${a?.netted ? ' checked' : ''}><i aria-hidden="true"></i></label></div>` : field('acBal', 'Balance', a?.bank == null ? '' : (a.sent ?? a.bank).toFixed(2), 'type="text" inputmode="decimal"')}`;
  };
  A.bindFields = (body) => {
    if (body.querySelector('#acBiz')) V.businesses.bindPick(body, 'acBiz');
    const chips = [...body.querySelectorAll('[data-chip=acKind]')];
    chips.forEach((b) => b.addEventListener('click', () => {
      chips.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      body.querySelector('#acRet').hidden = b.dataset.v !== 'retirement';
      const bank = body.querySelector('#acBankBox'); if (bank) bank.hidden = b.dataset.v === 'cash';
      const pend = body.querySelector('#acPend'); if (pend) pend.hidden = !PENDS.includes(b.dataset.v);
    }));
    body.querySelectorAll('[data-own]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
  };
  // What was filled in: { error } or { value: { name, kind, owners, type?, asOf?, bank?, netted? } }
  A.read = (body, a, today) => {
    const val = (id) => body.querySelector('#' + id)?.value.trim();
    const kind = body.querySelector('[data-chip=acKind][aria-pressed=true]').dataset.v, picked = [...body.querySelectorAll('[data-own][aria-pressed=true]')].map((b) => b.dataset.own);
    // Whoever was listed first stays first: the account is shown under that name
    if (a?.owners) picked.sort((x, y) => (a.owners.indexOf(x) + 1 || 99) - (a.owners.indexOf(y) + 1 || 99));
    const typed = body.querySelector('#acBal'), bank = typed && Math.round(parseFloat(typed.value.replace(/[$,]/g, '')) * 100) / 100;
    const net = body.querySelector('#acNet');
    if (!val('acName')) return { error: 'Name is required' };
    if (!picked.length) return { error: 'Select an owner' };
    if (typed && !(bank >= 0)) return { error: 'Balance is required' };
    return { value: { name: val('acName'), kind, owners: picked, ...(typed && { bank }), ...(net && { netted: (PENDS.includes(kind) && net.checked) || undefined }),
      ...(kind === 'retirement' ? { type: val('acType'), ...(body.querySelector('#acAsOf') && { asOf: val('acAsOf') || today }) } : {}) } };
  };
  // Adding one the bank sent: its name and balance as the bank has them, then the form. existing: [{ id, name, kind, owners }],
  // accounts here that this may be (decision 158); picking one leaves nothing else to fill in.
  A.setup = (b, people, existing = [], person) => `<dl class="kv flat"><div><dt>Bank</dt><dd>${ui.esc(b.org)}</dd></div><div><dt>Balance</dt><dd>${ui.money(b.bank)}</dd></div></dl>
    ${existing.length ? select('acSame', 'Existing account', [['', 'None'], ...A.sorted(existing).map((a) => [a.id, `${a.name} · ${A.label(person, a)}`])], '') : ''}
    <div class="fields" id="acNew">${A.fields({ a: b, people, fromBank: true })}</div>
    <p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${ui.ic('plus')}Add Account</button><button class="btn s w tap" type="button" data-hide>${ui.ic('eyeoff')}Hide</button>`;
  A.bindSetup = (body) => {
    A.bindFields(body);
    body.querySelector('#acSame')?.addEventListener('change', (e) => {
      const same = !!e.target.value;
      body.querySelector('#acNew').hidden = same;
      body.querySelector('[data-save]').innerHTML = same ? 'Match Account' : `${ui.ic('plus')}Add Account`;
      body.querySelector('[data-err]').textContent = '';
    });
  };
  A.same = (body) => body.querySelector('#acSame')?.value || '';

  // ---------- Settings › Bank Connection ----------
  const STATUS = { new: 'Connected', ok: 'Connected', warning: 'Connected', failed: 'Last Check Failed', renew: 'Subscription Expired', disabled: 'Access Revoked', nokey: 'Reconnect Required' };
  A.status = (s) => (!s?.connected ? 'Not Connected' : s.accounts === 0 && ['ok', 'warning'].includes(s.status) ? 'No Accounts Received' : STATUS[s.status] ?? 'Connected');
  // Why the last check brought nothing, from the Worker's codes (worker/src/bank.js, whyFailed)
  const WHY = { 'app.key': 'BANK_KEY does not match this connection', 'app.noanswer': 'SimpleFIN did not respond', 'app.unreadable': 'SimpleFIN’s response could not be read', 'app.empty': 'SimpleFIN’s response held no accounts' };
  A.why = (codes) => (codes || '').split(', ').map((c) => WHY[c] ?? (c.startsWith('http.') ? `SimpleFIN returned error ${ui.esc(c.slice(5))}` : '')).find(Boolean) ?? '';
  const phoneFault = (f) => (!f ? '' : f === 'unopened' ? 'Bank data could not be opened on this phone' : `Bank data could not be loaded on this phone (${ui.esc(f)})`);
  const why = (x) => (x.signIn ? 'Sign in again at SimpleFIN' : x.missing ? 'Not in the last check' : `${x.org ? `${ui.esc(x.org)} · ` : ''}Last updated ${ui.date(x.since)}`);
  const token = (label) => `<label class="field"><span>Setup token</span><textarea id="bkToken" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea></label>
    <p class="err" role="alert" id="bkErr"></p><button class="btn p w tap" type="button" data-connect>${label}</button>
    <a class="btn s w tap" href="https://bridge.simplefin.org/" target="_blank" rel="noopener noreferrer">${ui.ic('link')}Open SimpleFIN</a>`;
  // state: { connected, status, accounts, codes }; lastCheck, and lastOk when that one failed: ready to show; waiting: how
  // many New Accounts; fault: this phone's own problem; messages: SimpleFIN's, [{ name, msg, code }], folded unless open;
  // attention: [{ name, signIn }|{ name, missing }|{ name, org, since }]; hidden: [{ id, name, org }];
  // dates: [{ name, sub, at }], each balance's own date and time, oldest first; the list is a pop-up (decision 178)
  A.bank = ({ state, lastCheck, lastOk, waiting = 0, fault, messages = [], open, attention, hidden, dates = [] }) => {
    if (!state?.connected) return token('Connect');
    const line = (k, x) => `<div><dt>${k}</dt><dd>${x}</dd></div>`, cause = A.why(state.codes), here = phoneFault(fault);
    const again = ['disabled', 'nokey'].includes(state.status);
    return `<div class="card pad"><dl class="kv"><div><dt>SimpleFIN</dt><dd>${A.status(state)}</dd></div><div><dt>Last check</dt><dd>${lastCheck}</dd></div>${lastOk ? line('Last successful check', lastOk) : ''}${state.accounts === 0 || (state.accounts && ['ok', 'warning'].includes(state.status)) ? line('Accounts received', state.accounts) : ''}${waiting ? line('New accounts', waiting) : ''}</dl>${cause ? `<p class="err" role="alert">${cause}</p>` : ''}${here ? `<p class="err" role="alert">${here}</p>` : ''}</div>
      ${again ? token('Reconnect') : `<p class="err" role="alert" id="bkErr"></p><button class="btn p w tap" type="button" id="bkCheck" data-check>${ui.ic('sync')}Check Now</button>`}
      ${attention.length ? `${ui.sec(`Needs Attention<span class="n">${attention.length}</span>`)}<div class="rows">${attention.map((x) => ui.row({ icon: 'bank', title: ui.esc(x.name), sub: why(x) })).join('')}</div>` : ''}
      ${dates.length ? `<div class="rows">${ui.row({ icon: 'calendar', title: 'Balance Dates', sub: `Oldest: ${dates[0].at || 'No date'}`, act: 'dates' })}</div>` : ''}
      ${messages.length ? `<button class="sec-h fold tap" type="button" id="bkMsgs" data-msgs aria-expanded="${!!open}"><span>SimpleFIN Messages<span class="n">${messages.length}</span></span><span class="fr">${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>${open ? `<div class="rows">${messages.map((x) => ui.row({ icon: 'bank', title: ui.esc(x.name), sub: `${x.msg ? `${ui.esc(x.msg)} · ` : ''}${ui.esc(x.code)}` })).join('')}</div>` : ''}` : ''}
      ${hidden.length ? `${ui.sec(`Hidden Accounts<span class="n">${hidden.length}</span>`)}<div class="rows">${hidden.map((x) => `<div class="row">${ui.ic(KIND_ICON[x.kind])}<span class="t"><b>${ui.esc(x.name)}</b><span>${ui.esc(x.org)}</span></span><button class="btn s sm tap" type="button" data-unhide="${ui.esc(x.id)}">Show</button></div>`).join('')}</div>` : ''}
      <button class="btn s w tap" type="button" data-disconnect>Disconnect</button>`;
  };
  A.dates = (dates) => `<div class="card pad"><dl class="kv named">${dates.map((x) => `<div><dt>${ui.esc(x.name)}<small class="muted" style="display:block">${ui.esc(x.sub)}</small></dt><dd>${x.at || 'No date'}</dd></div>`).join('')}</dl></div>`;
  A.disconnect = () => `<p class="err" role="alert" id="dcErr"></p><div class="btns"><button class="btn s tap" type="button" data-cancel>Cancel</button><button class="btn p tap" type="button" data-ok>Disconnect</button></div>`;
})();
