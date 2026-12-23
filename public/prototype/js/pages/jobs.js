/* Jobs & Pay (adults only): Next payday for the chip that's on, then All and each adult as filter chips; it opens
   on All, so the first view is the soonest payday of anyone's (decision 83). For each person, Upcoming Checks
   across all their jobs with month totals (decision 81), folded into its heading with a count (decision 85),
   a link to their shift log, and one row per job that opens the job's own page (decision 85).
   A job's page: Next Pay (the next check as an estimate, gross and take-home labeled separately, its hours, and
   the accounts it's deposited in by amount, percent or remainder, decision 82) and Details (pay type, hourly or
   salary, with overtime and holiday pay, decision 52; pay schedule set from a sample check, decision 79; pay
   stub, decision 80; worked-out paydays, shift templates with their sites, and the job's sites, folded, decision 86). The pencil edits, archives or deletes a job, a template or a site (decision 148). Plan: docs/plan/03-money.md ("Jobs and pay") */
(() => {
  const CC = globalThis.CC;
  const { ui, pay } = CC;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const EVERY = ['Every week', 'Every other week', 'Twice a month', 'Monthly'];

  // "Dec 3–16", or "Dec 31–Jan 13" across months
  const range = (a, b) => (a.slice(0, 7) === b.slice(0, 7) ? `${ui.date(a)}–${+b.slice(8)}` : `${ui.date(a)}–${ui.date(b)}`);
  const pct = (stub) => `${(Math.round(pay.ratio(stub) * 1000) / 10).toFixed(1)}%`;

  function upcoming(c, person) {
    const list = c.v.jobs.filter((j) => j.owner === person.id).flatMap((j) => pay.checks(j, c.data)).sort((a, b) => (a.paid < b.paid ? -1 : 1));
    const months = [];
    for (const k of list) {
      const m = k.paid.slice(0, 7);
      if (!months.length || months[months.length - 1].m !== m) months.push({ m, list: [] });
      months[months.length - 1].list.push(k);
    }
    const open = c.st.upOpen?.[person.id];
    const fold = `<button class="sec-h fold tap" type="button" id="up-${person.id}" data-up="${person.id}" aria-expanded="${!!open}"><span>Upcoming <span class="nw">Checks<span class="n">${list.length}</span></span></span><span class="fr"><span class="tag">Estimate</span>${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>`;
    if (!open) return fold;
    return `${fold}
      ${months.map(({ m, list: ks }) => {
        const g = ks.reduce((n, k) => n + k.gross, 0), t = ks.reduce((n, k) => n + k.takeHome, 0);
        return `<div class="rows">${ui.row({ icon: 'chart', title: `${MONTHS[+m.slice(5) - 1]} total`, sub: `${ks.length} ${ks.length === 1 ? 'check' : 'checks'}`, amt: ui.money(t), amtSub: `Gross ${ui.money(g)}`, attrs: 'data-total' }).replace('class="row"', 'class="row tot"')}
          ${ks.map((k) => ui.row({
            icon: 'income',
            title: ui.esc(CC.nameOf(k.job)),
            sub: `Paid ${ui.date(k.paid)}<br>Work dates ${range(k.from, k.to)}${k.planned ? `<span class="tags"><span class="tag inf">${pay.hrs(k.planned)} planned</span></span>` : ''}`,
            amt: ui.money(k.takeHome),
            amtSub: `Gross ${ui.money(k.gross)}`,
          })).join('')}</div>`;
      }).join('')}`;
  }

  function shiftLink(c, person) {
    if (!c.v.jobs.some((j) => j.owner === person.id && j.type === 'Hourly')) return '';
    const ids = new Set(c.v.jobs.filter((j) => j.owner === person.id).map((j) => j.id));
    const n = c.data.shiftLog.filter((s) => ids.has(s.job) && pay.status(s, c.data.today) === 'confirm').length;
    return `<div class="rows">${ui.row({ icon: 'clock', title: 'Shift Log', sub: n ? `${n} to confirm` : 'All confirmed', href: `#shifts-${person.id}` })}</div>`;
  }

  // One job on Jobs & Pay: opens its own page
  function jobRow(c, j) {
    const rate = j.type === 'Hourly' ? `${ui.money(j.rate)}/hr` : `${ui.whole(j.salary)}/yr`;
    const k = pay.checks(j, c.data)[0];
    return ui.row({ icon: 'briefcase', title: ui.esc(CC.nameOf(j)), sub: `${ui.esc(j.title)}<br>${rate}`, amt: ui.money(k.takeHome), amtSub: `Paid ${ui.date(k.paid)}`, href: `#job-${j.id}` });
  }

  function job(c, j, tab) {
    const rate = j.type === 'Hourly' ? `${ui.money(j.rate)}/hr` : `${ui.whole(j.salary)}/yr`;
    const { v } = c;
    const rules = [['Pay', `${j.type} · ${rate}`], ['Schedule', ui.esc(j.schedule)], ['Pay period', ui.esc(pay.describe(j.every, j.sample))]];
    if (j.overtime) rules.push(['Overtime', ui.esc(j.overtime)]);
    if (j.holiday) rules.push(['Holiday', ui.esc(j.holiday)]);
    rules.push(['Take-home', `${pct(j.stub)} of gross`]);
    const k = pay.checks(j, c.data)[0];
    let hrs = '';
    if (j.period) hrs = `<div class="card pad"><dl class="kv"><div><dt>Regular hours</dt><dd>${j.period.regular}</dd></div><div><dt>Overtime hours</dt><dd>${j.period.overtime}</dd></div><div><dt>Holiday hours</dt><dd>${j.period.holiday}</dd></div></dl></div>`;
    else if (j.log) {
      const lines = [['Regular hours', k.regular], ['Overtime hours', k.overtime], ['Planned hours', k.planned]];
      if (k.toConfirm) lines.push(['To confirm', `${k.toConfirm} ${k.toConfirm === 1 ? 'shift' : 'shifts'}`]);
      hrs = `<div class="card pad"><dl class="kv">${lines.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`;
    }
    if (tab === 'next') return `<div class="card pad est"><div class="lblrow"><b>Next pay · ${ui.date(k.paid)}</b><span class="tag">Estimate</span></div>
        <dl class="kv"><div><dt>Work dates</dt><dd>${range(k.from, k.to)}</dd></div><div><dt>Gross</dt><dd>${ui.money(k.gross)}</dd></div><div><dt>Take-home</dt><dd>${ui.money(k.takeHome)}</dd></div></dl></div>
      ${hrs}
      ${ui.sec('Deposits', '<span class="tag">Estimate</span>')}
      <div class="rows">${(j.deposits || []).length ? pay.split(j.deposits, k.takeHome).map((d) => depRow(v, d)).join('') : ui.empty('bank', 'No deposit accounts')}</div>`;
    return `<div class="card job">
        <div class="jh">${ui.ic('briefcase')}<span><b>${ui.esc(CC.nameOf(j))}</b><span class="muted">${ui.esc(j.title)}</span></span></div>
        <dl class="kv">${rules.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
        <div class="btns jb"><button class="btn s sm tap" type="button" data-sched="${j.id}">${ui.ic('calendar')}Pay Schedule</button><button class="btn s sm tap" type="button" data-stub="${j.id}">${ui.ic('note')}Pay Stub</button><button class="btn s sm tap" type="button" data-dep="${j.id}">${ui.ic('bank')}Deposits</button></div>
      </div>
      ${ui.sec('Paydays')}
      <div class="paydays">${j.paydays.map((d) => `<span class="pd">${ui.ic('calendar')}${ui.date(d)}</span>`).join('')}</div>
      ${ui.sec('Shifts')}
      <div class="rows">${j.shifts.map(([n, t, d, site], i) => ui.row({ icon: 'clock', title: ui.esc(n), sub: `${ui.esc(t)} · ${ui.esc(d)}${site ? `<br>${ui.esc(siteName(site))}` : ''}`, act: 'tpl', attrs: `data-tpl="${i}"` })).join('') || ui.empty('clock', 'No shifts')}</div>
      <button class="btn s w tap" type="button" data-addtpl>${ui.ic('plus')}Add Shift Template</button>
      ${sites(c, j)}`;
  }

  // A site is a location (decision 187)
  const siteName = (id) => CC.nameOf(CC.find(CC.data, 'location', id));
  // A job's sites (decision 86), folded into its heading with a count; Add Site under them when open
  function sites(c, j) {
    const list = j.sites || [], open = c.st.sitesOpen;
    return `<button class="sec-h fold tap" type="button" id="sites-${j.id}" data-sites aria-expanded="${!!open}"><span>Sites<span class="n">${list.length}</span></span><span class="fr">${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>
      ${open ? `${list.length ? `<div class="rows">${list.map((n, i) => ui.row({ icon: 'pin', title: ui.esc(siteName(n)), act: 'site', attrs: `data-site="${i}"` })).join('')}</div>` : ui.empty('pin', 'No sites')}
      <button class="btn s w tap" type="button" data-addsite="${j.id}">${ui.ic('plus')}Add Site</button>` : ''}`;
  }

  function openSite(c, j, n) {
    c.app.sheet(ui.esc(siteName(n)), CC.form.details([['Job', ui.esc(CC.nameOf(j))], ['Shifts', c.data.shiftLog.filter((x) => x.job === j.id && x.site === n).length]]), null, () => siteSheet(c, j, n));
  }
  // Adding a site, picked from the locations or typed, or renaming n: its shifts and templates name the location
  function siteSheet(c, j, n) {
    const F = CC.form, B = CC.views.businesses, item = n && { kind: 'site', rec: n, parent: j }, { data } = c;
    const free = data.locations.filter((l) => !l.home && !(j.sites || []).includes(l.id)).map((l) => ({ id: l.id, name: CC.nameOf(l) }));
    c.app.sheet(n ? `Edit ${ui.esc(siteName(n))}` : 'Add Site', `<p class="muted sheet-sub">${ui.esc(CC.nameOf(j))}</p>
      ${n ? F.text('stSite', 'Site', siteName(n)) : B.pick({ id: 'stSite', label: 'Site', list: free, other: 'Not Listed' })}${F.save(item, c, 'Add Site')}`, (body, close) => { if (!n) B.bindPick(body, 'stSite'); F.bindSave(body, c, item, (val) => {
      if (n) {
        const to = val('stSite');
        if (!to) return 'Enter the site';
        if (j.sites.some((x) => x !== n && siteName(x) === to)) return 'Already a site';
        F.change(c, CC.find(data, 'location', n), { name: to });
        return;
      }
      const { business: id, typed } = B.readPick(body, 'stSite', free);
      if (!id && !typed) return 'Enter the site';
      if (id) { F.add(c, (j.sites ||= []), id, 'Site added'); return; }
      if ((j.sites || []).some((x) => siteName(x) === typed)) return 'Already a site';
      const l = { id: 'loc' + Date.now(), name: typed };
      data.locations.push(l);
      F.add(c, (j.sites ||= []), l.id, 'Site added', () => data.locations.splice(data.locations.indexOf(l), 1));
    }); });
  }

  // "7:00 AM–3:30 PM" and back to the 24-hour times a time field takes
  const to24 = (t) => { const [, h, m, ap] = /(\d+):(\d+) (AM|PM)/.exec(t); return `${String((+h % 12) + (ap === 'PM' ? 12 : 0)).padStart(2, '0')}:${m}`; };
  function openTemplate(c, j, t) {
    c.app.sheet(ui.esc(t[0]), CC.form.details([['Job', ui.esc(CC.nameOf(j))], ['Hours', ui.esc(t[1])], ['Days', ui.esc(t[2])], t[3] && ['Site', ui.esc(siteName(t[3]))]]), null, () => templateForm(c, j, t));
  }
  // Adding a shift template, or changing t
  function templateForm(c, j, t) {
    const F = CC.form, item = t && { kind: 'template', rec: t, parent: j };
    const [from, to] = t ? t[1].split('–').map(to24) : ['', ''];
    c.app.sheet(t ? `Edit ${ui.esc(t[0])}` : 'Add Shift Template', `<p class="muted sheet-sub">${ui.esc(CC.nameOf(j))}</p>
      ${F.text('tpName', 'Name', t?.[0])}
      ${F.text('tpFrom', 'Start', from, 'type="time"')}${F.text('tpTo', 'End', to, 'type="time"')}
      ${F.text('tpDays', 'Days', t?.[2])}
      ${(j.sites || []).length ? F.select('tpSite', 'Site', [['', 'None'], ...j.sites.map((x) => [x, siteName(x)])], t?.[3] || '') : ''}
      ${F.save(item, c, 'Add Shift Template')}`, (body, close) => F.bindSave(body, c, item, (val) => {
      if (!val('tpName')) return 'Name is required';
      if (!val('tpFrom') || !val('tpTo')) return 'Start and end are required';
      if (!val('tpDays')) return 'Days are required';
      const n = [val('tpName'), pay.span({ start: val('tpFrom'), end: val('tpTo') }), val('tpDays'), body.querySelector('#tpSite')?.value || undefined];
      if (!t) { F.add(c, j.shifts, n, 'Shift template added'); return; }
      const was = [...t];
      t.splice(0, t.length, ...n); close(); c.app.refresh();
      c.app.toast('Saved', () => t.splice(0, t.length, ...was));
    }));
  }

  // One deposit line on a job card: account, whose it is, its share, and what the next check puts there
  function depRow(v, d) {
    const a = CC.data.accounts.find((x) => x.id === d.account);
    return ui.row({ icon: a.kind === 'savings' ? 'piggy' : 'bank', title: ui.esc(a.name), sub: `${CC.accountLabel(v, a)} · ${pay.share(d)}`, amt: ui.money(d.amount) });
  }

  // Deposits: which checking and savings accounts the job's owner is on get each check's take-home (decision 82)
  function depositSheet(c, j) {
    const { v, data } = c;
    const accts = data.accounts.filter((a) => (a.kind === 'checking' || a.kind === 'savings') && a.owners.includes(j.owner));
    const k = pay.checks(j, data)[0];
    const lines = (j.deposits || []).map((d) => ({ ...d }));
    if (!lines.length) lines.push({ account: accts[0].id, kind: 'rest' });
    const KINDS = [['amount', 'Amount'], ['percent', 'Percent'], ['rest', 'Remainder']];
    const line = (d, i) => `<div class="card pad dep" data-i="${i}">
        <label class="field"><span>Account</span><select data-f="account">${accts.map((a) => `<option value="${a.id}"${a.id === d.account ? ' selected' : ''}>${ui.esc(a.name)} · ${CC.accountLabel(v, a)}</option>`).join('')}</select></label>
        <div class="dep2"><label class="field"><span>Gets</span><select data-f="kind">${KINDS.map(([x, l]) => `<option value="${x}"${x === d.kind ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field"${d.kind === 'rest' ? ' hidden' : ''}><span>${d.kind === 'percent' ? 'Percent' : 'Amount'}</span><input type="text" inputmode="decimal" data-f="value" value="${d.kind === 'rest' || d.value == null ? '' : d.value}"></label></div>
        <button class="btn s sm tap" type="button" data-rm aria-label="Remove ${ui.esc(data.accounts.find((a) => a.id === d.account).name)}">${ui.ic('close')}Remove</button>
      </div>`;
    c.app.sheet('Deposits', `<p class="muted sheet-sub">${ui.esc(CC.nameOf(j))}</p><div id="depLines"></div>
      <button class="btn s w tap" type="button" data-more>${ui.ic('plus')}Add Account</button>
      <div id="depPrev"></div>
      <button class="btn p w tap" type="button" data-save>${ui.ic('check')}Save</button>`, (body, close) => {
      const box = body.querySelector('#depLines');
      const read = () => body.querySelectorAll('.dep').forEach((el) => {
        const d = lines[+el.dataset.i];
        d.account = el.querySelector('[data-f=account]').value;
        d.kind = el.querySelector('[data-f=kind]').value;
        const n = parseFloat(el.querySelector('[data-f=value]').value.replace(/[$,%]/g, ''));
        if (d.kind === 'rest') delete d.value; else d.value = n;
      });
      const preview = () => {
        read();
        const ok = lines.every((d) => d.kind === 'rest' || d.value > 0);
        body.querySelector('#depPrev').innerHTML = ok ? `${ui.sec(`Next Pay · ${ui.date(k.paid)}`, '<span class="tag">Estimate</span>')}
          <div class="card pad dep-prev"><dl class="kv named">${pay.split(lines, k.takeHome).map((d) => `<div><dt>${ui.esc(data.accounts.find((a) => a.id === d.account).name)} · ${CC.accountLabel(v, data.accounts.find((a) => a.id === d.account))}</dt><dd>${ui.money(d.amount)}</dd></div>`).join('')}
          <div><dt>Take-home</dt><dd>${ui.money(k.takeHome)}</dd></div></dl></div>` : '';
      };
      const draw = (focus) => {
        box.innerHTML = lines.map(line).join('');
        box.querySelectorAll('.dep').forEach((el) => {
          el.querySelectorAll('select,input').forEach((i) => i.addEventListener(i.tagName === 'INPUT' ? 'input' : 'change', preview));
          // Remainder has no value; Amount and Percent name theirs, without redrawing the line
          el.querySelector('[data-f=kind]').addEventListener('change', (e) => {
            const f = el.querySelector('[data-f=value]').closest('.field');
            f.hidden = e.target.value === 'rest';
            f.querySelector('span').textContent = e.target.value === 'percent' ? 'Percent' : 'Amount';
          });
          el.querySelector('[data-rm]').addEventListener('click', () => {
            read();
            if (lines.length === 1) { c.app.toast('Keep at least one account'); return; }
            const i = +el.dataset.i;
            lines.splice(i, 1);
            draw(Math.min(i, lines.length - 1));
          });
        });
        if (focus != null) box.querySelector(`.dep[data-i="${focus}"] [data-f=account]`)?.focus();
        preview();
      };
      draw();
      body.querySelector('[data-more]').addEventListener('click', () => {
        read();
        const used = new Set(lines.map((d) => d.account));
        lines.push({ account: (accts.find((a) => !used.has(a.id)) || accts[0]).id, kind: 'amount' });
        draw(lines.length - 1);
      });
      body.querySelector('[data-save]').addEventListener('click', () => {
        read();
        const err = lines.filter((d) => d.kind === 'rest').length !== 1 ? 'One account gets the remainder'
          : lines.some((d) => d.kind !== 'rest' && !(d.value > 0)) ? 'Enter each amount and percent'
            : lines.filter((d) => d.kind === 'percent').reduce((n, d) => n + d.value, 0) > 100 ? 'Percents add up to more than 100%'
              : new Set(lines.map((d) => d.account)).size < lines.length ? 'Each account once' : '';
        if (err) { c.app.toast(err); return; }
        const before = j.deposits;
        // Remainder last, after the set amounts and percents
        j.deposits = [...lines.filter((d) => d.kind !== 'rest'), ...lines.filter((d) => d.kind === 'rest')];
        close(); c.app.refresh();
        c.app.toast('Deposits saved', () => { j.deposits = before; });
      });
    });
  }

  // Sample check fields, shared by Add Job and Pay Schedule
  const sampleFields = (s = {}) => `${ui.sec('Sample Check')}
    <label class="field"><span>Work from</span><input type="date" data-s="from" value="${s.from || ''}"></label>
    <label class="field"><span>Work to</span><input type="date" data-s="to" value="${s.to || ''}"></label>
    <label class="field"><span>Paid on</span><input type="date" data-s="paid" value="${s.paid || ''}"></label>`;
  const everySelect = (cur) => `<label class="field"><span>Schedule</span><select data-every>${EVERY.map((e) => `<option${e === cur ? ' selected' : ''}>${e}</option>`).join('')}</select></label>`;

  function scheduleSheet(c, j) {
    const preview = (body) => {
      const s = {}; body.querySelectorAll('[data-s]').forEach((i) => { s[i.dataset.s] = i.value; });
      const every = body.querySelector('[data-every]').value;
      const out = body.querySelector('#schedPrev');
      if (!s.from || !s.to || !s.paid || s.to < s.from || s.paid < s.to) { out.innerHTML = ''; return; }
      const weekly = every === 'Every week' || every === 'Every other week';
      const next = weekly ? pay.next(every, s, c.data.today) : j.checks;
      out.innerHTML = `<div class="card pad"><dl class="kv"><div><dt>Pay period</dt><dd>${ui.esc(pay.describe(every, s))}</dd></div>${weekly ? `<div><dt>Overtime week</dt><dd>${pay.weekday(s.from)}–${pay.weekday(pay.add(s.from, 6))}</dd></div>` : ''}</dl></div>
        ${ui.sec('Next Checks')}<div class="rows">${next.map(([a, b, p]) => ui.row({ icon: 'calendar', title: ui.date(p), sub: `Work dates ${range(a, b)}` })).join('')}</div>`;
    };
    c.app.sheet('Pay Schedule', `<p class="muted sheet-sub">${ui.esc(CC.nameOf(j))}</p>${everySelect(j.every)}${sampleFields(j.sample)}<div id="schedPrev"></div>
      <button class="btn p w tap" type="button" data-save>${ui.ic('check')}Save</button>`, (body, close) => {
      preview(body);
      body.querySelectorAll('input,select').forEach((i) => i.addEventListener('change', () => preview(body)));
      body.querySelector('[data-save]').addEventListener('click', () => {
        const before = { every: j.every, sample: j.sample, checks: j.checks, paydays: j.paydays };
        const s = {}; body.querySelectorAll('[data-s]').forEach((i) => { s[i.dataset.s] = i.value; });
        if (!s.from || !s.to || !s.paid || s.to < s.from || s.paid < s.to) { c.app.toast('Check the sample dates'); return; }
        j.every = body.querySelector('[data-every]').value; j.sample = s;
        if (j.every === 'Every week' || j.every === 'Every other week') {
          const next = pay.next(j.every, s, c.data.today);
          j.checks = next.slice(0, 2); j.paydays = next.map((k) => k[2]);
        }
        pay.update(c.data);
        close(); c.app.refresh(); c.app.toast('Pay schedule saved', () => { Object.assign(j, before); pay.update(c.data); });
      });
    });
  }

  function stubSheet(c, j) {
    const st = j.stub;
    c.app.sheet('Pay Stub', `<p class="muted sheet-sub">${ui.esc(CC.nameOf(j))}</p>
      <label class="field"><span>Pay date</span><input type="date" data-k="date" value="${st.date}"></label>
      <label class="field"><span>Gross</span><input type="text" inputmode="decimal" data-k="gross" value="${st.gross.toFixed(2)}"></label>
      <label class="field"><span>Take-home</span><input type="text" inputmode="decimal" data-k="takeHome" value="${st.takeHome.toFixed(2)}"></label>
      <div class="card pad"><dl class="kv"><div><dt>Take-home</dt><dd id="stubPct">${pct(st)} of gross</dd></div></dl></div>
      <button class="btn p w tap" type="button" data-save>${ui.ic('check')}Save</button>`, (body, close) => {
      const read = () => { const o = {}; body.querySelectorAll('[data-k]').forEach((i) => { o[i.dataset.k] = i.dataset.k === 'date' ? i.value : parseFloat(i.value.replace(/[$,]/g, '')); }); return o; };
      body.querySelectorAll('[data-k]').forEach((i) => i.addEventListener('input', () => {
        const o = read();
        body.querySelector('#stubPct').textContent = o.gross > 0 && o.takeHome >= 0 ? `${pct(o)} of gross` : '';
      }));
      body.querySelector('[data-save]').addEventListener('click', () => {
        const o = read();
        if (!(o.gross > 0) || !(o.takeHome >= 0) || o.takeHome > o.gross) { c.app.toast('Take-home must be between $0 and gross'); return; }
        const before = j.stub;
        // A fixed estimate follows the new stub too
        const fixed = !j.log ? { takeHome: j.takeHome } : null;
        j.stub = o;
        if (fixed) j.takeHome = Math.round(j.gross * pay.ratio(o) * 100) / 100;
        pay.update(c.data);
        close(); c.app.refresh();
        c.app.toast('Pay stub saved', () => { j.stub = before; if (fixed) Object.assign(j, fixed); pay.update(c.data); });
      });
    });
  }

  const OVER = ['1.5× past 40 hrs/week', 'None'], HOL = ['1.5× on holidays', 'Paid holidays', 'None'];
  // Adding a job, or changing j. Its pay schedule, pay stub and deposits have their own buttons on its page.
  function jobForm(c, j) {
    const F = CC.form, item = j && { kind: 'job', rec: j }, type = j?.type === 'Salary' ? 'salary' : 'hourly';
    c.app.sheet(j ? `Edit ${ui.esc(CC.nameOf(j))}` : 'Add Job', `${CC.bizField(c, 'jbBiz', { label: 'Employer', cur: j?.business, none: 'Select' })}
      ${F.text('jbTitle', 'Title', j?.title)}
      ${j ? '' : F.select('jbWho', 'Person', c.data.people.filter((p) => p.adult).map((p) => [p.id, p.name]), c.v.viewer.id)}
      <div class="field"><span>Pay</span>${ui.chips('payType', [['hourly', 'Hourly'], ['salary', 'Salary']], type)}</div>
      ${F.text('jbRate', 'Rate', j && (type === 'salary' ? j.salary : j.rate.toFixed(2)), 'type="text" inputmode="decimal"')}
      ${j ? '' : everySelect('Every other week')}
      ${F.select('jbOver', 'Overtime', OVER, j ? j.overtime || 'None' : OVER[0])}
      ${F.select('jbHol', 'Holiday', HOL, j ? j.holiday || 'None' : HOL[0])}
      ${j ? '' : `${sampleFields()}
        ${ui.sec('Pay Stub')}${F.money('jbGross', 'Gross')}${F.money('jbTake', 'Take-home')}`}
      ${F.save(item, c, 'Add Job')}`, (body) => {
      F.press(body, 'payType');
      CC.views.businesses.bindPick(body, 'jbBiz');
      F.bindSave(body, c, item, (val) => {
        const hourly = F.pressed(body, 'payType') === 'hourly', rate = F.num(val('jbRate'));
        const pick = (v) => (v === 'None' ? undefined : v);
        const n = { title: val('jbTitle'), type: hourly ? 'Hourly' : 'Salary', rate: hourly ? rate : undefined, salary: hourly ? undefined : rate, overtime: pick(val('jbOver')), holiday: pick(val('jbHol')) };
        if (!val('jbBiz')) return 'Employer is required';
        if (!(rate > 0)) return 'Rate is required';
        // An employer starts with Kids can see off, since jobs are adults only
        const employer = () => { const b = CC.bizPicked(c, body, 'jbBiz', { kids: false }); n.business = b.id; return b; };
        if (j) { const b = employer(); if (b.error) return b.error; F.change(c, j, n, 'Saved', b.undo); return; }
        const s = {}; body.querySelectorAll('[data-s]').forEach((i) => { s[i.dataset.s] = i.value; });
        if (!s.from || !s.to || !s.paid || s.to < s.from || s.paid < s.to) return 'Check the sample dates';
        const gross = F.num(val('jbGross')), takeHome = F.num(val('jbTake'));
        if (!(gross > 0) || !(takeHome >= 0) || takeHome > gross) return 'Take-home must be between $0 and gross';
        const every = body.querySelector('[data-every]').value;
        const next = every.startsWith('Every') ? pay.next(every, s, c.data.today) : pay.nextByMonth(every, s, c.data.today);
        const b = employer();
        if (b.error) return b.error;
        F.add(c, c.data.jobs, { id: 'j' + Date.now(), owner: val('jbWho'), ...n, schedule: every, every, sample: s, checks: next.slice(0, 2), paydays: next.map((k) => k[2]),
          stub: { date: s.paid, gross, takeHome }, gross, takeHome, ...(hourly ? { log: true } : {}), deposits: [], sites: [], shifts: [] }, 'Job added', b.undo);
      }, () => c.app.go('jobs'));
    });
  }

  // Job sheets, shared by Jobs & Pay and a job's own page
  function binds(m, c) {
    m.querySelectorAll('[data-sched]').forEach((b) => b.addEventListener('click', () => scheduleSheet(c, c.data.jobs.find((j) => j.id === b.dataset.sched))));
    m.querySelectorAll('[data-dep]').forEach((b) => b.addEventListener('click', () => depositSheet(c, c.data.jobs.find((j) => j.id === b.dataset.dep))));
    m.querySelectorAll('[data-sites]').forEach((b) => b.addEventListener('click', () => { c.st.sitesOpen = !c.st.sitesOpen; c.app.refresh(); }));
    m.querySelectorAll('[data-addsite]').forEach((b) => b.addEventListener('click', () => siteSheet(c, c.data.jobs.find((j) => j.id === b.dataset.addsite))));
    const own = c.data.jobs.find((x) => x.id === c.arg);
    m.querySelectorAll('[data-site]').forEach((b) => b.addEventListener('click', () => openSite(c, own, own.sites[+b.dataset.site])));
    m.querySelectorAll('[data-tpl]').forEach((b) => b.addEventListener('click', () => openTemplate(c, own, own.shifts[+b.dataset.tpl])));
    m.querySelector('[data-addtpl]')?.addEventListener('click', () => templateForm(c, own));
    m.querySelectorAll('[data-stub]').forEach((b) => b.addEventListener('click', () => stubSheet(c, c.data.jobs.find((j) => j.id === b.dataset.stub))));
  }

  CC.pages.jobs = {
    tab: 'money',
    // Opens on All; coming back from the Shift Log or a job's page keeps the chip you picked
    enter(c, from) { if (from !== 'shifts' && from !== 'job') c.st.jobWho = 'all'; },
    back: 'money',
    title: 'Jobs & Pay',
    adultOnly: true,
    right: () => `<button class="ib tap" type="button" id="addJob" aria-label="Add job">${ui.ic('plus')}</button>`,
    render(c) {
      const { v } = c;
      // All, then each adult (decision 83); Next payday follows the chip
      const adults = c.data.people.filter((p) => p.adult);
      const f = c.st.jobWho || 'all';
      const next = v.jobs.filter((j) => f === 'all' || j.owner === f).flatMap((j) => pay.checks(j, c.data)).sort((a, b) => (a.paid < b.paid ? -1 : 1))[0];
      const np = next && v.person(next.job.owner);
      const people = [...new Set(v.jobs.map((j) => j.owner))].map((id) => v.person(id)).filter((p) => f === 'all' || p.id === f);
      return `${next ? `<div class="hero"><div class="lbl">Next payday</div><div class="num">${ui.date(next.paid)}</div><div class="sub">${np.name} · ${ui.esc(CC.nameOf(next.job))}</div>
          <div class="split"><span>Gross (estimate)<br><b>${ui.money(next.gross)}</b></span><span style="text-align:right">Take-home (estimate)<br><b>${ui.money(next.takeHome)}</b></span></div></div>` : ''}
        ${ui.chips('jobWho', [['all', 'All'], ...adults.map((p) => [p.id, p.name, ui.dot(p)])], f)}
        ${people.length ? '' : ui.empty('briefcase', 'No jobs')}
        ${people.map((p) => `<h2 class="grp">${ui.dot(p)}${p.name}</h2>
          ${upcoming(c, p)}${shiftLink(c, p)}
          <div class="rows">${v.jobs.filter((j) => j.owner === p.id).map((j) => jobRow(c, j)).join('')}</div>`).join('')}`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => { c.st.upOpen = { ...c.st.upOpen, [b.dataset.up]: !c.st.upOpen?.[b.dataset.up] }; c.app.refresh(); }));
      binds(m, c);
      document.getElementById('addJob')?.addEventListener('click', () => jobForm(c));
    },
  };


  // A job's own page: Next Pay (the next check, its hours and where it's deposited) and Details (pay rules,
  // paydays, shift templates)
  CC.pages.job = {
    tab: 'money',
    enter(c) { c.st.tab = 'next'; },
    back: 'jobs',
    adultOnly: true,
    title: (c) => ui.esc(CC.nameOf(CC.find(c.data, 'job', c.arg) || {})),
    render(c) {
      const j = c.v.jobs.find((x) => x.id === c.arg);
      if (!j) return ui.empty('briefcase', 'No job');
      const tab = c.st.tab || 'next';
      return `${ui.tabs('tab', [['next', 'Next Pay'], ['details', 'Details']], tab)}${job(c, j, tab)}`;
    },
    bind: binds,
    canEdit: (c) => c.v.jobs.some((x) => x.id === c.arg),
    edit: (c) => jobForm(c, c.v.jobs.find((x) => x.id === c.arg)),
  };
})();
