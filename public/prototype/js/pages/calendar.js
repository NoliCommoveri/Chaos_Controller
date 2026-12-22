/* Family Calendar: the month with each day's people as colored dots, the chosen day's events, shifts,
   paydays, bills and renewals, the week ahead, and tentative plans with "Still on?" (Confirm, Move, Drop).
   Kids see paydays as dates only and no adult-only bills or renewals (js/family-view.js).
   Plan: docs/plan/04-family.md ("Family calendar", "Tentative plans") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const dt = (s) => new Date(s + 'T12:00');
  const KIND_ICON = { payday: 'income', bill: 'bill', renewal: 'bill', shift: 'briefcase' };

  function grid(c, f) {
    const [y, m] = c.st.month || [2026, 11];
    const first = new Date(y, m, 1).getDay();
    const last = new Date(y, m + 1, 0).getDate();
    const prevLast = new Date(y, m, 0).getDate();
    const dots = f.monthDots(y, m);
    const sel = c.st.sel || c.data.today;
    const cells = [];
    for (let i = 0; i < first; i++) cells.push(`<span class="cd out">${prevLast - first + 1 + i}</span>`);
    for (let d = 1; d <= last; d++) {
      const date = iso(y, m, d);
      const ds = (dots[date] || []).map((id) => (id === 'all' ? '<i class="dot all"></i>' : id === 'house' ? '<i class="dot house"></i>' : ui.dot(f.person(id)))).join('');
      const tent = f.plans.some((p) => p.date === date);
      cells.push(`<button class="cd tap${date === c.data.today ? ' today' : ''}${tent ? ' tent' : ''}" type="button" data-day="${date}" aria-pressed="${date === sel}" aria-label="${MONTHS[m]} ${d}${dots[date] ? ', has events' : ''}">${d}<span class="cdots">${ds}</span></button>`);
    }
    let n = 1;
    while (cells.length % 7) cells.push(`<span class="cd out">${n++}</span>`);
    return `<section class="card cal">
      <div class="calh"><button class="ib tap" type="button" data-mon="-1" aria-label="Previous month">${ui.ic('prev')}</button><h2>${MONTHS[m]} ${y}</h2><button class="ib tap" type="button" data-mon="1" aria-label="Next month">${ui.ic('next')}</button></div>
      <div class="cgrid" role="group" aria-label="${MONTHS[m]} ${y}">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<span class="cw">${d}</span>`).join('')}${cells.join('')}</div>
    </section>`;
  }

  function itemRow(c, f, x) {
    const lead = CC.everyone(x.who) ? '<i class="dot all"></i>' : x.who.length ? ui.dot(f.person(x.who[0])) : '<i class="dot house"></i>';
    const amt = x.amount != null ? `<span class="amt">${ui.money(x.amount)}</span>` : '';
    const who = x.who.length > 1 && !CC.everyone(x.who) ? `<span class="cwho">${fam.names(f, x.who)}</span>` : '';
    const tag = x.id ? 'button' : 'div'; // an event or plan opens; the rest come from other screens
    return `<${tag} class="ev${x.kind === 'plan' ? ' plan' : ''}${x.id ? ' tap' : ''}"${x.id ? ` type="button" data-ev="${x.id}"` : ''}>${lead}<span class="tm">${x.time}</span><span class="nm">${x.kind in KIND_ICON ? ui.ic(KIND_ICON[x.kind], 'ki') : ''}${ui.esc(x.name)}${x.kind === 'plan' ? ' <span class="tag">Tentative</span>' : ''}${who}</span>${amt}</${tag}>`;
  }

  function dayList(c, f, date) {
    const items = f.itemsOn(date);
    const d = dt(date);
    return `<div class="sec-h"><span>${DAYS[d.getDay()]}, ${ui.date(date)}</span></div>
      <section class="card evs">${items.length ? items.map((x) => itemRow(c, f, x)).join('') : '<div class="ev none">Nothing planned</div>'}</section>`;
  }

  function plans(c, f) {
    const list = f.plans;
    return `${ui.sec('Tentative Plans', `<button class="info tap" type="button" data-info aria-label="About tentative plans">i</button>`)}
      <div class="rows">${list.map((p) => `<div class="card plan-card${p.ask ? ' ask' : ''}">
        <button class="ph tap" type="button" data-ev="${p.id}">${fam.avs(f, p.who)}<span class="t"><b>${ui.esc(p.name)}</b><span>${p.rough}</span></span><span class="tag">Tentative</span></button>
        ${p.ask && f.canChangePlan(p) ? `<div class="still"><b>Still on?</b><div class="btns"><button class="btn p sm tap" type="button" data-plan="confirm" data-id="${p.id}">Confirm</button><button class="btn s sm tap" type="button" data-plan="move" data-id="${p.id}">Move</button><button class="btn s sm tap" type="button" data-plan="drop" data-id="${p.id}">Drop</button></div></div>` : ''}
      </div>`).join('')}</div>
      <p class="muted center">This year: ${f.planStats.kept} kept · ${f.planStats.dropped} dropped</p>`;
  }

  const rough = (date) => `${DAYS[dt(date).getDay()].slice(0, 3)}, ${ui.date(date)}`;

  function openEvent(c, f, e) {
    const tent = e.status === 'tentative';
    c.app.sheet(ui.esc(e.name), CC.form.details([['Date', tent ? e.rough : rough(e.date)], ['Time', e.time || 'All Day'], ['Who', ui.esc(fam.names(f, e.who))], tent && ['Status', 'Tentative']]), null, f.canChangePlan(e) ? () => eventForm(c, f, e) : null);
  }

  // Adding an event or tentative plan, or changing e
  function eventForm(c, f, e) {
    const F = CC.form, item = e && { kind: 'event', rec: e }, was = e?.status === 'tentative';
    c.app.sheet(e ? `Edit ${ui.esc(e.name)}` : 'Add Event', `${F.text('evName', 'Name', e?.name, 'type="text"')}
      ${F.date('evDate', 'Date', e?.date || c.st.sel || c.data.today)}
      ${F.text('evTime', 'Time', F.to24(e?.time), 'type="time"')}
      ${F.who('evWho', 'Who', c.data.people, e?.who || [])}
      <div class="card pad"><label class="switch"><span>Tentative</span><input type="checkbox" id="evTent"${was ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
      ${F.save(item, c)}`, (body) => {
      F.bindWho(body, 'evWho');
      if (!e) body.querySelector('#evName').focus();
      F.bindSave(body, c, item, (val) => {
        const tent = body.querySelector('#evTent').checked, who = F.chosen(body, 'evWho'), date = val('evDate');
        if (!val('evName')) return 'Name is required';
        if (!date) return 'Date is required';
        const n = { name: val('evName'), date, time: F.to12(val('evTime')), who: who.length ? who : [c.v.viewer.id] };
        // A plan keeps its rough date ("Week of Dec 21") until its date changes
        if (tent) Object.assign(n, { status: 'tentative', rough: was && date === e.date ? e.rough : rough(date) });
        else if (was) Object.assign(n, { status: 'confirmed', ask: false });
        c.st.sel = date;
        if (!e) { F.add(c, c.data.events, { id: 'e' + Date.now(), ...n, addedBy: c.v.viewer.id }, tent ? 'Plan added' : 'Event added'); return; }
        const kept = was && !tent;
        if (kept) c.data.planStats.kept++;
        F.change(c, e, n, kept ? 'Plan confirmed' : 'Saved', () => { if (kept) c.data.planStats.kept--; });
      });
    });
  }

  function week(c, f) {
    const start = dt(c.st.sel || c.data.today);
    let html = '';
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(d.getDate() + i);
      const date = iso(d.getFullYear(), d.getMonth(), d.getDate());
      const items = f.itemsOn(date);
      html += `<div class="sec-h"><span>${DAYS[d.getDay()].slice(0, 3)}, ${ui.date(date)}</span></div><section class="card evs">${items.length ? items.map((x) => itemRow(c, f, x)).join('') : '<div class="ev none">Nothing planned</div>'}</section>`;
    }
    return html;
  }

  CC.pages.calendar = {
    tab: 'family',
    title: 'Family Calendar',
    back: 'family',
    right: () => `<button class="ib tap" type="button" id="calAdd" aria-label="Add event">${ui.ic('cal')}</button>`,
    render(c) {
      const f = fam.fv(c);
      const sel = c.st.sel || c.data.today;
      return `${grid(c, f)}${dayList(c, f, sel)}
        <button class="btn p w tap" type="button" id="calWeek">View Week</button>
        ${plans(c, f)}`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      main.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { c.st.sel = b.dataset.day; c.app.refresh(); main.querySelector(`[data-day="${b.dataset.day}"]`)?.focus({ preventScroll: true }); }));
      main.querySelectorAll('[data-mon]').forEach((b) => b.addEventListener('click', () => {
        const [y, m] = c.st.month || [2026, 11];
        const d = new Date(y, m + +b.dataset.mon, 1);
        c.st.month = [d.getFullYear(), d.getMonth()];
        c.app.refresh();
        main.querySelector(`[data-mon="${b.dataset.mon}"]`)?.focus({ preventScroll: true });
      }));
      const opens = (box) => box.querySelectorAll('[data-ev]').forEach((b) => b.addEventListener('click', () => openEvent(c, f, c.data.events.find((e) => e.id === b.dataset.ev))));
      opens(main);
      main.querySelector('#calWeek').addEventListener('click', () => c.app.sheet('Week', week(c, f), opens));
      main.querySelector('[data-info]').addEventListener('click', () => c.app.sheet('Tentative Plans', '<p style="margin:0">A tentative plan asks “Still on?” a few days ahead and the day before. After that it stays tentative, with no more reminders.</p>'));
      main.querySelectorAll('[data-plan]').forEach((b) => b.addEventListener('click', () => {
        const p = c.data.events.find((e) => e.id === b.dataset.id);
        const before = { ...p };
        if (b.dataset.plan === 'confirm') { p.status = 'confirmed'; p.ask = false; c.data.planStats.kept++; c.app.refresh(); c.app.toast('Plan confirmed', () => { Object.assign(p, before); c.data.planStats.kept--; }); }
        if (b.dataset.plan === 'drop') { p.status = 'dropped'; p.ask = false; c.data.planStats.dropped++; c.app.refresh(); c.app.toast('Plan dropped', () => { Object.assign(p, before); c.data.planStats.dropped--; }); }
        if (b.dataset.plan === 'move') {
          c.app.sheet('Move Plan', `<label class="field"><span>New date</span><input id="mvDate" type="date" value="${p.date}"></label><button class="btn p w tap" type="button" id="mvSave">Move</button>`, (body, close) => {
            body.querySelector('#mvSave').addEventListener('click', () => {
              const v = body.querySelector('#mvDate').value;
              if (!v) return;
              p.date = v; p.rough = rough(v); p.ask = false;
              close(); c.app.refresh(); c.app.toast('Plan moved', () => Object.assign(p, before));
            });
          });
        }
      }));
      document.getElementById('calAdd')?.addEventListener('click', () => eventForm(c, f));
    },
  };
})();
