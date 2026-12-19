/* Jobs & Pay (adults only): each job's pay type (hourly or salary, with overtime and holiday pay,
   decision 52), pay schedule, worked-out paydays, shift templates, and expected pay as an estimate with
   gross and take-home labeled separately. Plan: docs/plan/03-money.md ("Jobs and pay") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;

  function job(c, j) {
    const p = c.v.person(j.owner);
    const pay = j.type === 'Hourly' ? `${ui.money(j.rate)}/hr` : `${ui.whole(j.salary)}/yr`;
    const rules = [['Pay', `${j.type} · ${pay}`], ['Schedule', ui.esc(j.schedule)]];
    if (j.overtime) rules.push(['Overtime', ui.esc(j.overtime)]);
    if (j.holiday) rules.push(['Holiday', ui.esc(j.holiday)]);
    const hrs = j.period ? `<div class="card pad"><dl class="kv"><div><dt>Regular hours</dt><dd>${j.period.regular}</dd></div><div><dt>Overtime hours</dt><dd>${j.period.overtime}</dd></div><div><dt>Holiday hours</dt><dd>${j.period.holiday}</dd></div></dl></div>` : '';
    return `<h2 class="grp">${ui.dot(p)}${p.name}</h2>
      <div class="card job">
        <div class="jh">${ui.ic('briefcase')}<span><b>${ui.esc(j.name)}</b><span class="muted">${ui.esc(j.title)}</span></span></div>
        <dl class="kv">${rules.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl>
      </div>
      <div class="card pad est"><div class="lblrow"><b>Next pay · ${ui.date(j.paydays[0])}</b><span class="tag">Estimate</span></div>
        <dl class="kv"><div><dt>Gross</dt><dd>${ui.money(j.gross)}</dd></div><div><dt>Take-home</dt><dd>${ui.money(j.takeHome)}</dd></div></dl></div>
      ${hrs}
      ${ui.sec('Paydays')}
      <div class="paydays">${j.paydays.map((d) => `<span class="pd">${ui.ic('calendar')}${ui.date(d)}</span>`).join('')}</div>
      ${ui.sec('Shifts')}
      <div class="rows">${j.shifts.map(([n, t, d]) => ui.row({ icon: 'clock', title: ui.esc(n), sub: `${ui.esc(t)} · ${ui.esc(d)}` })).join('')}</div>`;
  }

  CC.pages.jobs = {
    tab: 'money',
    back: 'money',
    title: 'Jobs & Pay',
    adultOnly: true,
    right: () => `<button class="ib tap" type="button" id="addJob" aria-label="Add job">${ui.ic('plus')}</button>`,
    render(c) {
      const { v } = c;
      const next = [...v.jobs].sort((a, b) => (a.paydays[0] < b.paydays[0] ? -1 : 1))[0];
      const np = v.person(next.owner);
      return `<div class="hero"><div class="lbl">Next payday</div><div class="num">${ui.date(next.paydays[0])}</div><div class="sub">${np.name} · ${ui.esc(next.name)}</div>
          <div class="split"><span>Gross (estimate)<br><b>${ui.money(next.gross)}</b></span><span style="text-align:right">Take-home (estimate)<br><b>${ui.money(next.takeHome)}</b></span></div></div>
        ${v.jobs.map((j) => job(c, j)).join('')}`;
    },
    bind(m, c) {
      document.getElementById('addJob')?.addEventListener('click', () => c.app.sheet('Add Job', `
        <label class="field"><span>Job</span><input type="text" autocomplete="off"></label>
        <div class="field"><span>Pay</span>${ui.chips('payType', [['hourly', 'Hourly'], ['salary', 'Salary']], 'hourly')}</div>
        <label class="field"><span>Rate</span><input type="text" inputmode="decimal"></label>
        <label class="field"><span>Schedule</span><select><option>Every week</option><option>Every other week</option><option>Twice a month</option><option>Monthly</option></select></label>
        <label class="field"><span>Overtime</span><select><option>1.5× past 40 hrs/week</option><option>None</option></select></label>
        <label class="field"><span>Holiday</span><select><option>1.5× on holidays</option><option>Paid holidays</option><option>None</option></select></label>
        <button class="btn p w tap" type="button" data-add>${ui.ic('plus')}Add Job</button>`, (body, close) => {
        body.querySelectorAll('[data-chip=payType]').forEach((b) => b.addEventListener('click', () => body.querySelectorAll('[data-chip=payType]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
        body.querySelector('[data-add]').addEventListener('click', () => { close(); c.app.toast('Job added'); });
      }));
    },
  };
})();
