/* Bank Promotions (adults only): tabs for bank bonuses and non-bank rewards (decision 53). Bonuses show
   progress rings, each requirement's count, days left, behind-pace warnings, "looks met" (never "met"),
   keep-open dates, fees, paid and missed, and the year's total earned for taxes. Paid promotions fold under
   Earned in the year with their count and total, missed ones under Missed with theirs (decision 115).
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
        <div class="promo">${ui.ring(pct(p), `${Math.round(pct(p) * 100)} percent`, 72)}<div class="pt"><b>${ui.esc(p.title)}</b><span class="muted">${ui.esc(p.bank)} · ${v.person(p.owner).name}</span><span>${tag(p)}</span></div></div>
        ${p.status === 'progress' ? `<div>${reqs(p, data.today)}</div>` : `<div class="muted">${p.status === 'paid' ? `Paid ${ui.dateY(p.paidOn)} · ${ui.money(p.reward)}` : `Deadline ${ui.dateY(p.deadline)}`}</div>`}
      </button>`;
  }

  function detail(c, p) {
    const { v, data } = c;
    const a = data.accounts.find((x) => x.id === p.account);
    const rows = [['Reward', ui.money(p.reward)], ['Account', `${a.name} · ${CC.accountLabel(v, a)}`], ['Owner', v.person(p.owner).name], ['Started', ui.dateY(p.start)], ['Deadline', ui.dateY(p.deadline)]];
    if (p.keepOpen) rows.push(['Keep open until', ui.dateY(p.keepOpen)]);
    if (p.payout && p.status !== 'paid') rows.push(['Expected payout', ui.dateY(p.payout)]);
    if (p.paidOn) rows.push(['Paid', ui.dateY(p.paidOn)]);
    if (p.fee) rows.push(['Fees', ui.esc(p.fee)]);
    return `${p.offer ? `<div class="card pad">${ui.esc(p.offer)}</div>` : ''}
      <div class="card pad"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>${ui.esc(p.bank)}</b>${tag(p)}</div>${reqs(p, data.today)}</div>
      <div class="card pad"><dl class="kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl></div>`;
  }

  CC.pages.promotions = {
    tab: 'money',
    back: 'money',
    title: 'Bank Promotions',
    adultOnly: true,
    right: () => `<button class="ib tap" type="button" id="addPromo" aria-label="Add promotion">${ui.ic('plus')}</button>`,
    render(c) {
      const { v, st, data } = c;
      const tab = st.tab || 'bonus';
      const tabs = ui.tabs('tab', [['bonus', 'Bank Bonuses'], ['rewards', 'Rewards']], tab);
      if (tab === 'rewards') {
        const cash = v.rewards.filter((r) => r.money).reduce((n, r) => n + r.balance, 0);
        return `${tabs}
          <div class="hero"><div class="lbl">Cashback and store rewards</div><div class="num">${ui.money(cash)}</div><div class="sub">${v.rewards.filter((r) => !r.money).map((r) => `${r.balance.toLocaleString('en-US')} pts`).join(' · ')}</div></div>
          <div class="rows">${v.rewards.map((r) => ui.row({ lead: r.mark ? ui.mark(r.name, r.mark) : ui.ic(r.icon), title: ui.esc(r.name), sub: `${v.person(r.owner).name} · ${ui.esc(r.kind)}`, amt: r.money ? ui.money(r.balance) : `${r.balance.toLocaleString('en-US')} pts` })).join('')}</div>`;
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
        ${top ? `<div class="hero promo-hero"><div class="gift">${ui.ic('gift', 'big')}<b>${ui.esc(top.title)}</b><p>${ui.esc(top.offer)}</p></div>
          <div class="promo" style="margin-top:14px">${ui.ring(pct(top), `${Math.round(pct(top) * 100)} percent`)}<div class="pt"><b>${val(top.reqs[0], top.reqs[0].done)} / ${val(top.reqs[0], top.reqs[0].target)}</b><span class="sub">by ${ui.dateY(top.deadline)}</span></div></div>
          <button class="btn p w tap" type="button" data-promo="${top.id}" style="margin-top:14px">View Details</button></div>` : ''}
        ${live.slice(1).map((p) => card(c, p)).join('')}
        ${fold('paid', `Earned in <span class="nw">${year}<span class="n">${paid.length}</span></span>`, `<span class="amt in" style="font:700 19px var(--font-display)">${ui.money(earned)}</span>`, paid.map((p) => card(c, p)).join(''))}
        ${missed.length ? fold('missed', `Missed<span class="n">${missed.length}</span>`, '', missed.map((p) => card(c, p)).join('')) : ''}`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-prf]').forEach((b) => b.addEventListener('click', () => { c.st.prOpen = { ...c.st.prOpen, [b.dataset.prf]: !c.st.prOpen?.[b.dataset.prf] }; c.app.refresh(); }));
      m.querySelectorAll('[data-promo]').forEach((b) => b.addEventListener('click', () => {
        const p = c.data.promos.find((x) => x.id === b.dataset.promo);
        c.app.sheet(ui.esc(p.title), detail(c, p));
      }));
      document.getElementById('addPromo')?.addEventListener('click', () => c.app.sheet('Add Promotion', `
        <label class="field"><span>Offer</span><input type="text" autocomplete="off"></label>
        <label class="field"><span>Reward</span><input type="text" inputmode="decimal"></label>
        <label class="field"><span>Deadline</span><input type="date"></label>
        <label class="field"><span>Keep open until</span><input type="date"></label>
        <button class="btn p w tap" type="button" data-add>${ui.ic('plus')}Add Promotion</button>`, (body, close) => {
        body.querySelector('[data-add]').addEventListener('click', () => { close(); c.app.toast('Promotion added'); });
      }));
    },
  };
})();
