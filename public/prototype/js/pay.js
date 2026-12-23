/* Pay estimates for the prototype: each job's upcoming checks with work dates, hours and gross and take-home.
   Logged jobs count confirmed shifts plus planned ones from today on; a past shift not yet confirmed isn't
   counted (decisions 76-77). Overtime is 1.5x past 40 hours in the job's own work week, which starts on its
   sample check's first day (decisions 78-79). A special assignment's differential adds its extra per hour
   for that shift, and overtime is paid on the week's average rate with it included (decision 87). Take-home keeps the pay stub's ratio (decision 80). Also the
   pay schedule's wording and the shift times' formats, and how a check's take-home splits across the
   accounts it's deposited in: set amounts first, then percents of take-home, then the remainder (decision 82).
   Tested in tests/prototype.test.js.
   Plan: docs/plan/03-money.md ("Jobs and pay") */
(() => {
  const CC = (globalThis.CC ||= {});
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sabbath'];
  const day = (s) => new Date(s + 'T12:00');
  const days = (a, b) => Math.round((day(b) - day(a)) / 864e5);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const add = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const round = (n) => Math.round(n * 100) / 100;
  const mins = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

  const pay = {
    DOW,
    add,
    hours: (s) => { const d = mins(s.end) - mins(s.start); return (d < 0 ? d + 1440 : d) / 60; },
    hrs: (h) => `${Math.round(h * 100) / 100} ${h === 1 ? 'hr' : 'hrs'}`,
    time: (t) => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; },
    span: (s) => `${pay.time(s.start)}–${pay.time(s.end)}`,
    weekday: (s) => DOW[day(s).getDay()],
    // Unconfirmed past shifts wait to be confirmed; unconfirmed from today on are planned.
    status: (s, today) => (s.confirmed ? 'worked' : s.date < today ? 'confirm' : 'planned'),
    ratio: (stub) => stub.takeHome / stub.gross,

    // "Thu–Wed weeks · paid 8 days after" from a sample check; half-month and monthly schedules say when.
    describe(every, sample) {
      const lag = days(sample.to, sample.paid);
      const when = lag === 0 ? 'paid on the last day' : `paid ${lag} ${lag === 1 ? 'day' : 'days'} after`;
      if (every !== 'Every week' && every !== 'Every other week') return when[0].toUpperCase() + when.slice(1);
      return `${pay.weekday(sample.from)}–${pay.weekday(add(sample.from, 6))} weeks · ${when}`;
    },
    // Next checks after a sample, for weekly and every-other-week schedules.
    next(every, sample, today, n = 3) {
      const step = every === 'Every week' ? 7 : 14;
      const out = [];
      let from = sample.from, to = sample.to, paid = sample.paid;
      for (let i = 0; out.length < n && i < 200; i++) {
        if (paid >= today) out.push([from, to, paid]);
        from = add(from, step); to = add(to, step); paid = add(paid, step);
      }
      return out;
    },

    // Next checks for half-month and monthly schedules, with the sample's days from period end to payday
    nextByMonth(every, sample, today, n = 3) {
      const lag = days(sample.to, sample.paid), twice = every === 'Twice a month', d1 = day(sample.from).getDate();
      const end = (from) => { // the 15th, the month's last day, or the day before the next monthly period starts
        const f = day(from), y = f.getFullYear(), m = f.getMonth();
        return iso(twice && f.getDate() <= 15 ? new Date(y, m, 15, 12) : twice ? new Date(y, m + 1, 0, 12) : new Date(y, m + 1, d1 - 1, 12));
      };
      const out = [];
      for (let from = sample.from, i = 0; out.length < n && i < 200; i++) {
        const to = end(from), paid = add(to, lag);
        if (paid >= today) out.push([from, to, paid]);
        from = add(to, 1);
      }
      return out;
    },

    // One check's estimate. Fixed jobs use their set gross and take-home.
    check(job, [from, to, paid], data) {
      const base = { job, from, to, paid };
      if (!job.log) return { ...base, gross: job.gross, takeHome: job.takeHome, planned: 0, confirmed: null, toConfirm: 0, regular: null, overtime: null };
      const list = data.shiftLog.filter((s) => s.job === job.id && s.date >= from && s.date <= to);
      const week = (s) => Math.floor(days(job.sample.from, s.date) / 7);
      const weeks = {}; // week -> { h: hours, pay: straight-time pay with each shift's differential }
      let planned = 0, confirmed = 0, toConfirm = 0;
      for (const s of list) {
        const st = pay.status(s, data.today);
        if (st === 'confirm') { toConfirm++; continue; }
        const h = pay.hours(s);
        if (st === 'planned') planned += h; else confirmed += h;
        const w = (weeks[week(s)] ||= { h: 0, pay: 0 });
        w.h += h; w.pay += h * (job.rate + (s.extra || 0));
      }
      const all = Object.values(weeks);
      const regular = all.reduce((n, w) => n + Math.min(40, w.h), 0);
      const overtime = all.reduce((n, w) => n + Math.max(0, w.h - 40), 0);
      // Overtime adds half the week's average hourly rate, differentials included, for each hour past 40
      const gross = round(all.reduce((n, w) => n + w.pay + (w.h > 40 ? 0.5 * (w.pay / w.h) * (w.h - 40) : 0), 0));
      return { ...base, gross, takeHome: round(gross * pay.ratio(job.stub)), planned, confirmed, toConfirm, regular, overtime };
    },
    checks: (job, data) => job.checks.filter((k) => k[2] >= data.today).map((k) => pay.check(job, k, data)),

    // A check's take-home split across its deposit accounts. Each line: { account, kind: amount | percent | rest, value }.
    // Set amounts come out first, then percents of the whole take-home, then the remainder; none goes below $0.
    split(deposits, total) {
      const out = (deposits || []).map((d) => ({ ...d, amount: 0 }));
      let left = round(total);
      const take = (o, n) => { o.amount = round(Math.max(0, Math.min(n, left))); left = round(left - o.amount); };
      out.filter((o) => o.kind === 'amount').forEach((o) => take(o, o.value));
      out.filter((o) => o.kind === 'percent').forEach((o) => take(o, (total * o.value) / 100));
      out.filter((o) => o.kind === 'rest').forEach((o) => take(o, left));
      return out;
    },
    // "$150.00", "40%" or "Remainder"
    share: (d) => (d.kind === 'rest' ? 'Remainder' : d.kind === 'percent' ? `${d.value}%` : `$${d.value.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`),

    // Keep each logged job's next-check gross and take-home current, for screens that read them.
    update(data) {
      for (const j of data.jobs) {
        if (!j.log) continue;
        const k = pay.checks(j, data)[0];
        if (k) Object.assign(j, { gross: k.gross, takeHome: k.takeHome });
      }
    },
  };
  CC.pay = pay;
  if (CC.data) pay.update(CC.data);
})();
