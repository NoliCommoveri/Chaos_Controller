/* Shift Log (adults only), one person's shifts across their hourly jobs: past shifts waiting to be
   confirmed (Confirm, or Change the times first), planned shifts coming up, and every worked shift by date
   with its start and end, so past dates show the times worked (decisions 76-77). Add Shift logs one that
   wasn't scheduled. Each shift names its site, and can be a special assignment with an extra amount per hour
   (decisions 86-87). To Confirm, Coming Up and Worked are tabs (decision 88); Worked shows the past eight days, older ones 10 at a
   time behind Show More (decision 89). Plan: docs/plan/03-money.md ("Jobs and pay") */
(() => {
  const CC = globalThis.CC;
  const { ui, pay } = CC;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = (d) => `${pay.weekday(d)}, ${MON[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;

  function jobsOf(c) { return c.v.jobs.filter((j) => j.owner === c.arg && j.type === 'Hourly'); }
  // An archived job's worked shifts stay in the log
  const loggedJobs = (c) => CC.withArchived(c.data, 'job').filter((j) => j.owner === c.arg && j.type === 'Hourly');
  function shiftsOf(c) {
    const jobs = loggedJobs(c), f = c.st.job || 'all';
    const ids = new Set(jobs.filter((j) => f === 'all' || j.id === f).map((j) => j.id));
    return c.data.shiftLog.filter((s) => ids.has(s.job));
  }
  const jobName = (c, s) => ui.esc(CC.nameOf(CC.find(c.data, 'job', s.job)));
  const jobOf = (c, id) => CC.find(c.data, 'job', id);
  // "Special +$2.00/hr" on a special assignment's row (decision 87)
  const special = (s) => (s.extra ? `<span class="tags"><span class="tag inf">Special +${ui.money(s.extra)}/hr</span></span>` : '');

  const siteName = (id) => CC.nameOf(CC.find(CC.data, 'location', id)); // a site is a location (decision 187)
  // Site, and a special assignment's extra per hour: shared by Add Shift, Confirm Shift and Change Shift (decisions 86-87)
  const siteOptions = (j, cur) => [...(j.sites || []), ...(cur && !(j.sites || []).includes(cur) ? [cur] : [])].map((n) => `<option value="${n}"${n === cur ? ' selected' : ''}>${ui.esc(siteName(n))}</option>`).join('');
  const extraFields = (j, s = {}) => `<label class="field"${(j.sites || []).length || s.site ? '' : ' hidden'}><span>Site</span><select data-x="site">${siteOptions(j, s.site)}</select></label>
      <label class="switch"><span>Special assignment</span><input type="checkbox" data-x="sp"${s.extra ? ' checked' : ''}><i aria-hidden="true"></i></label>
      <label class="field"${s.extra ? '' : ' hidden'}><span>Extra per hour</span><input type="text" inputmode="decimal" data-x="extra" value="${s.extra ? s.extra.toFixed(2) : ''}"></label>`;
  function bindExtra(body) {
    const sp = body.querySelector('[data-x=sp]');
    sp.addEventListener('change', () => { body.querySelector('[data-x=extra]').closest('.field').hidden = !sp.checked; });
  }
  // { site, extra } from the fields, or null when a special assignment has no amount
  function readExtra(body) {
    const site = body.querySelector('[data-x=site]').value || undefined;
    if (!body.querySelector('[data-x=sp]').checked) return { site, extra: undefined };
    const extra = parseFloat(body.querySelector('[data-x=extra]').value.replace(/[$,]/g, ''));
    return extra > 0 ? { site, extra } : null;
  }

  // One shift, with the pencil to change, archive or delete it (decision 148)
  function open(c, s) {
    c.app.sheet(when(s.date), CC.form.details([['Job', jobName(c, s)], ['Hours', `${pay.span(s)} · ${pay.hrs(pay.hours(s))}`], s.site && ['Site', ui.esc(siteName(s.site))], s.extra && ['Special assignment', `+${ui.money(s.extra)}/hr`],
      ['Status', { worked: 'Worked', confirm: 'To confirm', planned: 'Planned' }[pay.status(s, c.data.today)]]]), null, () => edit(c, s));
  }

  // Confirm, change or correct one shift's times
  function edit(c, s) {
    const st = pay.status(s, c.data.today);
    const title = st === 'confirm' ? 'Confirm Shift' : 'Change Shift';
    c.app.sheet(title, `<p class="muted sheet-sub">${jobName(c, s)} · ${when(s.date)}</p>
      <label class="field"><span>Start</span><input type="time" data-t="start" value="${s.start}"></label>
      <label class="field"><span>End</span><input type="time" data-t="end" value="${s.end}"></label>
      ${extraFields(jobOf(c, s.job), s)}
      <div class="card pad"><dl class="kv"><div><dt>Hours</dt><dd id="shHrs">${pay.hours(s)}</dd></div></dl></div>
      <button class="btn p w tap" type="button" data-save>${ui.ic('check')}${st === 'confirm' ? 'Confirm' : 'Save'}</button>
      ${CC.keep.buttons(c, { kind: 'shift', rec: s })}`, (body, close) => {
      CC.keep.bind(body, c, { kind: 'shift', rec: s });
      const read = () => ({ start: body.querySelector('[data-t=start]').value, end: body.querySelector('[data-t=end]').value });
      body.querySelectorAll('[data-t]').forEach((i) => i.addEventListener('input', () => { const t = read(); if (t.start && t.end) body.querySelector('#shHrs').textContent = pay.hours(t); }));
      bindExtra(body);
      body.querySelector('[data-save]').addEventListener('click', () => {
        const t = read();
        if (!t.start || !t.end) return;
        const x = readExtra(body);
        if (!x) { c.app.toast('Enter the extra per hour'); return; }
        const before = { ...s };
        Object.assign(s, t, x, st === 'confirm' ? { confirmed: true } : {});
        if (!s.extra) delete s.extra;
        pay.update(c.data);
        close(); c.app.refresh();
        c.app.toast(st === 'confirm' ? 'Shift confirmed' : 'Shift saved', () => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, before); pay.update(c.data); });
      });
    });
  }

  function confirm(c, s) {
    s.confirmed = true;
    pay.update(c.data);
    c.app.refresh();
    c.app.toast('Shift confirmed', () => { s.confirmed = false; pay.update(c.data); });
  }

  function add(c) {
    const jobs = jobsOf(c), today = c.data.today;
    const first = c.st.job && c.st.job !== 'all' ? c.st.job : jobs[0].id;
    c.app.sheet('Add Shift', `<label class="field"><span>Job</span><select data-a="job">${jobs.map((j) => `<option value="${j.id}"${j.id === first ? ' selected' : ''}>${ui.esc(CC.nameOf(j))}</option>`).join('')}</select></label>
      <label class="field"><span>Date</span><input type="date" data-a="date" value="${today}"></label>
      <label class="field"><span>Start</span><input type="time" data-a="start"></label>
      <label class="field"><span>End</span><input type="time" data-a="end"></label>
      ${extraFields(jobOf(c, first))}
      <button class="btn p w tap" type="button" data-save>${ui.ic('plus')}Add Shift</button>`, (body, close) => {
      bindExtra(body);
      // The site list follows the job
      body.querySelector('[data-a=job]').addEventListener('change', (e) => {
        const j = jobOf(c, e.target.value), sel = body.querySelector('[data-x=site]');
        sel.innerHTML = siteOptions(j);
        sel.closest('.field').hidden = !(j.sites || []).length;
      });
      body.querySelector('[data-save]').addEventListener('click', () => {
        const o = {}; body.querySelectorAll('[data-a]').forEach((i) => { o[i.dataset.a] = i.value; });
        if (!o.date || !o.start || !o.end) return;
        const x = readExtra(body);
        if (!x) { c.app.toast('Enter the extra per hour'); return; }
        // A shift logged for a past date is one you worked
        const s = { id: 's' + Date.now(), ...o, ...x, confirmed: o.date < today };
        if (!s.extra) delete s.extra;
        c.data.shiftLog.push(s);
        pay.update(c.data);
        close(); c.app.refresh();
        c.app.toast('Shift added', () => { c.data.shiftLog.splice(c.data.shiftLog.indexOf(s), 1); pay.update(c.data); });
      });
    });
  }

  CC.pages.shifts = {
    tab: 'money',
    back: 'jobs',
    title: 'Shift Log',
    adultOnly: true,
    right: (c) => (!jobsOf(c).length ? '<span></span>' : `<button class="ib tap" type="button" id="addShift" aria-label="Add shift">${ui.ic('plus')}</button>`),
    render(c) {
      const p = c.v.person(c.arg);
      const jobs = jobsOf(c);
      if (!p || !loggedJobs(c).length) return ui.empty('clock', 'No shifts');
      const today = c.data.today;
      const list = shiftsOf(c);
      const by = (st) => list.filter((s) => pay.status(s, today) === st);
      const toConfirm = by('confirm').sort((a, b) => (a.date < b.date ? -1 : 1));
      const planned = by('planned').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start < b.start ? -1 : 1));
      const worked = by('worked').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.start < b.start ? 1 : -1));
      const sub = (s) => `${pay.span(s)}<br>${s.site ? `${ui.esc(siteName(s.site))}<br>` : ''}${jobName(c, s)}${special(s)}`;
      const filter = jobs.length > 1 ? ui.chips('job', [['all', 'All'], ...jobs.map((j) => [j.id, CC.nameOf(j)])], c.st.job || 'all') : '';
      const tab = c.st.tab || (toConfirm.length ? 'confirm' : 'up');
      const tabs = `<div class="tabs" role="tablist">${[['confirm', 'To Confirm', toConfirm.length], ['up', 'Coming Up', planned.length], ['worked', 'Worked', worked.length]].map(([v, l, n]) => `<button class="tab tap" role="tab" data-chip="tab" data-v="${v}" aria-selected="${v === tab}">${l} <span class="n">${n}</span></button>`).join('')}</div>`;
      const row = (s) => ui.row({ icon: 'clock', title: when(s.date), sub: sub(s), amt: pay.hrs(pay.hours(s)), act: 'open', attrs: `data-open="${s.id}"` });
      let body;
      if (tab === 'confirm') body = toConfirm.length ? `<div class="rows">${toConfirm.map((s) => `<div class="row sug shf">${ui.ic('clock')}<span class="t"><b>${when(s.date)}</b><span>${sub(s)}</span></span><span class="btns"><button class="btn p sm tap" type="button" data-ok="${s.id}">Confirm</button><button class="btn s sm tap" type="button" data-edit="${s.id}">Change</button></span></div>`).join('')}</div>` : ui.empty('check', 'All confirmed');
      else if (tab === 'up') body = planned.length ? `<div class="rows">${planned.map((s) => ui.row({ icon: 'calendar', title: when(s.date), sub: sub(s), amt: pay.hrs(pay.hours(s)), amtSub: 'Planned', act: 'open', attrs: `data-open="${s.id}"` })).join('')}</div>` : ui.empty('calendar', 'No shifts coming up');
      else {
        // Worked in the past eight days, newest first; older ones 10 at a time behind Show More (decision 89)
        const from = pay.add(today, -8);
        const recent = worked.filter((x) => x.date >= from), older = worked.filter((x) => x.date < from);
        const shown = older.slice(0, c.st.more || 0), left = older.length - shown.length;
        body = worked.length ? `${recent.length || shown.length ? `<div class="rows">${[...recent, ...shown].map(row).join('')}</div>` : ui.empty('clock', 'No shifts in the past 8 days')}
          ${left ? `<button class="btn s w tap" type="button" id="moreWorked" data-more>${ui.ic('chev', 'dn')}Show ${Math.min(10, left)} More</button>` : ''}` : ui.empty('clock', 'No worked shifts');
      }
      return `<h2 class="grp">${ui.dot(p)}${p.name}</h2>${filter}${tabs}${body}`;
    },
    bind(m, c) {
      const find = (id) => c.data.shiftLog.find((s) => s.id === id);
      m.querySelector('[data-more]')?.addEventListener('click', () => {
        const before = m.querySelectorAll('.rows .row').length;
        c.st.more = (c.st.more || 0) + 10; c.app.refresh();
        // With nothing left to show, the button goes; focus moves to the first shift it added
        if (!m.querySelector('#moreWorked')) m.querySelectorAll('.rows .row')[before]?.focus({ preventScroll: true });
      });
      m.querySelectorAll('[data-ok]').forEach((b) => b.addEventListener('click', () => confirm(c, find(b.dataset.ok))));
      m.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => open(c, find(b.dataset.open))));
      m.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => edit(c, find(b.dataset.edit))));
      document.getElementById('addShift')?.addEventListener('click', () => add(c));
    },
  };
})();
