/* Bills & Subscriptions: tabs for bills, subscriptions, trials and canceled; trial ending banner; kids'
   suggestions for adults to say yes or no to; detail sheets with the Kids can see switch, history,
   users and cancel link. Kids see only items marked visible, with no account, card or payer
   (decision 54), and suggest instead of change. A card or loan bill names its card or loan account (decision 75); a payment found
   in the paying account shows on the bill until Mark Paid (decisions 71-72). An unpaid bill past its due
   date shows how many days overdue it is (decision 73). Parts paid from any account, each found by
   the business's charge descriptors, leave the bill due with what's left until it's paid in full (decision 74).
   Every subscription's row names who uses it (decision 146). Suggestions and the Bills tab's paid bills fold into headings with counts (decision 107). Plan: docs/plan/03-money.md ("Bills and subscriptions", "Trials") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const SHOW = 7; // subscriptions before Show More, soonest charge first, to keep the screen under 1250px (decision 84)
  const SUG = { paid: 'Marked paid', amount: 'Changed amount', note: 'Note', notUsed: 'Not used' };

  const find = (data, id) => data.bills.find((b) => b.id === id) || data.subs.find((s) => s.id === id);
  const lead = (c, x) => CC.leadOf(x, c.v.business(x));
  const hiddenTag = (c, x) => (c.v.adult && !x.kids ? ` <span class="tag">${ui.ic('eyeoff')}Adults only</span>` : '');

  const appOf = (x) => (x.app === true ? CC.businessOf(x).name : x.app); // true: called what its business is
  const overdueText = (n) => `${n} ${n === 1 ? 'day' : 'days'} overdue`;
  const overdueTag = (c, b) => { const n = CC.daysOverdue(b, c.data.today); return n ? `<span class="tags"><span class="tag warn">${ui.ic('flag')}${overdueText(n)}</span></span>` : ''; };
  const foundText = (t) => `${ui.money(-t.amount)} ${ui.esc(CC.nameOf(t))}${t.pending ? ' (pending)' : ''}, ${ui.date(t.date)}`;
  const acctText = (v, id) => { const a = CC.find(CC.data, 'account', id); return a ? `${ui.esc(a.name)} · ${CC.accountLabel(v, a)}` : ''; };
  const soFar = (b) => `Paid ${ui.money(CC.billPaidSoFar(b))} of ${ui.money(b.amount)} · ${ui.money(CC.billLeft(b))} left`;
  function billRow(c, b) {
    const f = c.v.billFound[b.id] || [];
    const sub = (b.paid && b.due > c.data.today ? `Paid ${ui.date(b.paid)} · next ${ui.date(b.due)}` : `Due ${ui.date(b.due)} · ${b.repeat}`)
      + (overdueTag(c, b))
      + ((b.parts || []).length ? `<span class="found">${soFar(b)}</span>` : '')
      + f.map((t) => `<span class="found"><b>Payment found:</b> ${foundText(t)}</span>`).join('');
    return ui.row({ lead: lead(c, b), title: ui.esc(c.v.nameOf(b)) + hiddenTag(c, b), sub, amt: ui.money(b.amount), act: 'item', attrs: `data-id="${b.id}"` });
  }
  function subRow(c, s) {
    const tags = [];
    if (s.was) tags.push(`<span class="tag warn">${ui.ic('flag')}Price up from ${ui.money(s.was)}</span>`);
    const nu = (s.notUsedBy || []).map((id) => c.v.person(id).name);
    if (nu.length) tags.push(`<span class="tag inf">Not used: ${nu.join(', ')}</span>`);
    const sub = s.canceled ? `Canceled ${ui.dateY(s.canceled)}`
      : s.trialEnds ? `Trial ends ${ui.dateY(s.trialEnds)}`
      : `Next charge: ${ui.dateY(s.next)}`;
    return ui.row({ lead: lead(c, s), title: ui.esc(c.v.nameOf(s)) + hiddenTag(c, s), sub: CC.usersLine(c.v, s) + sub + (tags.length ? `<span class="tags">${tags.join('')}</span>` : ''), amt: `${ui.money(s.amount)}${CC.per(s)}`, act: 'item', attrs: `data-id="${s.id}"` });
  }

  function suggestions(c) {
    const { v, data } = c;
    if (!v.suggestions.length) return '';
    return `${foldH(c, 'sug', 'Suggestions', v.suggestions.length)}${!c.st.bOpen?.sug ? '' : `<div class="rows">${v.suggestions.map((g) => {
      const p = v.person(g.by), x = find(data, g.item);
      const what = g.kind === 'amount' ? `${SUG.amount}: ${ui.money(g.amount)}` : g.kind === 'note' ? `${SUG.note}: “${ui.esc(g.text)}”` : SUG[g.kind];
      return `<div class="row sug">${ui.av(p, 'sm')}<span class="t"><b>${ui.esc(v.nameOf(x))}${x.users ? ` · ${ui.esc(CC.usersText(v, x))}` : ''}</b><span>${p.name} · ${what}</span></span><span class="btns"><button class="btn p sm tap" type="button" data-yes="${g.id}">Yes</button><button class="btn s sm tap" type="button" data-no="${g.id}">No</button></span></div>`;
    }).join('')}</div>`}`;
  }

  // A heading folded with its count; tap opens it in place (decision 85's fold)
  function foldH(c, key, label, n) {
    const open = !!c.st.bOpen?.[key];
    return `<button class="sec-h fold tap" type="button" id="bf-${key}" data-bf="${key}" aria-expanded="${open}"><span>${label}<span class="n">${n}</span></span><span class="fr">${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>`;
  }

  function trialBanner(c) {
    const t = c.v.subs.filter((s) => s.trialEnds && !s.canceled && ui.daysUntil(s.trialEnds, c.data.today) <= 14);
    if (!t.length) return '';
    const s = t[0], d = ui.daysUntil(s.trialEnds, c.data.today);
    return `<button class="hero trial tap" type="button" data-act="item" data-id="${s.id}">${ui.ic('hourglass')}<span><b>${t.length} Trial Ending Soon</b><span class="sub">${ui.esc(c.v.nameOf(s))} · ${d} days remaining</span></span></button>`;
  }

  const descriptors = (x) => { const b = CC.businessOf(x); return x.descriptor ? [x.descriptor] : b ? [...b.words, ...(b.online || [])] : []; };
  function detail(c, x) {
    const { v, data } = c;
    const isSub = !!data.subs.find((s) => s.id === x.id);
    const acct = CC.find(data, 'account', x.account);
    const kv = [];
    if (isSub) {
      if (x.canceled) kv.push(['Canceled', ui.dateY(x.canceled)]);
      else kv.push(['Next charge', ui.dateY(x.next)]);
      if (x.trialEnds) kv.push(['Trial ends', ui.dateY(x.trialEnds)]);
      if (v.showPayment) kv.push(['Card', `${acct.name} · ${CC.accountLabel(v, acct)}`], ['Payer', v.person(x.payer).name]);
      kv.push(['Users', x.users.map((id) => { const p = v.person(id); return `<span class="who">${ui.dot(p)}${p.name}</span>`; }).join(' ')]);
      kv.push(['Used on', ui.esc(x.used)]);
      if (x.app) kv.push(['Phone app', ui.esc(appOf(x))]);
    } else {
      kv.push(['Repeat', x.repeat], [x.paid && x.due > data.today ? 'Next due' : 'Due', ui.dateY(x.due)]);
      if (CC.daysOverdue(x, data.today)) kv.push(['Overdue', overdueText(CC.daysOverdue(x, data.today))]);
      if (x.paid) kv.push(['Paid', ui.dateY(x.paid)]);
      if (v.showPayment) kv.push(['Paid from', `${acct.name} · ${CC.accountLabel(v, acct)}`], ['Payer', v.person(x.payer).name]);
      const loan = v.showPayment && x.toAccount && CC.find(data, 'account', x.toAccount);
      if (loan) kv.push([loan.kind === 'card' ? 'Card account' : 'Loan account', `${ui.esc(loan.name)} · ${CC.accountLabel(v, loan)}`]);
      if ((x.parts || []).length) kv.push(['Paid so far', `${ui.money(CC.billPaidSoFar(x))} of ${ui.money(x.amount)}`], ['Left', ui.money(CC.billLeft(x))]);
      (v.billFound[x.id] || []).forEach((t) => kv.push(['Payment found', `${foundText(t)}<small class="muted" style="display:block">${acctText(v, t.account)}</small>`]));
    }
    const notes = (x.notes || []).map((n) => `<div><dt>Note · ${v.person(n.by).name}</dt><dd>“${ui.esc(n.text)}”</dd></div>`).join('');
    const hist = !isSub && x.history ? `${ui.sec('History')}<div class="card pad"><dl class="kv">${x.history.map(([d, a, from]) => `<div><dt>${ui.dateY(d)}${v.showPayment && from ? `<small class="muted" style="display:block">${acctText(v, from)}</small>` : ''}</dt><dd>${ui.money(a)}</dd></div>`).join('')}</dl></div>` : '';
    // What its charges look like on any account: its business's charge descriptors (decision 74), or its own, when another
    // bill or subscription is with the same business
    const stmts = !isSub && v.adult && CC.businessOf(x) ? `${ui.sec('Name on your bank statement')}<div class="card pad">${descriptors(x).length ? `<div>${descriptors(x).map(ui.esc).join(', ')}</div>` : ''}
        <div class="stmt-add"><label class="field"><span>Name on your bank statement</span><input id="stName" type="text" autocomplete="off"></label>
        <button class="btn s w tap" type="button" data-do="stmt">Save</button></div></div>` : '';
    const actions = v.adult
      ? `<div class="card pad">${ui.kidsSwitch(x.id, x.kids)}</div>
         <div class="btns">${!isSub && !(x.paid && x.due > data.today) ? '<button class="btn p tap" type="button" data-do="paid">Mark Paid</button>' : ''}${isSub && !x.canceled ? `<a class="btn s tap" href="#" data-do="cancel">${ui.ic('link')}Cancel Link</a>` : ''}</div>
         <div id="payForm"></div>`
      : `<div class="btns kidbtns">${isSub
          ? '<button class="btn p tap" type="button" data-sug="notUsed">Not Used</button><button class="btn s tap" type="button" data-sug="note">Add Note</button>'
          : `${x.paid && x.due > data.today ? '' : '<button class="btn p tap" type="button" data-sug="paid">Mark Paid</button>'}<button class="btn s tap" type="button" data-sug="amount">Flag Changed Amount</button><button class="btn s tap" type="button" data-sug="note">Add Note</button>`}</div>
         <div id="sugForm"></div>`;
    return `<div class="card pad dhead">${lead(c, x)}<div style="flex:1"><div style="font:700 28px var(--font-display);font-variant-numeric:tabular-nums">${ui.money(x.amount)}${isSub ? `<small class="muted">${CC.per(x)}</small>` : ''}</div>${x.was ? `<span class="tag warn">${ui.ic('flag')}Price up from ${ui.money(x.was)}</span>` : ''}</div></div>
      <div class="card pad"><dl class="kv">${kv.map(([k, val]) => `<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}${notes}</dl></div>
      ${actions}${stmts}${hist}`;
  }

  function open(c, id) {
    const x = find(c.data, id);
    c.app.sheet(ui.esc(c.v.nameOf(x)), detail(c, x), (body, close) => {
      body.querySelector('[data-kids]')?.addEventListener('change', (e) => { x.kids = e.target.checked; c.app.refresh(); });
      const done = (full, before) => { close(); c.app.refresh(); c.app.toast(full ? 'Bill marked paid' : 'Payment recorded', () => { Object.keys(x).forEach((k) => delete x[k]); Object.assign(x, before); }); };
      body.querySelector('[data-do=paid]')?.addEventListener('click', () => {
        const before = JSON.parse(JSON.stringify(x));
        // Payments found are recorded on the bank's days, for the bank's amounts, from their accounts
        const f = c.v.billFound[x.id] || [];
        if (f.length) { let full = false; f.forEach((t) => { full = CC.recordPart(c.data, x, { date: t.date, amount: -t.amount, account: t.account, tx: t.id }) || full; }); done(full, before); return; }
        const form = body.querySelector('#payForm');
        form.innerHTML = `<label class="field"><span>Amount</span><input id="pyAmt" type="text" inputmode="decimal" value="${CC.billLeft(x).toFixed(2)}"></label>
          <label class="field"><span>Paid from</span><select id="pyFrom">${payAccounts(c.v).map((a) => `<option value="${a.id}"${a.id === x.account ? ' selected' : ''}>${ui.esc(a.name)} · ${CC.accountLabel(c.v, a)}</option>`).join('')}</select></label>
          <label class="field"><span>Paid on</span><input id="pyDate" type="date" value="${c.data.today}"></label>
          <button class="btn p w tap" type="button" id="pySave">Save</button>`;
        form.querySelector('#pyAmt').focus();
        form.querySelector('#pySave').addEventListener('click', () => {
          const n = parseFloat(form.querySelector('#pyAmt').value.replace(/[$,]/g, ''));
          if (!(n > 0)) return;
          done(CC.recordPart(c.data, x, { date: form.querySelector('#pyDate').value || c.data.today, amount: Math.round(n * 100) / 100, account: form.querySelector('#pyFrom').value }), before);
        });
      });
      body.querySelector('[data-do=stmt]')?.addEventListener('click', () => {
        const n = body.querySelector('#stName').value.trim();
        if (!n) return;
        const b = CC.businessOf(x), was = b.words;
        b.words = CC.charges.descriptors([...was, n].join(','));
        c.app.toast('Saved', () => { b.words = was; });
        close(); c.app.refresh(); open(c, x.id);
      });
      body.querySelector('[data-do=cancel]')?.addEventListener('click', (e) => e.preventDefault());
      body.querySelectorAll('[data-sug]').forEach((b) => b.addEventListener('click', () => {
        const kind = b.dataset.sug;
        if (kind === 'paid' || kind === 'notUsed') { send(c, x, { kind }); close(); return; }
        const form = body.querySelector('#sugForm');
        form.innerHTML = kind === 'amount'
          ? `<label class="field"><span>New amount</span><input id="sgAmt" type="text" inputmode="decimal" value="${x.amount.toFixed(2)}"></label><button class="btn p w tap" type="button" id="sgSend">Send</button>`
          : `<label class="field"><span>Note</span><textarea id="sgNote"></textarea></label><button class="btn p w tap" type="button" id="sgSend">Send</button>`;
        form.querySelector('input,textarea').focus();
        form.querySelector('#sgSend').addEventListener('click', () => {
          if (kind === 'amount') {
            const n = parseFloat(form.querySelector('#sgAmt').value.replace(/[$,]/g, ''));
            if (!(n > 0)) return;
            send(c, x, { kind, amount: n });
          } else {
            const t = form.querySelector('#sgNote').value.trim();
            if (!t) return;
            send(c, x, { kind, text: t });
          }
          close();
        });
      }));
    }, c.v.adult ? () => edit(c, x) : null);
  }

  const payAccounts = (v) => v.accounts.filter((a) => ['checking', 'savings', 'card'].includes(a.kind) && a.owners.every((o) => v.person(o).adult));

  function send(c, x, s) {
    const g = { id: 'sg' + Date.now(), by: c.v.viewer.id, item: x.id, ...s };
    c.data.suggestions.push(g);
    c.app.toast("Waiting for an adult's yes", () => { c.data.suggestions.splice(c.data.suggestions.indexOf(g), 1); });
  }

  function decide(c, id, yes) {
    const list = c.data.suggestions, i = list.findIndex((g) => g.id === id), g = list[i];
    const x = find(c.data, g.item);
    const before = JSON.parse(JSON.stringify(x));
    list.splice(i, 1);
    if (yes) {
      if (g.kind === 'paid') CC.recordPart(c.data, x, { date: c.data.today, amount: CC.billLeft(x), account: x.account });
      if (g.kind === 'amount') x.amount = g.amount;
      if (g.kind === 'note') (x.notes ||= []).push({ by: g.by, text: g.text });
      if (g.kind === 'notUsed') (x.notUsedBy ||= []).push(g.by);
    }
    c.app.refresh();
    c.app.toast(yes ? 'Accepted' : 'Declined', () => { list.splice(i, 0, g); Object.keys(x).forEach((k) => delete x[k]); Object.assign(x, before); });
  }

  const itemOf = (x) => ({ kind: x.users ? 'sub' : 'bill', rec: x });

  // Others with the same business, which only a charge descriptor of its own can tell apart
  const sharing = (x) => { const b = CC.businessOf(x); return !!b && [...CC.data.bills, ...CC.data.subs].some((y) => y !== x && CC.businessOf(y) === b); };
  // Adding, or changing x
  function form(c, x) {
    const { v } = c;
    const opt = (a, on) => `<option value="${a.id}"${a.id === on ? ' selected' : ''}>${ui.esc(a.name)} · ${CC.accountLabel(v, a)}</option>`;
    // A canceled one can still name an archived account
    const usual = x && CC.find(CC.data, 'account', x.account);
    const payFrom = [...payAccounts(v), ...(usual && !payAccounts(v).includes(usual) ? [usual] : [])];
    const loans = v.accounts.filter((a) => (a.kind === 'loan' || a.kind === 'card') && a.owners.every((o) => v.person(o).adult));
    const isSub = !!x?.users, sel = (on) => (on ? ' selected' : '');
    const text = (id, label, val, more = 'type="text" autocomplete="off"') => `<label class="field"><span>${label}</span><input id="${id}" ${more} value="${ui.esc(val ?? '')}"></label>`;
    return `${x ? '' : ui.tabs('addKind', [['bill', 'Bill'], ['sub', 'Subscription']], 'bill')}
      <div class="fields" id="nbBizBox"${x?.toAccount ? ' hidden' : ''}>${CC.bizField(c, 'nbBiz', { label: 'Business', cur: x?.business, none: 'None' })}</div>
      ${text('nbName', 'Name', x?.name)}
      ${text('nbAmt', 'Amount', x?.amount.toFixed(2), 'type="text" inputmode="decimal"')}
      <label class="field"><span>Repeat</span><select id="nbRepeat">${['Monthly', 'Yearly', 'One time'].map((r) => `<option${sel(x?.repeat === r)}>${r}</option>`).join('')}</select></label>
      ${text('nbDue', 'Due', x ? (isSub ? x.next : x.due) : '2027-01-01', 'type="date"')}
      <div class="only-sub fields"${isSub ? '' : ' hidden'}>
        ${text('nbTrial', 'Trial ends', x?.trialEnds, 'type="date"')}
        <fieldset class="field whose" id="nbUsers"><legend>Users</legend>${CC.data.people.map((p) => `<label><input type="checkbox" value="${p.id}"${x?.users?.includes(p.id) ? ' checked' : ''}>${ui.av(p)}${ui.esc(p.name)}</label>`).join('')}</fieldset>
        ${text('nbUsed', 'Used on', x?.used)}
        ${text('nbApp', 'Phone app', x && appOf(x))}
        ${text('nbLink', 'Cancel link', x?.link, 'type="url" autocomplete="off"')}
      </div>
      <label class="field"><span>Paid from</span><select id="nbFrom">${payFrom.map((a) => opt(a, x?.account)).join('')}</select></label>
      <label class="field"><span>Payer</span><select id="nbPayer">${CC.data.people.filter((p) => p.adult).concat(x && !CC.data.people.some((p) => p.id === x.payer) ? [v.person(x.payer)] : []).map((p) => `<option value="${p.id}"${sel(p.id === (x ? x.payer : v.viewer.id))}>${ui.esc(p.name)}</option>`).join('')}</select></label>
      <label class="field only-bill"${isSub ? ' hidden' : ''}><span>Card or loan account</span><select id="nbLoan"><option value="">None</option>${loans.map((a) => opt(a, x?.toAccount)).join('')}</select></label>
      ${x ? (sharing(x) ? text('nbDesc', 'Charge descriptor', x.descriptor) : '') : text('nbStmt', 'Name on your bank statement')}
      ${x ? '' : `<div class="card pad">${ui.kidsSwitch('new', true)}</div>`}
      <p class="err" role="alert" id="nbErr"></p>
      <button class="btn p w tap" type="button" data-save>${x ? 'Save' : `${ui.ic('plus')}Add`}</button>
      ${x ? CC.keep.buttons(c, itemOf(x)) : ''}`;
  }

  // What was typed, or null with the error shown. A field left empty is taken off the record.
  function readForm(c, body, isSub) {
    const val = (id) => body.querySelector(id).value.trim();
    const name = val('#nbName'), amount = Math.round(parseFloat(val('#nbAmt').replace(/[$,]/g, '')) * 100) / 100, date = val('#nbDue');
    const loan = !isSub && val('#nbLoan'), users = [...body.querySelectorAll('#nbUsers :checked')].map((b) => b.value);
    const err = !name && !loan && !body.querySelector('#nbBiz').value ? 'Name is required' : !(amount > 0) ? 'Amount is required' : !date ? 'Due date is required' : isSub && !users.length ? 'Select who uses it' : '';
    body.querySelector('#nbErr').textContent = err;
    if (err) return null;
    const biz = loan ? { undo() {} } : CC.bizPicked(c, body, 'nbBiz', isSub ? { category: 'Subscription' } : {});
    if (biz.error) { body.querySelector('#nbErr').textContent = biz.error; return null; }
    const called = CC.find(CC.data, 'business', loan ? CC.find(CC.data, 'account', loan).business : biz.id)?.name;
    const desc = body.querySelector('#nbDesc'), app = val('#nbApp');
    readForm.undo = biz.undo;
    const both = { name: name && name !== called ? name : undefined, business: biz.id, ...(desc && { descriptor: desc.value.trim().toUpperCase() || undefined }), amount, repeat: val('#nbRepeat'), account: val('#nbFrom'), payer: val('#nbPayer') };
    return isSub ? { ...both, next: date, trialEnds: val('#nbTrial') || undefined, users, used: val('#nbUsed'), app: app && app === called ? true : app || undefined, link: val('#nbLink') || undefined }
      : { ...both, due: date, toAccount: loan || undefined };
  }

  // A card or loan bill's business is its account's
  function bindForm(body) {
    CC.views.businesses.bindPick(body, 'nbBiz');
    body.querySelector('#nbLoan').addEventListener('change', (e) => { body.querySelector('#nbBizBox').hidden = !!e.target.value; });
  }
  // The pencil on a bill or subscription, with Archive and Delete (decision 148). Payments and history stay as they are.
  function edit(c, x) {
    c.app.sheet(`Edit ${ui.esc(c.v.nameOf(x))}`, form(c, x), (body, close) => { bindForm(body); CC.keep.bind(body, c, itemOf(x)); body.querySelector('[data-save]').addEventListener('click', () => {
      const n = readForm(c, body, !!x.users), undo = readForm.undo;
      if (!n) return;
      const before = { ...x };
      Object.assign(x, n);
      close(); c.app.refresh();
      c.app.toast('Saved', () => { Object.keys(x).forEach((k) => delete x[k]); Object.assign(x, before); undo(); });
    }); });
  }

  CC.pages.bills = {
    tab: 'money',
    back: 'money',
    title: 'Bills & Subscriptions',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="addBill" aria-label="Add bill or subscription">${ui.ic('plus')}</button>` : '<span></span>'),
    render(c) {
      const { v, st } = c;
      const tab = st.tab || 'bills';
      const active = v.subs.filter((s) => !s.canceled && !s.trialEnds).sort((a, b) => (a.next < b.next ? -1 : 1));
      const shown = st.moreSubs ? active.length : SHOW;
      const isPaid = (b) => b.paid && b.due > c.data.today;
      const byDue = [...v.bills].sort((a, b) => (a.due < b.due ? -1 : 1));
      const paid = byDue.filter(isPaid);
      const lists = {
        bills: byDue.filter((b) => !isPaid(b)).map((b) => billRow(c, b)),
        subs: active.slice(0, shown).map((s) => subRow(c, s)),
        trials: v.subs.filter((s) => s.trialEnds && !s.canceled).map((s) => subRow(c, s)),
        canceled: v.subs.filter((s) => s.canceled).map((s) => subRow(c, s)),
      };
      const emptyText = { bills: 'No bills', subs: 'No subscriptions', trials: 'No trials', canceled: 'No canceled subscriptions' };
      return `${suggestions(c)}
        ${ui.tabs('tab', [['bills', 'Bills'], ['subs', 'Subscriptions'], ['trials', 'Trials'], ['canceled', 'Canceled']], tab)}
        <div class="rows">${lists[tab].length ? lists[tab].join('') : ui.empty('bill', emptyText[tab])}</div>
        ${tab === 'subs' && active.length > shown ? '<button class="btn s w tap" type="button" data-more>Show More</button>' : ''}
        ${tab === 'bills' && paid.length ? `${foldH(c, 'paid', 'Paid', paid.length)}${c.st.bOpen?.paid ? `<div class="rows">${paid.map((b) => billRow(c, b)).join('')}</div>` : ''}` : ''}
        ${trialBanner(c)}`;
    },
    bind(m, c) {
      m.querySelector('[data-more]')?.addEventListener('click', () => { c.st.moreSubs = true; c.app.refresh(); });
      m.querySelectorAll('[data-bf]').forEach((b) => b.addEventListener('click', () => { c.st.bOpen = { ...c.st.bOpen, [b.dataset.bf]: !c.st.bOpen?.[b.dataset.bf] }; c.app.refresh(); }));
      m.querySelectorAll('[data-act=item]').forEach((b) => b.addEventListener('click', () => open(c, b.dataset.id)));
      m.querySelectorAll('[data-yes]').forEach((b) => b.addEventListener('click', () => decide(c, b.dataset.yes, true)));
      m.querySelectorAll('[data-no]').forEach((b) => b.addEventListener('click', () => decide(c, b.dataset.no, false)));
      document.getElementById('addBill')?.addEventListener('click', () => c.app.sheet('Add', form(c), (body, close) => {
        bindForm(body);
        let isSub = false;
        body.querySelectorAll('[data-chip=addKind]').forEach((b) => b.addEventListener('click', () => {
          body.querySelectorAll('[data-chip=addKind]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
          isSub = b.dataset.v === 'sub';
          body.querySelector('.only-sub').hidden = !isSub;
          body.querySelector('#nbBizBox').hidden = !isSub && !!body.querySelector('#nbLoan').value;
          body.querySelectorAll('.only-bill').forEach((x) => { x.hidden = isSub; });
        }));
        body.querySelector('[data-save]').addEventListener('click', () => {
          const n = readForm(c, body, isSub), undo = readForm.undo;
          if (!n) return;
          const stmt = body.querySelector('#nbStmt').value.trim();
          const x = { id: 'n' + Date.now(), ...n, kids: body.querySelector('[data-kids]').checked, ...(isSub ? {} : { history: [] }) };
          const b = stmt && CC.businessOf(x), was = b?.words;
          if (b) b.words = CC.charges.descriptors([...was, stmt].join(','));
          const list = isSub ? c.data.subs : c.data.bills;
          list.push(x);
          close(); c.app.refresh(); c.app.toast('Added', () => { list.splice(list.indexOf(x), 1); if (b) b.words = was; undo(); });
        });
      }));
    },
  };
})();
