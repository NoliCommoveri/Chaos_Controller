/* The Activity Log's figures, for the app and the prototype: this month or this year for one activity, the change from
   the same days of the period before (decision 173), six weeks of bars, and by person and subject.
   An activity: { id, name, icon, kind: time | duration | count, each, subjects: [{ id, name }], entries, newest first }.
   each: a duration's total adds up each person's time, not the session once (decision 172). An entry: { id, date,
   who: [ids], time ('07:42') or min or note, subject, subjectName, by }. Plan: docs/plan/04-family.md ("Activity log") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC, F = (CC.activity = {});
  const WEEKS = 6;
  const pad = (n) => String(n).padStart(2, '0');
  const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

  F.clock = (n) => { const m = Math.round(n), h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? 'AM' : 'PM'}`; };
  F.time = (t) => F.clock(toMin(t));
  // '40 min', '2 h', '6 h 40 min'
  F.length = (n) => { const h = Math.floor(n / 60), m = n % 60; return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' '); };
  // A total: whole hours once there are ten of them
  const total = (n) => { const h = n >= 600 ? Math.round(n / 60) : n / 60; return n && Number.isInteger(h) ? `${h.toLocaleString('en-US')} ${h === 1 ? 'hour' : 'hours'}` : F.length(n); };
  const change = (n, kind) => {
    const a = Math.abs(n), h = Math.floor(a / 60), m = a % 60;
    if (!a) return '';
    return (n < 0 ? '−' : '+') + (kind === 'count' ? a : a < 60 ? `${a} min` : a >= 600 ? `${Math.round(a / 60)}h` : m ? `${h}h ${m} min` : `${h}h`);
  };

  // What it's called where its figure is shown, and what an entry shows
  F.title = (a) => (a.kind === 'time' ? `Average ${a.name}` : a.name);
  F.value = (a, l) => (a.kind === 'time' ? F.time(l.time) : a.kind === 'duration' ? F.length(l.min) : l.note || '');
  F.subject = (a, l) => a.subjects?.find((s) => s.id === l.subject)?.name ?? l.subjectName ?? '';
  F.newest = (a, b) => b.date.localeCompare(a.date);

  // The days a period covers so far, and the same days of the one before. A shorter month ends on its last day.
  F.days = (per, today) => {
    const [y, m, d] = today.split('-').map(Number), py = per === 'year' || m === 1 ? y - 1 : y, pm = per === 'year' ? m : m === 1 ? 12 : m - 1;
    const last = new Date(py, pm, 0, 12).getDate(), first = (yy, mm) => `${yy}-${per === 'year' ? '01' : pad(mm)}-01`;
    return { from: first(y, m), to: today, was: { from: first(py, pm), to: `${py}-${pad(pm)}-${pad(Math.min(d, last))}` } };
  };

  const within = (l, { from, to }) => l.filter((x) => x.date >= from && x.date <= to);
  // The figure for some entries: an average for a time, null with none; otherwise a total. who: one person's part of it.
  function figure(a, l, who) {
    const n = l.reduce((t, x) => t + (who ? 1 : x.who.length), 0);
    if (a.kind === 'time') return n ? Math.round(l.reduce((t, x) => t + toMin(x.time) * (who ? 1 : x.who.length), 0) / n) : null;
    if (a.kind === 'count') return l.length;
    return l.reduce((t, x) => t + x.min * (a.each && !who ? x.who.length : 1), 0);
  }
  const shown = (a, n) => (n == null ? 'No entries' : a.kind === 'time' ? F.clock(n) : a.kind === 'count' ? `${n} ${n === 1 ? 'time' : 'times'}` : total(n));

  // { v, ch }: the figure and its change, with no change until there's an entry from before this period
  F.sum = (a, per, today) => {
    const days = F.days(per, today), now = figure(a, within(a.entries, days)), was = figure(a, within(a.entries, days.was));
    return { v: shown(a, now), ch: now == null || was == null || !a.entries.some((l) => l.date < days.from) ? '' : change(now - was, a.kind) };
  };
  F.minutes = (a, per, today, id) => figure(a, within(a.entries, F.days(per, today)).filter((l) => l.who.includes(id)), true);
  // Each person's own average or time: [[id, text]]. Nothing for one that counts the session or how often.
  F.byPerson = (a, per, today, people) => {
    if (a.kind === 'count' || (a.kind === 'duration' && !a.each)) return [];
    const l = within(a.entries, F.days(per, today));
    return people.filter((p) => l.some((x) => x.who.includes(p.id))).map((p) => { const n = F.minutes(a, per, today, p.id); return [p.id, a.kind === 'time' ? F.clock(n) : F.length(n)]; });
  };
  F.bySubject = (a, per, today) => {
    const sums = new Map();
    if (a.kind === 'duration') for (const l of within(a.entries, F.days(per, today))) { const s = F.subject(a, l); if (s) sums.set(s, (sums.get(s) || 0) + figure(a, [l])); }
    return [...sums].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([s, n]) => [s, F.length(n)]);
  };
  // The last six weeks, this one last: { vals, labels }
  F.weeks = (a, today) => {
    const starts = Array.from({ length: WEEKS }, (_, i) => ui.addDays(ui.weekStart(today), 7 * (i - WEEKS + 1)));
    return { vals: starts.map((from) => figure(a, within(a.entries, { from, to: ui.addDays(from, 6) })) ?? 0), labels: starts.map(ui.date) };
  };
})();
