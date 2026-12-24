/* Who sees what on the family screens, for the viewer chosen in the prototype. The calendar gathers events,
   work shifts, paydays (dates only for kids), bills and renewals the viewer can see. Kids see their own
   chores; gift notes about the viewer are hidden (an honor system); suggested answers reach only the
   person they're about. Kids set dinners on open nights and change the ones they
   set; plans work the same way (decisions 140, 141). Tested in tests/prototype-family.test.js.
   Plan: docs/plan/04-family.md, docs/plan/05-profiles.md, CLAUDE.md section 9 */
(() => {
  const CC = (globalThis.CC ||= {});
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath']; // decision 167
  const day = (s) => new Date(s + 'T12:00');
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const SHIFT_DAYS = { 'Mon–Fri': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 'Mon–Thu': ['Mon', 'Tue', 'Wed', 'Thu'] };

  CC.familyView = (data, viewerId) => {
    const v = CC.view(data, viewerId);
    const { adult } = v;
    const kids = data.people.filter((p) => !p.adult);

    // Everything on one date, colored by person. kind: event | plan | shift | payday | bill | renewal
    // A shift carries its site's label, so a kid's phone can show it without opening the location
    const siteOf = (id) => CC.nameOf(CC.find(data, 'location', id), data);
    function itemsOn(date) {
      const dow = DOW[day(date).getDay()];
      const out = [];
      data.events.filter((e) => e.date === date && e.status !== 'dropped').forEach((e) =>
        out.push({ kind: e.status === 'tentative' ? 'plan' : 'event', id: e.id, time: e.time || 'All Day', name: e.name, who: e.who, rough: e.rough }));
      // A shift in the shift log shows with its own times; a job's usual shifts fill dates with nothing logged
      // (decision 76). Logged jobs show only what's in the log.
      CC.withArchived(data, 'job').forEach((j) => {
        const logged = (data.shiftLog || []).filter((s) => s.job === j.id && s.date === date);
        if (logged.length && CC.pay) {
          logged.forEach((s) => {
            const hours = CC.pay.span(s), start = hours.split('–')[0];
            const label = (j.shifts.find(([, h]) => h === hours) || j.shifts.find(([, h]) => h.split('–')[0] === start) || j.shifts[0])[0];
            out.push({ kind: 'shift', time: start, name: `Work: ${label}${s.site ? ` · ${siteOf(s.site)}` : ''}`, who: [j.owner], hours });
          });
          return;
        }
        if (j.log || !data.jobs.includes(j)) return; // an archived job keeps its past shifts, not its usual ones
        j.shifts.forEach(([label, hours, days, site]) => {
          if ((SHIFT_DAYS[days] || []).includes(dow)) out.push({ kind: 'shift', time: hours.split('–')[0], name: `Work: ${label}${site ? ` · ${siteOf(site)}` : ''}`, who: [j.owner], hours });
        });
      });
      v.paydays.filter((p) => p.date === date).forEach((p) =>
        out.push({ kind: 'payday', time: 'All Day', name: `Payday: ${v.person(p.owner).name}`, who: [p.owner], amount: p.amount }));
      v.bills.filter((b) => b.due === date).forEach((b) => out.push({ kind: 'bill', time: 'All Day', name: `${v.nameOf(b)} due`, who: [], amount: b.amount }));
      v.subs.filter((s) => !s.canceled && s.next === date).forEach((s) =>
        out.push({ kind: 'renewal', time: 'All Day', name: s.trialEnds === date ? `${v.nameOf(s)} trial ends · ${CC.usersText(v, s)}` : `${v.nameOf(s)} renews · ${CC.usersText(v, s)}`, who: [], amount: s.amount }));
      const rank = (t) => (t === 'All Day' ? -1 : toMin(t));
      return out.sort((a, b) => rank(a.time) - rank(b.time));
    }

    // Days of a month that have something on them, with the people's colors for the dots
    function monthDots(y, m) {
      const dots = {};
      const last = new Date(y, m + 1, 0).getDate();
      for (let d = 1; d <= last; d++) {
        const date = iso(new Date(y, m, d));
        const items = itemsOn(date).filter((x) => x.kind !== 'shift');
        if (items.length) dots[date] = [...new Set(items.flatMap((x) => (CC.everyone(x.who) ? ['all'] : x.who.length ? x.who : ['house'])))].slice(0, 3);
      }
      return dots;
    }

    const chores = data.chores.filter((c) => adult || c.who === viewerId);
    const choreKids = adult ? kids : kids.filter((k) => k.id === viewerId);
    function allowance(kidId) {
      const list = data.chores.filter((c) => c.who === kidId);
      // What was done this week stays earned when its chore is archived, deleted or given to another kid (decision 153)
      const sunday = day(data.today); sunday.setDate(sunday.getDate() - sunday.getDay());
      const gone = (data.removed || []).filter((e) => e.kind === 'chore').map((e) => e.rec);
      const before = [...gone.filter((c) => c.who === kidId), ...[...data.chores, ...gone].flatMap((c) => (c.before || []).filter((b) => b.who === kidId))];
      const kept = before.reduce((n, c) => n + c.done.filter((d) => d >= iso(sunday)).length * c.amount, 0);
      const earned = kept + list.reduce((n, c) => n + c.done.length * c.amount, 0);
      const possible = kept + list.reduce((n, c) => n + c.days.length * c.amount, 0);
      return { earned: round(earned), possible: round(possible) };
    }

    // Answers: each person edits their own; adults also answer for kids without a login
    const canAnswerFor = (id) => id === viewerId || (adult && !v.person(id).login);
    return {
      ...v,
      itemsOn,
      monthDots,
      plans: data.events.filter((e) => e.status === 'tentative'),
      planStats: data.planStats,
      chores,
      choreKids,
      allowance,
      todayDow: DOW[day(data.today).getDay()],
      // Gift notes about the viewer are hidden from them
      giftNotes: data.giftNotes.filter((g) => g.about !== viewerId),
      // A kid sets a dinner on an open night and changes the ones they set; an adult changes any (decision 141)
      canSetNight: (d) => adult || !(d.meal || d.out) || d.addedBy === viewerId,
      // A kid changes, confirms, moves or drops only what they added: events, plans, meals and log entries (decision 140)
      canChangeLog: (l) => adult || l.by === viewerId,
      canChangeNote: (g) => adult || g.by === viewerId,
      canChangePlan: (p) => adult || p.addedBy === viewerId,
      canAnswerFor,
      // Suggested answers show only to whoever answers for the person they're about, to confirm or correct (decision 175)
      suggestedFor: (id) => (canAnswerFor(id) ? data.suggested.filter((s) => s.about === id) : []),
      canChangeQuestion: (q) => adult || q.by === viewerId,
    };
  };

  function toMin(t) {
    const m = /(\d+):(\d+)\s*(AM|PM)/.exec(t);
    if (!m) return 0;
    return ((+m[1] % 12) + (m[3] === 'PM' ? 12 : 0)) * 60 + +m[2];
  }
  function round(n) { return Math.round(n * 100) / 100; }
})();
