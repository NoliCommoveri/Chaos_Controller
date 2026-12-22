/* Kids' Corner: a kid's own page, with big touch targets: their avatar, My Schedule, My Activities and
   My Chores, today's chores, what's coming up, and the quiz card. No points or rewards (decision 55).
   Adults pick which kid's corner to look at. Plan: docs/plan/04-family.md ("Kids' Corner"), docs/plan/05-profiles.md */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const kids = (c) => c.data.people.filter((p) => !p.adult);
  const kidOf = (c) => (c.v.adult ? (kids(c).find((p) => p.id === c.st.kid) || kids(c)[0])?.id : c.v.viewer.id);

  function upcoming(c, f, kid, n) {
    const out = [];
    const start = new Date(c.data.today + 'T12:00');
    for (let i = 0; i < 14 && out.length < n; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // the phone's own date, not UTC (decision 90)
      f.itemsOn(date).filter((x) => x.who.includes(kid) && (x.kind === 'event' || x.kind === 'plan')).forEach((x) => out.push({ ...x, date, dow: DOW[d.getDay()] }));
    }
    return out.slice(0, n);
  }
  const evRows = (f, list) => list.map((x) => `<div class="ev">${ui.ic('calendar', 'ki')}<span class="tm">${x.dow} ${ui.date(x.date)}</span><span class="nm">${ui.esc(x.name)}${x.kind === 'plan' ? ' <span class="tag">Tentative</span>' : ''}<span class="cwho">${x.time}</span></span></div>`).join('');

  CC.pages.kids = {
    tab: 'family',
    title: "Kids' Corner",
    back: 'family',
    render(c) {
      const f = fam.fv(c);
      const kid = f.person(kidOf(c));
      const mine = c.data.chores.filter((ch) => ch.who === kid.id && ch.days.includes(f.todayDow));
      const done = mine.filter((ch) => ch.done.includes(c.data.today)).length;
      const next = upcoming(c, f, kid.id, 3);
      return `${c.v.adult ? fam.personChips('kid', kids(c), kid.id) : ''}
        <section class="kc-hero" style="--pc:var(--${kid.color})">${ui.av(kid, 'xl')}<b>${ui.esc(kid.name)}</b></section>
        <div class="kidbtns kc-btns">
          <button class="btn p tap" type="button" data-kc="schedule">${ui.ic('calendar')}My Schedule</button>
          <button class="btn p tap" type="button" data-kc="activities">${ui.ic('chart')}My Activities</button>
          <button class="btn p tap" type="button" data-kc="chores">${ui.ic('chore')}My Chores</button>
        </div>
        <section class="card kc-goal">${ui.ic('trophy')}<div class="t"><span class="muted">Today's Chores</span><b>${done} of ${mine.length} done</b>${ui.meter(mine.length ? done / mine.length : 0)}</div><span class="cnt">${done}/${mine.length}</span></section>
        ${ui.sec('Coming Up')}<section class="card evs">${next.length ? evRows(f, next) : '<div class="ev none">Nothing planned</div>'}</section>
        ${c.v.viewer.id === kid.id ? fam.quizCard(c) : ''}`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      const kid = kidOf(c);
      fam.bindQuiz(main, c);
      main.querySelectorAll('[data-kc]').forEach((b) => b.addEventListener('click', () => {
        const k = f.person(kid);
        if (b.dataset.kc === 'chores') {
          (CC.app.state.screens['chores/'] ||= {}).kid = kid;
          CC.app.state.screens['chores/'].tab = 'chores';
          location.hash = '#chores';
        } else if (b.dataset.kc === 'schedule') {
          c.app.sheet(`${ui.esc(k.name)}'s Schedule`, `<section class="card evs">${evRows(f, upcoming(c, f, kid, 12)) || '<div class="ev none">Nothing planned</div>'}</section>`);
        } else {
          const rows = c.data.activities.map((a) => {
            const mineVal = (a.by || []).find(([id]) => id === kid);
            const last = a.recent.find((x) => x.who.includes(kid));
            return ui.row({ icon: a.icon, title: ui.esc(a.name.replace('Average ', '')), sub: mineVal ? mineVal[1] : last ? `Last: ${ui.date(last.date)}` : 'Not yet', href: '#activities' });
          }).join('');
          c.app.sheet(`${ui.esc(k.name)}'s Activities`, `<div class="rows">${rows}</div>`);
        }
      }));
    },
  };
})();
