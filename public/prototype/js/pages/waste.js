/* Waste View (adults only): this month's numbers against limits the adults set. Overview (hero total,
   Dining Out, Possibly Unused (decision 59), Fees & Interest, Convenience Runs (decision 60), and an
   over-limit card where the concept has a tip (decision 61)); Details per place, subscriptions by cost and
   use (sections folded into headings with counts and amounts), price increases, "Still worth it?", fees and trials; Trends by month and screen time by person.
   Limits sheet (decision 62 starting values). Flagged subscriptions join "Still worth it?" (decision 65). Plan: docs/plan/06-phone-and-waste.md ("Waste view") */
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

  // Items over a limit: dining per month for the family, game hours per kid per week
  function overLimits(c, f) {
    const out = [];
    for (const l of c.data.limits) {
      if (l.kind === 'money' && l.what === 'Dining Out' && f.dining > l.amount) out.push({ who: 'Family', what: 'Dining Out', text: `${ui.money(f.dining)} of ${ui.whole(l.amount)} this month` });
      if (l.kind === 'time') {
        const key = l.what.toLowerCase();
        for (const [id, p] of Object.entries(c.data.screen.people)) {
          if (p.adult || p.week[key] == null || p.week[key] <= l.hours) continue;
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

  function placeRows(list) {
    return up.list(list.map((x) => ({ lead: ui.mark(x.place, x.mark), title: ui.esc(x.place), sub: `${x.times} time${x.times === 1 ? '' : 's'}`, amt: ui.money(x.total) })));
  }

  function details(c, f) {
    const { data, v } = c;
    const dl = data.limits.find((l) => l.what === 'Dining Out');
    const use = (s) => (data.subUse[s.id] === null ? `Used on ${ui.esc(s.used)}` : `Phone: ${data.subUse[s.id] === 0 ? '0 min' : up.hrs(Math.round(data.subUse[s.id] / 6) / 10)} in 30 days`);
    const amt = (n) => `<span class="amt">${ui.money(n)}</span>`;
    return `${fold(c, 'dining', 'Dining Out', f.w.dining.length, amt(f.dining), `${dl ? `<div class="card pad"><div class="req"><div class="l"><span>Limit</span><b>${ui.money(f.dining)} of ${ui.whole(dl.amount)}</b></div>${ui.meter(f.dining / dl.amount, f.dining > dl.amount)}</div></div>` : ''}
      ${placeRows(f.w.dining)}`)}
      ${fold(c, 'conv', 'Convenience Runs', f.w.convenience.length, amt(f.conv), placeRows(f.w.convenience))}
      ${fold(c, 'unused', 'Possibly Unused', f.unused.length, amt(f.unusedTotal), f.unused.length ? up.list(f.unused.map((s) => ({ lead: ui.mark(s.name, s.mark), title: ui.esc(s.name), sub: CC.usersLine(v, s) + use(s), amt: `${ui.money(s.amount)}${CC.per(s)}` }))) : '<div class="muted">None</div>')}
      ${f.raised.length ? fold(c, 'raised', 'Price Increases', f.raised.length, '', up.list(f.raised.map((s) => ({ lead: ui.mark(s.name, s.mark), title: `${ui.esc(s.name)} <span class="tag warn">${ui.ic('flag')}Up ${ui.money(s.amount - s.was)}</span>`, sub: `${CC.usersLine(v, s)}Was ${ui.money(s.was)}${CC.per(s)}`, amt: `${ui.money(s.amount)}${CC.per(s)}` })))) : ''}
      ${ui.sec('Still worth it?', '<button class="info tap" type="button" data-info aria-label="About Still worth it?">ⓘ</button>')}
      ${f.review.length ? `<div class="rows">${f.review.slice(0, c.st.moreReview ? undefined : SHOW).map((s) => `<div class="row sug rev">${ui.mark(s.name, s.mark)}<span class="t"><b>${ui.esc(s.name)}</b>${CC.usersLine(v, s)}${(s.notUsedBy || []).length ? `<span class="tags"><span class="tag warn">${ui.ic('flag')}Not used: ${s.notUsedBy.map((id) => v.person(id).name).join(', ')}</span></span>` : ''}<span>${use(s)} · ${ui.money(s.amount)}${CC.per(s)}</span></span><span class="btns"><button class="btn s sm tap" type="button" data-keep="${s.id}">Keep</button><button class="btn s sm tap" type="button" data-cancel="${s.id}">Cancel</button></span></div>`).join('')}</div>` : '<div class="muted">All reviewed this month</div>'}
      ${f.review.length > SHOW && !c.st.moreReview ? '<button class="btn s w tap" type="button" data-more>Show More</button>' : ''}
      ${fold(c, 'fees', 'Fees & Interest', f.w.fees.length, amt(f.fees), up.list(f.w.fees.map((x) => ({ icon: 'coins', title: ui.esc(x.name), sub: `${ui.esc(x.where)} · ${ui.date(x.date)}`, amt: ui.money(x.amount), amtCls: 'out' }))))}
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
        const lim = data.limits.find((l) => l.what === 'Games');
        const over = !p.adult && lim && p.week.games > lim.hours;
        return `<a class="row tap" href="#screen-${id}">${ui.av(v.person(id))}<span class="t"><b>${v.person(id).name}${over ? ` <span class="tag warn">${ui.ic('flag')}Games over limit</span>` : ''}</b><span>${up.change(p.weeks[p.weeks.length - 1], p.lastMonth)}</span>${ui.spark(p.weeks)}</span><span class="amtc"><span class="amt">${up.hrs(counted(p))}</span><small>this week</small></span></a>`;
      }).join('')}</div>
      ${(() => { const acts = data.activities.filter((a) => a.kind !== 'time'); return fold(c, 'acts', 'Family Activities', acts.length, '', `<div class="rows">${acts.map((a) => ui.row({ icon: a.icon, title: ui.esc(a.name), sub: a.month.ch ? `${a.month.ch} from last month` : 'This month', amt: ui.esc(a.month.v), href: '#activities' })).join('')}</div>`); })()}`;
  }

  function limitsSheet(c) {
    const { data } = c;
    c.app.sheet('Limits', `<div class="rows">${data.limits.map((l) => ui.row({ icon: l.kind === 'money' ? 'fork' : 'gamepad', title: ui.esc(l.what), sub: ui.esc(l.who), amt: l.kind === 'money' ? `${ui.whole(l.amount)}/mo` : `${l.hours} hrs/wk` })).join('')}</div>
      <label class="field"><span>What</span><select><option>Dining Out</option><option>Convenience Runs</option><option>Games</option><option>Video</option><option>Social</option></select></label>
      <label class="field"><span>Who</span><select><option>Family</option><option>Each kid</option>${data.people.map((p) => `<option>${p.name}</option>`).join('')}</select></label>
      <label class="field"><span>Limit</span><input type="text" inputmode="decimal"></label>
      <label class="field"><span>Per</span><select><option>Month</option><option>Week</option></select></label>
      <button class="btn p w tap" type="button" data-add>${ui.ic('plus')}Add Limit</button>`, (body, close) => {
      body.querySelector('[data-add]').addEventListener('click', () => { close(); c.app.toast('Limit added'); });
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
        c.app.toast(b.dataset.keep ? `${s.name} kept` : `${s.name} canceled`, () => { delete s.reviewed; delete s.canceled; });
      }));
    },
  };
})();
