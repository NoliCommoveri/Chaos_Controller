/* Shift Log (adults only), one person's shifts across their hourly jobs: past shifts waiting to be
   confirmed (Confirm, or Change the times first), planned shifts coming up, and every worked shift by date
   with its start and end, so past dates show the times worked (decisions 76-77). Add Shift logs one that
   wasn't scheduled. Plan: docs/plan/03-money.md ("Jobs and pay") */
(() => {
  const CC = globalThis.CC;
  const { ui, pay } = CC;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const when = (d) => `${pay.weekday(d)}, ${MON[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;

  function jobsOf(c) { return c.v.jobs.filter((j) => j.owner === c.arg && j.type === 'Hourly'); }
  function shiftsOf(c) {
    const jobs = jobsOf(c), f = c.st.job || 'all';
    const ids = new Set(jobs.filter((j) => f === 'all' || j.id === f).map((j) => j.id));
    return c.data.shiftLog.filter((s) => ids.has(s.job));
  }
  const jobName = (c, s) => ui.esc(c.data.jobs.find((j) => j.id === s.job).name);

  // Confirm, change or correct one shift's times
  function edit(c, s) {
    const st = pay.status(s, c.data.today);
    const title = st === 'confirm' ? 'Confirm Shift' : 'Change Shift';
    c.app.sheet(title, `<p class="muted sheet-sub">${jobName(c, s)} · ${when(s.date)}</p>
      <label class="field"><span>Start</span><input type="time" data-t="start" value="${s.start}"></label>
      <label class="field"><span>End</span><input type="time" data-t="end" value="${s.end}"></label>
      <div class="card pad"><dl class="kv"><div><dt>Hours</dt><dd id="shHrs">${pay.hours(s)}</dd></div></dl></div>
      <button class="btn p w tap" type="button" data-save>${ui.ic('check')}${st === 'confirm' ? 'Confirm' : 'Save'}</button>`, (body, close) => {
      const read = () => ({ start: body.querySelector('[data-t=start]').value, end: body.querySelector('[data-t=end]').value });
      body.querySelectorAll('[data-t]').forEach((i) => i.addEventListener('input', () => { const t = read(); if (t.start && t.end) body.querySelector('#shHrs').textContent = pay.hours(t); }));
      body.querySelector('[data-save]').addEventListener('click', () => {
        const t = read();
        if (!t.start || !t.end) return;
        const before = { ...s };
        Object.assign(s, t, st === 'confirm' ? { confirmed: true } : {});
        pay.update(c.data);
        close(); c.app.refresh();
        c.app.toast(st === 'confirm' ? 'Shift confirmed' : 'Shift saved', () => { Object.assign(s, before); pay.update(c.data); });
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
    c.app.sheet('Add Shift', `<label class="field"><span>Job</span><select data-a="job">${jobs.map((j) => `<option value="${j.id}"${j.id === first ? ' selected' : ''}>${ui.esc(j.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Date</span><input type="date" data-a="date" value="${today}"></label>
      <label class="field"><span>Start</span><input type="time" data-a="start"></label>
      <label class="field"><span>End</span><input type="time" data-a="end"></label>
      <button class="btn p w tap" type="button" data-save>${ui.ic('plus')}Add Shift</button>`, (body, close) => {
      body.querySelector('[data-save]').addEventListener('click', () => {
        const o = {}; body.querySelectorAll('[data-a]').forEach((i) => { o[i.dataset.a] = i.value; });
        if (!o.date || !o.start || !o.end) return;
        // A shift logged for a past date is one you worked
        const s = { id: 's' + Date.now(), ...o, confirmed: o.date < today };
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
    right: () => `<button class="ib tap" type="button" id="addShift" aria-label="Add shift">${ui.ic('plus')}</button>`,
    render(c) {
      const p = c.v.person(c.arg);
      const jobs = jobsOf(c);
      if (!p || !jobs.length) return ui.empty('clock', 'No shifts');
      const today = c.data.today;
      const list = shiftsOf(c);
      const by = (st) => list.filter((s) => pay.status(s, today) === st);
      const toConfirm = by('confirm').sort((a, b) => (a.date < b.date ? -1 : 1));
      const planned = by('planned').sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start < b.start ? -1 : 1));
      const worked = by('worked').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.start < b.start ? 1 : -1));
      const sub = (s) => `${pay.span(s)}<br>${jobName(c, s)}`;
      const filter = jobs.length > 1 ? ui.chips('job', [['all', 'All'], ...jobs.map((j) => [j.id, j.name])], c.st.job || 'all') : '';
      return `<h2 class="grp">${ui.dot(p)}${p.name}</h2>${filter}
        ${toConfirm.length ? `${ui.sec('To Confirm')}<div class="rows">${toConfirm.map((s) => `<div class="row sug shf">${ui.ic('clock')}<span class="t"><b>${when(s.date)}</b><span>${sub(s)}</span></span><span class="btns"><button class="btn p sm tap" type="button" data-ok="${s.id}">Confirm</button><button class="btn s sm tap" type="button" data-edit="${s.id}">Change</button></span></div>`).join('')}</div>` : ''}
        ${ui.sec('Coming Up')}
        ${planned.length ? `<div class="rows">${planned.map((s) => ui.row({ icon: 'calendar', title: when(s.date), sub: sub(s), amt: pay.hrs(pay.hours(s)), amtSub: 'Planned', act: 'edit', attrs: `data-edit="${s.id}"` })).join('')}</div>` : ui.empty('calendar', 'No shifts coming up')}
        ${ui.sec('Worked')}
        ${worked.length ? `<div class="rows">${worked.map((s) => ui.row({ icon: 'clock', title: when(s.date), sub: sub(s), amt: pay.hrs(pay.hours(s)), act: 'edit', attrs: `data-edit="${s.id}"` })).join('')}</div>` : ui.empty('clock', 'No worked shifts')}`;
    },
    bind(m, c) {
      const find = (id) => c.data.shiftLog.find((s) => s.id === id);
      m.querySelectorAll('[data-ok]').forEach((b) => b.addEventListener('click', () => confirm(c, find(b.dataset.ok))));
      m.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => edit(c, find(b.dataset.edit))));
      document.getElementById('addShift')?.addEventListener('click', () => add(c));
    },
  };
})();
