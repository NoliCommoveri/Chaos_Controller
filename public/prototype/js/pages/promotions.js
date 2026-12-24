/* Bank Promotions (adults only): tabs for bank bonuses and non-bank rewards (decision 53). Bonuses show
   progress rings, each requirement's count, days left, behind-pace warnings, "looks met" (never "met"),
   keep-open dates, fees, paid and missed, and the year's total earned for taxes. Paid promotions fold under
   Earned in the year with their count and total, missed ones under Missed with theirs (decision 115).
   Both are added, and edited, archived or deleted from the pencil (decision 148).
   Plan: docs/plan/03-money.md ("Bank and rewards promotions") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const STATUS = { progress: ['In progress', 'inf'], looksMet: ['Looks met', 'in'], paid: ['Paid', 'in'], missed: ['Missed', 'out'] };

  const pct = (p) => p.reqs.reduce((n, r) => n + Math.min(1, r.done / r.target), 0) / p.reqs.length;
  const val = (r, n) => (r.money ? (Number.isInteger(n) ? ui.whole(n) : ui.money(n)) : n.toLocaleString('en-US'));
  const tag = (p) => `<span class="tag ${STATUS[p.status][1]}">${STATUS[p.status][0]}</span>`;

  function reqs(p, today) {
    const left = ui.daysUntil(p.deadline, today);
    return p.reqs.map((r) => `<div class="req"><div class="l"><span>${ui.esc(r.kind)}</span><b>${val(r, r.done)} of ${val(r, r.target)}</b></div>${ui.meter(r.done / r.target, r.behind)}
      ${r.behind && p.status === 'progress' ? `<span class="tag warn" style="justify-self:start;margin-top:6px">${ui.ic('flag')}Need ${r.target - r.done} more by ${ui.date(p.deadline)}</span>` : ''}</div>`).join('')
      + (p.status === 'progress' ? `<div class="req"><div class="l"><span>Days left</span><b>${left}</b></div></div>` : '');
  }

  function card(c, p) {
    const { v, data } = c;
    return `<button class="card promo-card tap" type="button" data-promo="${p.id}">
        <div class="promo">${ui.ring(pct(p), `${Math.round(pct(p) * 100)} percent`, 72)}<div class="pt"><b>${ui.esc(p.title)}</b><span class="muted">${[ui.esc(bankOf(p)), v.person(CC.ownerOf(p)).name].filter(Boolean).join(' · ')}</span><span>${tag(p)}</span></div></div>
        ${p.status === 'progress' ? `<div>${reqs(p, data.today)}</div>` : `<div class="muted">${p.status === 'paid' ? `Paid ${ui.dateY(p.paidOn)} · ${ui.money(p.reward)}` : `Deadline ${ui.dateY(p.deadline)}`}</div>`}
      </button>`;
  }

  function detail(c, p) {
    const { v, data } = c;
    const a = p.account && CC.find(data, 'account', p.account);
    const rows = [['Reward', ui.money(p.reward)], ['Account', a ? `${a.name} · ${CC.accountLabel(v, a)}` : 'Not opened'], ['Owner', v.person(CC.ownerOf(p)).name], ['Started', ui.dateY(p.start)], ['Deadline', ui.dateY(p.deadline)]];
    if (p.keepOpen) rows.push(['Keep open until', ui.dateY(p.keepOpen)]);
    if (p.payout && p.status !== 'paid') rows.push(['Expected payout', ui.dateY(p.payout)]);
    if (p.paidOn) rows.push(['Paid', ui.dateY(p.paidOn)]);
    if (p.fee) rows.push(['Fees', ui.esc(p.fee)]);
    return `${p.offer ? `<div class="card pad">${ui.esc(p.offer)}</div>` : ''}
      <div class="card pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${ui.esc(bankOf(p))}</b>${tag(p)}</div>${reqs(p, data.today)}</div>
      <div class="card pad"><dl class="kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl></div>`;
  }

  const bankOf = (p) => CC.businessOf(p)?.name || ''; // its account's, or its own before one is opened
  const acctOpts = (c, kinds) => c.v.accounts.filter((a) => kinds.includes(a.kind) && a.owners.every((o) => c.v.person(o).adult)).map((a) => [a.id, `${a.name} · ${CC.accountLabel(c.v, a)}`]);
  const adultOpts = (c) => c.data.people.filter((p) => p.adult).map((p) => [p.id, p.name]);

  // Adding a promotion, or changing p. What's done so far comes from the account, so only targets are typed.
  function promoForm(c, p) {
    const F = CC.form, item = p && { kind: 'promo', rec: p };
    const lines = p ? p.reqs.map((r) => ({ ...r })) : [{ kind: '', target: null }];
    const KIND = [['money', 'Dollars'], ['count', 'Count']];
    const line = (r, i) => `<div class="card pad fields" data-req="${i}">${F.text(`rqKind${i}`, 'Requirement', r.kind)}
      <div class="dep2">${F.select(`rqUnit${i}`, 'Unit', KIND, r.money === false || (r.target && !r.money) ? 'count' : 'money')}${F.text(`rqTo${i}`, 'Target', r.target, 'type="text" inputmode="decimal"')}</div>
      <button class="btn s sm tap" type="button" data-rq="${i}">${ui.ic('close')}Remove</button></div>`;
    c.app.sheet(p ? `Edit ${ui.esc(p.title)}` : 'Add Promotion', `${F.text('prTitle', 'Promotion', p?.title)}
      <label class="field"><span>Offer</span><textarea id="prOffer">${ui.esc(p?.offer || '')}</textarea></label>
      ${F.money('prReward', 'Reward', p?.reward)}
      ${F.select('prAcct', 'Account', [['', 'Not Opened']].concat(acctOpts(c, ['checking', 'savings', 'card']).concat(p && !c.v.accounts.some((a) => a.id === p.account) ? [[p.account, CC.find(c.data, 'account', p.account).name]] : [])), p ? p.account || '' : c.v.accounts.find((a) => a.kind === 'checking')?.id)}
      <div id="prBank">${CC.bizField(c, 'prBiz', { label: 'Bank', cur: p?.business, none: 'Select' })}</div>
      <div id="prOwn">${F.select('prOwner', 'Owner', adultOpts(c), p?.owner || c.v.viewer.id)}</div>
      <div class="fields" id="prReqs"></div>
      <button class="btn s w tap" type="button" data-morereq>${ui.ic('plus')}Add Requirement</button>
      ${F.date('prStart', 'Started', p?.start || c.data.today)}
      ${F.date('prEnd', 'Deadline', p?.deadline)}
      ${F.date('prKeep', 'Keep open until', p?.keepOpen)}
      ${F.date('prPay', 'Expected payout', p?.payout)}
      ${F.text('prFee', 'Fees', p?.fee)}
      ${F.save(item, c, 'Add Promotion')}`, (body) => {
      // An account gives the owner, and the bank when it names one
      const acct = body.querySelector('#prAcct'), chosen = () => acct.value && CC.find(c.data, 'account', acct.value);
      const fit = () => { body.querySelector('#prOwn').hidden = !!chosen(); body.querySelector('#prBank').hidden = !!chosen()?.business; };
      acct.addEventListener('change', fit); fit();
      CC.views.businesses.bindPick(body, 'prBiz');
      const box = body.querySelector('#prReqs');
      const read = () => lines.forEach((r, i) => {
        r.kind = box.querySelector(`#rqKind${i}`).value.trim(); r.money = box.querySelector(`#rqUnit${i}`).value === 'money';
        r.target = parseFloat(box.querySelector(`#rqTo${i}`).value.replace(/[$,]/g, '')) || null;
      });
      const draw = () => {
        box.innerHTML = lines.map(line).join('');
        box.querySelectorAll('[data-rq]').forEach((b) => b.addEventListener('click', () => { read(); lines.splice(+b.dataset.rq, 1); draw(); }));
      };
      draw();
      body.querySelector('[data-morereq]').addEventListener('click', () => { read(); lines.push({ kind: '', target: null }); draw(); box.querySelector(`#rqKind${lines.length - 1}`).focus(); });
      F.bindSave(body, c, item, (val) => {
        read();
        const n = { title: val('prTitle'), offer: val('prOffer'), reward: F.num(val('prReward')), account: val('prAcct') || undefined, owner: chosen() ? undefined : val('prOwner'), start: val('prStart'), deadline: val('prEnd'), keepOpen: val('prKeep') || undefined, payout: val('prPay') || undefined, fee: val('prFee') || undefined };
        const err = !n.title ? 'Promotion is required' : !chosen()?.business && !val('prBiz') ? 'Bank is required' : !(n.reward > 0) ? 'Reward is required' : !n.start ? 'Started is required' : !n.deadline ? 'Deadline is required'
          : !lines.length || lines.some((r) => !r.kind || !(r.target > 0)) ? 'Enter each requirement and its target' : '';
        if (err) return err;
        n.reqs = lines.map((r) => ({ ...r, done: r.done || 0 }));
        const a = chosen(), biz = a?.business ? { undo() {} } : CC.bizPicked(c, body, 'prBiz');
        if (biz.error) return biz.error;
        n.business = a ? undefined : biz.id;
        if (a && biz.id) a.business = biz.id;
        const undo = () => { if (a && biz.id) delete a.business; biz.undo(); };
        if (p) F.change(c, p, n, 'Saved', undo); else F.add(c, c.data.promos, { id: 'pr' + Date.now(), ...n, status: 'progress' }, 'Promotion added', undo);
      });
    });
  }

  const rewardBal = (r) => (r.money ? ui.money(r.balance) : `${r.balance.toLocaleString('en-US')} pts`);
  function openReward(c, r) {
    const a = r.account && CC.find(c.data, 'account', r.account);
    c.app.sheet(ui.esc(CC.nameOf(r)), CC.form.details([['Balance', rewardBal(r)], ['Kind', ui.esc(r.kind)], ['Owner', ui.esc(c.v.person(CC.ownerOf(r)).name)], a && ['Card', `${ui.esc(a.name)} · ${CC.accountLabel(c.v, a)}`]]), null, () => rewardForm(c, r));
  }
  // Adding a reward balance, or changing r
  function rewardForm(c, r) {
    const F = CC.form, item = r && { kind: 'reward', rec: r };
    c.app.sheet(r ? `Edit ${ui.esc(CC.nameOf(r))}` : 'Add Reward', `${F.select('rwAcct', 'Card', [['', 'None'], ...acctOpts(c, ['card'])], r?.account || '')}
      <div class="fields" id="rwStore">${CC.bizField(c, 'rwBiz', { label: 'Store', cur: r?.business, none: 'Select' })}
        ${F.select('rwOwner', 'Owner', adultOpts(c), r?.owner || c.v.viewer.id)}</div>
      ${F.text('rwKind', 'Kind', r?.kind)}
      ${F.select('rwUnit', 'Unit', [['money', 'Dollars'], ['pts', 'Points']], r && !r.money ? 'pts' : 'money')}
      ${F.text('rwBal', 'Balance', r ? (r.money ? r.balance.toFixed(2) : r.balance) : '', 'type="text" inputmode="decimal"')}
      ${F.save(item, c, 'Add Reward')}`, (body) => {
      const card = body.querySelector('#rwAcct'), fit = () => { body.querySelector('#rwStore').hidden = !!card.value; };
      card.addEventListener('change', fit); fit();
      CC.views.businesses.bindPick(body, 'rwBiz');
      F.bindSave(body, c, item, (val) => {
      const n = { kind: val('rwKind'), money: val('rwUnit') === 'money', balance: F.num(val('rwBal')), owner: card.value ? undefined : val('rwOwner'), account: card.value || undefined };
      if (!n.account && !val('rwBiz')) return 'Card or store is required';
      if (!n.kind) return 'Kind is required';
      if (!(n.balance >= 0)) return 'Balance is required';
      const biz = n.account ? { undo() {} } : CC.bizPicked(c, body, 'rwBiz');
      if (biz.error) return biz.error;
      n.business = biz.id;
      if (r) F.change(c, r, n, 'Saved', biz.undo); else F.add(c, c.data.rewards, { id: 'rw' + Date.now(), ...n }, 'Reward added', biz.undo);
      });
    });
  }

  CC.pages.promotions = {
    tab: 'money',
    back: 'money',
    title: 'Bank Promotions',
    adultOnly: true,
    right: () => `<button class="ib tap" type="button" id="addPromo" aria-label="Add">${ui.ic('plus')}</button>`,
    render(c) {
      const { v, st, data } = c;
      const tab = st.tab || 'bonus';
      const tabs = ui.tabs('tab', [['bonus', 'Bank Bonuses'], ['rewards', 'Rewards']], tab);
      if (tab === 'rewards') {
        const cash = v.rewards.filter((r) => r.money).reduce((n, r) => n + r.balance, 0);
        return `${tabs}
          <div class="hero"><div class="lbl">Cashback and store rewards</div><div class="num">${ui.money(cash)}</div><div class="sub">${v.rewards.filter((r) => !r.money).map((r) => `${r.balance.toLocaleString('en-US')} pts`).join(' · ')}</div></div>
          <div class="rows">${v.rewards.map((r) => ui.row({ lead: r.account ? ui.ic('card') : CC.leadOf(r), title: ui.esc(CC.nameOf(r)), sub: `${v.person(CC.ownerOf(r)).name} · ${ui.esc(r.kind)}`, amt: rewardBal(r), act: 'reward', attrs: `data-rw="${r.id}"` })).join('') || ui.empty('gift', 'No rewards')}</div>`;
      }
      const live = v.promos.filter((p) => p.status === 'progress' || p.status === 'looksMet');
      const paid = v.promos.filter((p) => p.status === 'paid');
      const missed = v.promos.filter((p) => p.status === 'missed');
      // Paid promotions fold under Earned with their count and the year's total; missed ones under Missed (decision 115)
      const fold = (key, label, right, body) => { const o = !!st.prOpen?.[key];
        return `<button class="sec-h fold tap" type="button" id="pr-${key}" data-prf="${key}" aria-expanded="${o}"><span>${label}</span><span class="fr">${right}${ui.ic('chev', `chev${o ? ' up' : ''}`)}</span></button>${o ? body : ''}`; };
      const top = live[0];
      const year = data.today.slice(0, 4);
      const earned = v.promos.filter((p) => p.status === 'paid' && p.paidOn.startsWith(year)).reduce((n, p) => n + p.reward, 0);
      return `${tabs}
        ${top ? `<div class="hero promo-hero"><div class="gift">${ui.ic('gift', 'big')}<b>${ui.esc(top.title)}</b><p>${ui.esc(top.offer || '')}</p></div>
          <div class="promo" style="margin-top:14px">${ui.ring(pct(top), `${Math.round(pct(top) * 100)} percent`)}<div class="pt"><b>${val(top.reqs[0], top.reqs[0].done)} / ${val(top.reqs[0], top.reqs[0].target)}</b><span class="sub">by ${ui.dateY(top.deadline)}</span></div></div>
          <button class="btn p w tap" type="button" data-promo="${top.id}" style="margin-top:14px">View Details</button></div>` : ''}
        ${top ? '' : ui.empty('gift', 'No promotions in progress')}
        ${live.slice(1).map((p) => card(c, p)).join('')}
        ${fold('paid', `Earned in <span class="nw">${year}<span class="n">${paid.length}</span></span>`, `<span class="amt in" style="font:700 19px var(--font-display)">${ui.money(earned)}</span>`, paid.map((p) => card(c, p)).join(''))}
        ${missed.length ? fold('missed', `Missed<span class="n">${missed.length}</span>`, '', missed.map((p) => card(c, p)).join('')) : ''}`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-prf]').forEach((b) => b.addEventListener('click', () => { c.st.prOpen = { ...c.st.prOpen, [b.dataset.prf]: !c.st.prOpen?.[b.dataset.prf] }; c.app.refresh(); }));
      m.querySelectorAll('[data-promo]').forEach((b) => b.addEventListener('click', () => {
        const p = c.data.promos.find((x) => x.id === b.dataset.promo);
        c.app.sheet(ui.esc(p.title), detail(c, p), null, () => promoForm(c, p));
      }));
      m.querySelectorAll('[data-rw]').forEach((b) => b.addEventListener('click', () => openReward(c, c.data.rewards.find((r) => r.id === b.dataset.rw))));
      // Adds to the tab that's open
      document.getElementById('addPromo')?.addEventListener('click', () => ((c.st.tab || 'bonus') === 'rewards' ? rewardForm(c) : promoForm(c)));
    },
  };
})();
