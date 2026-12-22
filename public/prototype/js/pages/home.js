/* Home: adults see the Household Balance hero (adults' checking, decision 49); kids see their own card
   in the hero spot (decision 50). Then tiles and Upcoming. Plan: docs/plan/03-money.md, docs/design/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;


  function upcoming(c) {
    const { v, data } = c;
    const items = [
      ...v.dueThisMonth.map((x) => ({ date: x.date, name: x.trialEnds ? `${x.name} trial ends` : x.name, amt: ui.money(x.amount), href: '#bills' })),
      ...v.paydays.map((p) => ({ date: p.date, name: `Payday: ${v.person(p.owner).name}` })),
      ...data.upcomingEvents.map((e) => ({ date: e.date, name: e.name })),
    ].filter((x) => x.date >= data.today).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 5);
    return `<div class="card up-list">${items.map((x) => `<${x.href ? `a href="${x.href}"` : 'div'} class="up-row${x.href ? ' tap' : ''}">${ui.ic('calendar')}<span class="d">${ui.date(x.date)}</span><span class="n">${ui.esc(x.name)}</span><span class="amt">${x.amt || ''}</span></${x.href ? 'a' : 'div'}>`).join('')}</div>`;
  }

  CC.pages.home = {
    tab: 'home',
    title: '',
    overlay: true,
    left: () => `<a class="ib tap" href="#more" aria-label="Menu">${ui.ic('menu')}</a>`,
    right: () => `<a class="ib tap" href="#settings" aria-label="Settings">${ui.ic('gear')}</a>`,
    render(c) {
      const { v, data } = c;
      const hero = v.adult
        ? `<a class="hero tap" href="#accounts" style="text-decoration:none"><div class="ttl">Household Balance</div><div class="num" style="text-align:center">${ui.money(v.household)}</div><div class="sub" style="text-align:center"><span class="up">↑ ${ui.money(data.householdChange, true)}</span> this month</div>${ui.spark(data.householdTrend)}</a>`
        : `<div class="hero"><div class="kidcard">${ui.av(v.viewer, 'big')}<div class="nm">${ui.esc(v.viewer.name)}</div><div class="sub">Savings <b style="color:var(--on-hero);font-variant-numeric:tabular-nums">${ui.money(v.myAccounts.reduce((n, a) => n + CC.pending(data, a).after, 0))}</b></div></div></div>`;
      const tiles = v.adult
        ? [['#accounts', 'bank', 'Accounts', `(${v.accounts.length})`], ['#calendar', 'calendar', 'Calendar', `(${data.calendarCount})`], ['#waste', 'chart', 'Waste View', `${ui.whole(data.wasteMonth)}/mo`], ['#activities', 'family', 'Family Activities', '']]
        : [['#accounts', 'piggy', 'Accounts', `(${v.accounts.length})`], ['#calendar', 'calendar', 'Calendar', `(${data.calendarCount})`], ['#bills', 'bill', 'Bills', `${ui.money(v.billsDue)} due`], ['#activities', 'family', 'Family Activities', '']];
      return `<div class="hdr">${CC.views.house}<h2>Our Household<br>Family Hub</h2></div>
        ${hero}
        <div class="tiles">${tiles.map(([h, i, l, s]) => `<a class="tile2 tap" href="${h}">${ui.ic(i)}${l}${s ? `<span>${s}</span>` : ''}</a>`).join('')}</div>
        ${ui.sec('Upcoming', `<a class="tap" href="#calendar">View All ${ui.ic('chev')}</a>`)}
        ${upcoming(c)}
        ${CC.fam ? CC.fam.quizCard(c) : ''}`;
    },
    // Quiz prompt card from the profiles screens (js/pages/family.js)
    bind(main, c) {
      CC.fam?.bindQuiz(main, c);
      // Phones the other adult added or removed, shown once (decision 44)
      const news = CC.viewPhone(c.data, c.v.viewer.id).phoneNotices;
      if (!news.length) return;
      c.data.phoneNotices = c.data.phoneNotices.filter((n) => !news.includes(n));
      c.app.sheet('Phones', CC.views.phoneNews(news.map((n) => ({ ...n, by: c.v.person(n.by).name }))), (body, close) => body.querySelector('[data-ok]').addEventListener('click', close));
    },
  };
})();
