/* Places: quick logs (one tap saves where, when and who; kids can tap them too, without amounts), place
   arrivals from the adults' phones ("At Sam's Club. Log it?"; both adults see every arrival, decision 34),
   saved places, and matching logs to charges for review, with a retailer charge its wording doesn't mark
   online or in store asked about there (decision 111). To Review is its own page (#places-review), opened from a row
   with its count on Quick Logs (decision 112); Yes and Add update the log in Recent. Plan: docs/plan/06-phone-and-waste.md
   ("Geofences"), docs/plan/03-money.md ("Quick logs and matching") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const STATUS = { logged: ['Logged', 'in'], dismissed: ['Dismissed', ''], open: ['Not logged', 'warn'] };

  const place = (c, id) => c.data.places.find((p) => p.id === id);

  function logIt(c, placeId, arrival) {
    const { data, v } = c;
    const q = { id: 'q' + Date.now(), place: placeId, who: v.viewer.id, date: data.today, amount: null, charge: null };
    data.quickLogs.unshift(q);
    const before = arrival?.status;
    if (arrival) arrival.status = 'logged';
    c.app.refresh();
    c.app.toast(`${place(c, placeId).name} logged`, () => { data.quickLogs.splice(data.quickLogs.indexOf(q), 1); if (arrival) arrival.status = before; });
  }

  function quick(c, pv) {
    const { data, v } = c;
    const open = pv.arrivals.find((a) => a.status === 'open' && a.date === data.today);
    return `${open ? `<div class="hero arrive"><div class="arr-top">${ui.ic('pin')}<div><b>At ${ui.esc(place(c, open.place).name)}. Log it?</b><span class="sub">${ui.esc(place(c, open.place).where)} · ${open.time} · ${v.person(open.who).name}</span></div></div>
        <div class="btns"><button class="btn p tap" type="button" data-arrlog="${open.id}">Log It</button><button class="btn s tap" type="button" data-arrdis="${open.id}">Dismiss</button></div></div>` : ''}
      ${pv.adult && reviewCount(c, pv) ? (() => {
        const parts = [[pv.matches.length, 'to match'], [data.whereReview.length, 'online or in store'], [pv.unlogged.length, 'no log']].filter(([k]) => k).map(([k, l]) => `${k} ${l}`);
        return `<div class="rows">${ui.row({ icon: 'bell', title: `To Review <span class="n">${reviewCount(c, pv)}</span>`, sub: parts.join(' · '), href: '#places-review' })}</div>`; })() : ''}
      ${ui.sec('Quick Logs')}
      <div class="qgrid">${data.quickButtons.map((id) => { const p = place(c, id); return `<button class="qbtn tap" type="button" data-quick="${id}">${ui.mark(p.name, p.mark)}<span>${ui.esc(p.name)}</span></button>`; }).join('')}</div>
      ${ui.sec('Recent')}
      <div class="rows">${pv.quickLogs.slice(0, 6).map((q) => {
        const p = place(c, q.place);
        const tx = q.charge && data.transactions.find((t) => t.id === q.charge);
        return ui.row({ lead: ui.mark(p.name, p.mark), title: ui.esc(p.name), sub: `${ui.date(q.date)} · ${v.person(q.who).name}${pv.adult ? (tx || q.matched ? ' · Matched' : ' · No charge yet') : ''}`, amt: pv.adult && q.amount != null ? ui.money(-q.amount) : null, amtCls: 'out' });
      }).join('')}</div>`;
  }

  // To Review (adults): log and charge pairs, retailer charges online or in store (decision 111), charges with no log
  const reviewCount = (c, pv) => pv.matches.length + c.data.whereReview.length + pv.unlogged.length;
  function review(c, pv) {
    const { data, v } = c;
    if (!pv.adult || !reviewCount(c, pv)) return ui.empty('check', 'Nothing to review');
    return `${pv.adult ? `
        ${pv.matches.length ? `<div class="card pad" style="margin-top:var(--s2)"><b>These ${pv.matches.length} charges match your logs</b></div>
          <div class="rows">${pv.matches.map((mt) => { const q = data.quickLogs.find((x) => x.id === mt.log); const p = place(c, q.place);
            return `<div class="row sug rev">${ui.mark(p.name, p.mark)}<span class="t"><b>${ui.esc(mt.charge.name)}</b><span>${ui.date(mt.charge.date)} · Log: ${ui.esc(p.name)}, ${ui.date(q.date)}, ${v.person(q.who).name}</span></span><span class="amt out">${ui.money(mt.charge.amount)}</span><span class="btns"><button class="btn p sm tap" type="button" data-yes="${mt.id}">Yes</button><button class="btn s sm tap" type="button" data-no="${mt.id}">Not this one</button></span></div>`; }).join('')}</div>` : ''}
        <div class="rows">${data.whereReview.map((w) => { const r = data.retailers.find((x) => x.id === w.retailer);
          return `<div class="row sug rev">${ui.mark(r.name, r.mark)}<span class="t"><b>Was this ${ui.esc(r.name)} charge online or in store?</b><span>${ui.esc(w.charge.name)} · ${ui.date(w.charge.date)}</span></span><span class="amt out">${ui.money(w.charge.amount)}</span><span class="btns"><button class="btn p sm tap" type="button" data-online="${w.id}">Online</button><button class="btn s sm tap" type="button" data-instore="${w.id}">In Store</button></span></div>`; }).join('')}
        ${pv.unlogged.map((u) => { const p = place(c, u.place);
          return `<div class="row sug rev">${ui.mark(p.name, p.mark)}<span class="t"><b>This ${ui.esc(p.name)} charge has no log. Add one?</b><span>${ui.esc(u.charge.name)} · ${ui.date(u.charge.date)}</span></span><span class="amt out">${ui.money(u.charge.amount)}</span><span class="btns"><button class="btn p sm tap" type="button" data-addlog="${u.id}">Add</button><button class="btn s sm tap" type="button" data-skip="${u.id}">Not now</button></span></div>`; }).join('')}</div>` : ''}`;
  }

  function arrivals(c, pv) {
    const { v } = c;
    return `<div class="rows">${pv.arrivals.map((a) => { const p = place(c, a.place);
      return `<div class="row${a.status === 'open' ? ' sug rev' : ''}">${ui.mark(p.name, p.mark)}<span class="t"><b>${ui.esc(p.name)}</b><span>${ui.date(a.date)} · ${a.time} · ${v.person(a.who).name}</span></span><span class="tag ${STATUS[a.status][1]}">${STATUS[a.status][0]}</span>${a.status === 'open' ? `<span class="btns"><button class="btn p sm tap" type="button" data-arrlog="${a.id}">Log It</button></span>` : ''}</div>`; }).join('')}</div>`;
  }

  function saved(c, pv) {
    return `<div class="rows">${pv.places.map((p) => ui.row({ lead: ui.mark(p.name, p.mark), title: ui.esc(p.name), sub: ui.esc(p.where), act: `place-${p.id}` })).join('')}</div>
      <div class="muted" style="text-align:center">${pv.places.length} of 100</div>`;
  }

  CC.pages.places = {
    tab: 'more',
    back: (c) => (c.arg === 'review' ? 'places' : 'more'),
    title: (c) => (c.arg === 'review' ? 'To Review' : 'Places'),
    right: (c) => (c.v.adult && c.arg !== 'review' ? `<button class="ib tap" type="button" id="addPlace" aria-label="Add place">${ui.ic('plus')}</button>` : '<span></span>'),
    render(c) {
      const pv = CC.viewPhone(c.data, c.v.viewer.id);
      if (!pv.adult) return quick(c, pv);
      const tab = c.st.tab || 'quick';
      if (c.arg === 'review') return review(c, pv);
      return `${ui.tabs('tab', [['quick', 'Quick Logs'], ['arrivals', 'Arrivals'], ['saved', 'Saved Places']], tab)}
        ${tab === 'quick' ? quick(c, pv) : tab === 'arrivals' ? arrivals(c, pv) : saved(c, pv)}`;
    },
    bind(m, c) {
      const { data } = c;
      m.querySelectorAll('[data-quick]').forEach((b) => b.addEventListener('click', () => logIt(c, b.dataset.quick)));
      m.querySelectorAll('[data-arrlog]').forEach((b) => b.addEventListener('click', () => { const a = data.arrivals.find((x) => x.id === b.dataset.arrlog); logIt(c, a.place, a); }));
      m.querySelectorAll('[data-arrdis]').forEach((b) => b.addEventListener('click', () => {
        const a = data.arrivals.find((x) => x.id === b.dataset.arrdis); a.status = 'dismissed'; c.app.refresh();
        c.app.toast('Dismissed', () => { a.status = 'open'; });
      }));
      // A review answer leaves the list; apply() changes what it answers and returns how to undo that
      const review = (list, id, msg, apply) => {
        const i = list.findIndex((x) => x.id === id); const [x] = list.splice(i, 1);
        const undo = apply ? apply(x) : null;
        c.app.refresh(); c.app.toast(msg, () => { list.splice(i, 0, x); if (undo) undo(); });
      };
      // Yes: the log takes the charge's amount and shows Matched in Recent
      const match = (mt) => {
        const q = data.quickLogs.find((l) => l.id === mt.log), before = { amount: q.amount, matched: q.matched };
        q.amount = -mt.charge.amount; q.matched = mt.charge.name;
        return () => Object.assign(q, before);
      };
      // Add: a log for the charge, on its day, from whoever taps Add, already matched
      const addLog = (u) => {
        const q = { id: 'q' + Date.now(), place: u.place, who: c.v.viewer.id, date: u.charge.date, amount: -u.charge.amount, charge: null, matched: u.charge.name };
        const at = data.quickLogs.findIndex((l) => l.date < q.date);
        data.quickLogs.splice(at < 0 ? data.quickLogs.length : at, 0, q);
        return () => data.quickLogs.splice(data.quickLogs.indexOf(q), 1);
      };
      m.querySelectorAll('[data-yes]').forEach((b) => b.addEventListener('click', () => review(data.matches, b.dataset.yes, 'Matched', match)));
      m.querySelectorAll('[data-no]').forEach((b) => b.addEventListener('click', () => review(data.matches, b.dataset.no, 'Not matched')));
      m.querySelectorAll('[data-addlog]').forEach((b) => b.addEventListener('click', () => review(data.unlogged, b.dataset.addlog, 'Log added', addLog)));
      m.querySelectorAll('[data-online]').forEach((b) => b.addEventListener('click', () => review(data.whereReview, b.dataset.online, 'Marked online')));
      m.querySelectorAll('[data-instore]').forEach((b) => b.addEventListener('click', () => review(data.whereReview, b.dataset.instore, 'Marked in store')));
      m.querySelectorAll('[data-skip]').forEach((b) => b.addEventListener('click', () => review(data.unlogged, b.dataset.skip, 'Skipped')));
      m.querySelectorAll('[data-act^="place-"]').forEach((b) => b.addEventListener('click', () => {
        const p = place(c, b.dataset.act.slice(6));
        c.app.sheet(ui.esc(p.name), `<label class="field"><span>Name</span><input type="text" value="${ui.esc(p.name)}"></label>
          <label class="field"><span>Location</span><input type="text" value="${ui.esc(p.where)}"></label>
          <label class="field"><span>Match words</span><input type="text" value="${ui.esc(p.name.toUpperCase())}"></label>
          <div class="card pad"><label class="switch"><span>Quick log button</span><input type="checkbox"${data.quickButtons.includes(p.id) ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
          <button class="btn p w tap" type="button" data-close-ok>Save</button>`, (body, close) => body.querySelector('[data-close-ok]').addEventListener('click', () => { close(); c.app.toast('Saved'); }));
      }));
      document.getElementById('addPlace')?.addEventListener('click', () => c.app.sheet('Add Place', `<label class="field"><span>Name</span><input type="text" autocomplete="off"></label>
        <label class="field"><span>Location</span><input type="text" autocomplete="off"></label>
        <label class="field"><span>Match words</span><input type="text" autocomplete="off"></label>
        <div class="card pad"><label class="switch"><span>Quick log button</span><input type="checkbox" checked><i aria-hidden="true"></i></label></div>
        <button class="btn p w tap" type="button" data-add>${ui.ic('plus')}Add Place</button>`, (body, close) => body.querySelector('[data-add]').addEventListener('click', () => { close(); c.app.toast('Place added'); })));
    },
  };
})();
