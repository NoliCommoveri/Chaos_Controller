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
    ].filter((x) => x.date >= data.today).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, v.review.possible.length + v.review.unmatched.length ? 3 : 5); // To Review takes the room of two, so Home stays under 1250px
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
      const shown = (l) => l.map((a) => ({ ...a, after: CC.pending(data, a).after }));
      const hero = v.adult ? CC.views.home.balance(CC.views.home.past(shown(v.counted), v.transactions, data.today)) : CC.views.home.kid(v.viewer, shown(v.myAccounts));
      const tiles = v.adult
        ? [['#accounts', 'bank', 'Accounts', `(${v.accounts.length})`], ['#calendar', 'calendar', 'Calendar', `(${data.calendarCount})`], ['#waste', 'chart', 'Waste View', `${ui.whole(data.wasteMonth)}/mo`], ['#activities', 'family', 'Family Activities', '']]
        : [['#accounts', 'piggy', 'Accounts', `(${v.accounts.length})`], ['#calendar', 'calendar', 'Calendar', `(${data.calendarCount})`], ['#bills', 'bill', 'Bills', `${ui.money(v.billsDue)} due`], ['#activities', 'family', 'Family Activities', '']];
      return `<div class="hdr">${CC.views.house}<h2>Our Household<br>Family Hub</h2></div>
        ${hero}
        ${v.adult ? CC.views.transactions.reviewRow(v.review) : ''}
        ${CC.fam ? CC.fam.gameCard(c) : ''}
        <div class="tiles">${tiles.map(([h, i, l, s]) => `<a class="tile2 tap" href="${h}">${ui.ic(i)}${l}${s ? `<span>${s}</span>` : ''}</a>`).join('')}</div>
        ${ui.sec('Upcoming', `<a class="tap" href="#calendar">View All ${ui.ic('chev')}</a>`)}
        ${upcoming(c)}
        ${CC.fam && !CC.fam.gameNow(c) ? CC.fam.quizCard(c) : ''}`; // the quiz makes room for a game, so Home stays under 1250px
    },
    // Quiz prompt card from the profiles screens (js/pages/family.js)
    bind(main, c) {
      CC.fam?.bindQuiz(main, c);
      CC.fam?.bindGame(main, c);
      // Phones the other adult added or removed, shown once (decision 44)
      const news = CC.viewPhone(c.data, c.v.viewer.id).phoneNotices;
      if (!news.length) return;
      c.data.phoneNotices = c.data.phoneNotices.filter((n) => !news.includes(n));
      c.app.sheet('Phones', CC.views.phoneNews(news.map((n) => ({ ...n, by: c.v.person(n.by).name }))), (body, close) => body.querySelector('[data-ok]').addEventListener('click', close));
    },
  };
})();
