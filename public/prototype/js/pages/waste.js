/* Waste View (adults only): this month's numbers against limits the adults set. Overview (hero total,
   Dining Out, Possibly Unused (decision 59), Fees & Interest, Convenience Runs (decision 60), and an
   over-limit card where the concept has a tip (decision 61)); Details per place, subscriptions by cost and
   use (sections folded into headings with counts and amounts), price increases, "Still worth it?", fees and trials; Trends by month and screen time by person.
   Limits sheet (decision 62 starting values), where limits are added, edited, archived and deleted (decision 148). Flagged subscriptions join "Still worth it?" (decision 65). Plan: docs/plan/06-phone-and-waste.md ("Waste view") */
(() => {
  const CC = globalThis.CC;
  const { ui, up } = CC;
  const SHOW = 4; // subscriptions under Still worth it? before Show More (decision 84)
  const sum = (l) => Math.round(l.reduce((n, x) => n + (x.total ?? x.amount), 0) * 100) / 100;

  function figures(c) {
    const { data } = c;
    const w = data.waste;
    const subs = data.subs.filter((s) => !s.canceled);
    const unused = subs.filter((s) => s.phoneOnly && data.subUse[s.id] === 0);
    // Used off the phone, or flagged not used by someone (a kid's flag once an adult says yes)
    const flagged = (s) => (s.notUsedBy || []).length > 0;
    const review = subs.filter((s) => (data.subUse[s.id] === null || flagged(s)) && !s.reviewed).sort((a, b) => flagged(b) - flagged(a));
    const raised = subs.filter((s) => s.was && s.amount > s.was);
    return { w, subs, unused, review, raised, dining: sum(w.dining), conv: sum(w.convenience), fees: sum(w.fees), unusedTotal: sum(unused) };
  }

  // Whether a screen-time limit is for this person: each kid, everyone, or one person
  const limitFor = (c, l, id) => l.who === 'Family' || l.who === c.v.person(id).name || (l.who === 'Each kid' && !c.v.person(id).adult);

  // Items over a limit: dining per month for the family, game hours per kid per week
  function overLimits(c, f) {
    const out = [];
    for (const l of c.data.limits) {
      const spent = { 'Dining Out': f.dining, 'Convenience Runs': f.conv }[l.what];
      if (l.kind === 'money' && spent > l.amount) out.push({ who: 'Family', what: l.what, text: `${ui.money(spent)} of ${ui.whole(l.amount)} this month` });
      if (l.kind === 'time') {
        const key = l.what.toLowerCase();
        for (const [id, p] of Object.entries(c.data.screen.people)) {
          if (!limitFor(c, l, id) || p.week[key] == null || p.week[key] <= l.hours) continue;
          out.push({ who: c.v.person(id).name, what: l.what, text: `${up.hrs(p.week[key])} of ${l.hours} this week` });
        }
      }
    }
    return out;
  }

  function overview(c, f) {
    const over = overLimits(c, f);
    return `<div class="hero waste-hero">${ui.ic('waste', 'wh')}<div><div class="num">${ui.money(c.data.wasteMonth)}</div><div class="wl">Potential Waste<br>This Month</div></div></div>
      ${up.list([
        { icon: 'fork', title: 'Dining Out', attrs: 'data-wk="dining"', amt: ui.money(f.dining), act: 'go' },
        { icon: 'gamepad', title: 'Possibly Unused', attrs: 'data-wk="unused"', amt: ui.money(f.unusedTotal), act: 'go' },
        { icon: 'coins', title: 'Fees & Interest', attrs: 'data-wk="fees"', amt: ui.money(f.fees), act: 'go' },
        { icon: 'basket', title: 'Convenience Runs', attrs: 'data-wk="conv"', amt: ui.money(f.conv), act: 'go' },
      ])}
      ${over.map((o) => `<div class="card glow-card">${ui.ic('bulb')}<span><b>Over limit: ${ui.esc(o.what)} · ${ui.esc(o.who)}</b><span>${o.text}</span></span></div>`).join('')}`;
  }

  // A section folded into its heading with its count (and amount); tap opens it in place (decision 85's fold)
  function fold(c, key, label, n, right, body) {
    const open = !!c.st.wOpen?.[key];
    return `<button class="sec-h fold tap" type="button" id="w-${key}" data-wf="${key}" aria-expanded="${open}"><span>${label}<span class="n">${n}</span></span><span class="fr">${right || ''}${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>${open ? body : ''}`;
  }

  const where = (v, x) => { const a = CC.find(CC.data, 'account', x.account); return `${a.name} · ${v.person(a.owners[0]).name}`; };
  function placeRows(list) {
    return up.list(list.map((x) => ({ lead: CC.leadOf(x), title: ui.esc(CC.nameOf(x)), sub: `${x.times} time${x.times === 1 ? '' : 's'}`, amt: ui.money(x.total) })));
  }

  function details(c, f) {
    const { data, v } = c;
    const dl = data.limits.find((l) => l.what === 'Dining Out');
    const use = (s) => (data.subUse[s.id] === null ? `Used on ${ui.esc(s.used)}` : `Phone: ${data.subUse[s.id] === 0 ? '0 min' : up.hrs(Math.round(data.subUse[s.id] / 6) / 10)} in 30 days`);
    const amt = (n) => `<span class="amt">${ui.money(n)}</span>`;
    return `${fold(c, 'dining', 'Dining Out', f.w.dining.length, amt(f.dining), `${dl ? `<div class="card pad"><div class="req"><div class="l"><span>Limit</span><b>${ui.money(f.dining)} of ${ui.whole(dl.amount)}</b></div>${ui.meter(f.dining / dl.amount, f.dining > dl.amount)}</div></div>` : ''}
      ${placeRows(f.w.dining)}`)}
      ${fold(c, 'conv', 'Convenience Runs', f.w.convenience.length, amt(f.conv), placeRows(f.w.convenience))}
      ${fold(c, 'unused', 'Possibly Unused', f.unused.length, amt(f.unusedTotal), f.unused.length ? up.list(f.unused.map((s) => ({ lead: CC.leadOf(s), title: ui.esc(CC.nameOf(s)), sub: CC.usersLine(v, s) + use(s), amt: `${ui.money(s.amount)}${CC.per(s)}` }))) : '<div class="muted">None</div>')}
      ${f.raised.length ? fold(c, 'raised', 'Price Increases', f.raised.length, '', up.list(f.raised.map((s) => ({ lead: CC.leadOf(s), title: `${ui.esc(CC.nameOf(s))} <span class="tag warn">${ui.ic('flag')}Up ${ui.money(s.amount - s.was)}</span>`, sub: `${CC.usersLine(v, s)}Was ${ui.money(s.was)}${CC.per(s)}`, amt: `${ui.money(s.amount)}${CC.per(s)}` })))) : ''}
      ${ui.sec('Still worth it?', '<button class="info tap" type="button" data-info aria-label="About Still worth it?">ⓘ</button>')}
      ${f.review.length ? `<div class="rows">${f.review.slice(0, c.st.moreReview ? undefined : SHOW).map((s) => `<div class="row sug rev">${CC.leadOf(s)}<span class="t"><b>${ui.esc(CC.nameOf(s))}</b>${CC.usersLine(v, s)}${(s.notUsedBy || []).length ? `<span class="tags"><span class="tag warn">${ui.ic('flag')}Not used: ${s.notUsedBy.map((id) => v.person(id).name).join(', ')}</span></span>` : ''}<span>${use(s)} · ${ui.money(s.amount)}${CC.per(s)}</span></span><span class="btns"><button class="btn s sm tap" type="button" data-keep="${s.id}">Keep</button><button class="btn s sm tap" type="button" data-cancel="${s.id}">Cancel</button></span></div>`).join('')}</div>` : '<div class="muted">All reviewed this month</div>'}
      ${f.review.length > SHOW && !c.st.moreReview ? '<button class="btn s w tap" type="button" data-more>Show More</button>' : ''}
      ${fold(c, 'fees', 'Fees & Interest', f.w.fees.length, amt(f.fees), up.list(f.w.fees.map((x) => ({ icon: 'coins', title: ui.esc(x.name), sub: `${ui.esc(where(v, x))} · ${ui.date(x.date)}`, amt: ui.money(x.amount), amtCls: 'out' }))))}
      ${ui.sec('Trials Now Paid')}
      ${f.w.trialsPaid.length ? '' : '<div class="muted">None this month</div>'}`;
  }

  function trends(c) {
    const { data, v } = c;
    const s = data.screen;
    const counted = (p) => s.counts.reduce((n, k) => n + (p.week[k] || 0), 0);
    return `${ui.sec('Potential Waste by Month')}
      <div class="card pad">${up.bars(data.waste.months, { fmt: ui.money, label: 'Potential waste by month' })}</div>
      ${ui.sec('Screen Time', '<a class="tap" href="#screen">All ' + ui.ic('chev') + '</a>')}
      <div class="muted">Counted: ${s.counts.map((k) => s.cats.find((x) => x[0] === k)[1]).join(', ')}</div>
      <div class="rows">${Object.entries(s.people).map(([id, p]) => {
        const lim = data.limits.find((l) => l.what === 'Games' && limitFor(c, l, id));
        const over = lim && p.week.games > lim.hours;
        return `<a class="row tap" href="#screen-${id}">${ui.av(v.person(id))}<span class="t"><b>${v.person(id).name}${over ? ` <span class="tag warn">${ui.ic('flag')}Games over limit</span>` : ''}</b><span>${up.change(p.weeks[p.weeks.length - 1], p.lastMonth)}</span>${ui.spark(p.weeks)}</span><span class="amtc"><span class="amt">${up.hrs(counted(p))}</span><small>this week</small></span></a>`;
      }).join('')}</div>
      ${(() => { const acts = data.activities.filter((a) => a.kind !== 'time'); return fold(c, 'acts', 'Family Activities', acts.length, '', `<div class="rows">${acts.map((a) => { const m = CC.activity.sum(a, 'month', data.today); return ui.row({ icon: a.icon, title: ui.esc(a.name), sub: m.ch ? `${m.ch} from last month` : 'This month', amt: ui.esc(m.v), href: '#activities' }); }).join('')}</div>`); })()}`;
  }

  const MONEY = ['Dining Out', 'Convenience Runs'], TIME = ['Games', 'Video', 'Social'];
  const limitAmt = (l) => (l.kind === 'money' ? `${ui.whole(l.amount)}/mo` : `${l.hours} hrs/wk`);
  function limitsSheet(c) {
    const { data } = c;
    c.app.sheet('Limits', `${data.limits.length ? `<div class="rows">${data.limits.map((l) => ui.row({ icon: l.kind === 'money' ? 'fork' : 'gamepad', title: ui.esc(l.what), sub: ui.esc(l.who), amt: limitAmt(l), act: 'limit', attrs: `data-lim="${l.id}"` })).join('')}</div>` : ui.empty('chart', 'No limits')}
      <button class="btn p w tap" type="button" data-addlimit>${ui.ic('plus')}Add Limit</button>`, (body) => {
      body.querySelectorAll('[data-lim]').forEach((b) => b.addEventListener('click', () => { const l = data.limits.find((x) => x.id === b.dataset.lim);
        c.app.sheet(ui.esc(l.what), CC.form.details([['Who', ui.esc(l.who)], ['Limit', limitAmt(l)]]), null, () => limitForm(c, l)); }));
      body.querySelector('[data-addlimit]').addEventListener('click', () => limitForm(c));
    });
  }
  // Adding a limit, or changing l. Spending is per month for the family, screen time per week for people.
  function limitForm(c, l) {
    const F = CC.form, item = l && { kind: 'limit', rec: l };
    c.app.sheet(l ? `Edit ${ui.esc(l.what)}` : 'Add Limit', `${F.select('lmWhat', 'What', [...MONEY, ...TIME], l?.what)}
      ${F.select('lmWho', 'Who', [], '')}
      ${F.text('lmMax', 'Limit', l && (l.kind === 'money' ? l.amount : l.hours), 'type="text" inputmode="decimal"')}
      ${F.select('lmPer', 'Per', [], '')}
      ${F.save(item, c, 'Add Limit')}`, (body) => {
      const what = body.querySelector('#lmWhat');
      // Who and Per offer what fits: the family's spending by month, a person's hours by week
      const fill = (id, list, cur) => { body.querySelector(id).innerHTML = list.map((o) => `<option${o === cur ? ' selected' : ''}>${ui.esc(o)}</option>`).join(''); };
      const unit = () => { const m = MONEY.includes(what.value); fill('#lmWho', m ? ['Family'] : ['Family', 'Each kid', ...c.data.people.map((p) => p.name)], l?.who || 'Each kid'); fill('#lmPer', [m ? 'Month' : 'Week']); };
      what.addEventListener('change', unit); unit();
      F.bindSave(body, c, item, (val) => {
        const m = MONEY.includes(val('lmWhat')), max = F.num(val('lmMax')), who = val('lmWho');
        if (!(max > 0)) return 'Limit is required';
        if (c.data.limits.some((x) => x !== l && x.what === val('lmWhat') && x.who === who)) return 'Already a limit';
        const n = m ? { what: val('lmWhat'), kind: 'money', amount: max, hours: undefined, per: 'month', who } : { what: val('lmWhat'), kind: 'time', hours: max, amount: undefined, per: 'week', who };
        if (l) F.change(c, l, n); else F.add(c, c.data.limits, { id: 'l' + Date.now(), ...n }, 'Limit added');
      });
    });
  }

  CC.pages.waste = {
    tab: 'more',
    back: 'more',
    title: 'Waste View',
    adultOnly: true,
    right: () => `<button class="ib tap" type="button" id="limits" aria-label="Limits">${ui.ic('sliders-l')}</button>`,
    render(c) {
      const tab = c.st.tab || 'overview';
      const f = figures(c);
      return `${ui.tabs('tab', [['overview', 'Overview'], ['details', 'Details'], ['trends', 'Trends']], tab)}
        ${tab === 'overview' ? overview(c, f) : tab === 'details' ? details(c, f) : trends(c)}`;
    },
    bind(m, c) {
      m.querySelector('[data-more]')?.addEventListener('click', () => { c.st.moreReview = true; c.app.refresh(); });
      // An Overview row opens Details with its own section open and in view
      m.querySelectorAll('[data-act="go"]').forEach((b) => b.addEventListener('click', () => {
        const key = b.dataset.wk;
        c.st.tab = 'details'; c.st.wOpen = { ...c.st.wOpen, [key]: true }; c.app.refresh();
        const h = m.querySelector(`#w-${key}`); h?.scrollIntoView({ block: 'start' }); h?.focus({ preventScroll: true });
      }));
      m.querySelectorAll('[data-wf]').forEach((b) => b.addEventListener('click', () => { c.st.wOpen = { ...c.st.wOpen, [b.dataset.wf]: !c.st.wOpen?.[b.dataset.wf] }; c.app.refresh(); }));
      document.getElementById('limits')?.addEventListener('click', () => limitsSheet(c));
      m.querySelector('[data-info]')?.addEventListener('click', () => c.app.sheet('Still worth it?', '<p>Subscriptions used off the phone (TV, laptop) can\'t be measured. They come up here once a month, with any subscription someone marked as not used.</p>'));
      m.querySelectorAll('[data-keep],[data-cancel]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.keep || b.dataset.cancel;
        const s = c.data.subs.find((x) => x.id === id);
        if (b.dataset.keep) s.reviewed = true; else s.canceled = c.data.today;
        c.app.refresh();
        c.app.toast(b.dataset.keep ? `${CC.nameOf(s)} kept` : `${CC.nameOf(s)} canceled`, () => { delete s.reviewed; delete s.canceled; });
      }));
    },
  };
})();
