/* Places: quick logs (one tap saves where, when and who; kids can tap them too, without amounts), place
   arrivals from the adults' phones ("At Sam's Club. Log it?"; both adults see every arrival, decision 34),
   saved places, which are the locations (decision 187), Home first, and matching logs to charges for review, with a retailer charge its wording doesn't mark
   online or in store asked about there (decision 111). To Review is its own page (#places-review), opened from a row
   with its count on Quick Logs (decision 112); Yes and Add update the log in Recent. Plan: docs/plan/06-phone-and-waste.md
   ("Geofences"), docs/plan/03-money.md ("Quick logs and matching") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const STATUS = { logged: ['Logged', 'in'], dismissed: ['Dismissed', ''], open: ['Not logged', 'warn'] };

  // Past logs and arrivals still name an archived business or location
  const biz = (c, id) => CC.find(c.data, 'business', id), loc = (c, id) => CC.find(c.data, 'location', id);
  const mark = (b) => CC.leadOf({}, b);
  const locMark = (l) => { const b = CC.businessOf(l); return l.home ? ui.ic('home') : b ? mark(b) : ui.ic('pin'); };

  function logIt(c, business, arrival) {
    const { data, v } = c;
    const q = { id: 'q' + Date.now(), business, who: v.viewer.id, date: data.today, amount: null, charge: null };
    data.quickLogs.unshift(q);
    const before = arrival?.status;
    if (arrival) arrival.status = 'logged';
    c.app.refresh();
    c.app.toast(`${biz(c, business).name} logged`, () => { data.quickLogs.splice(data.quickLogs.indexOf(q), 1); if (arrival) arrival.status = before; });
  }

  function quick(c, pv) {
    const { data, v } = c;
    const open = pv.arrivals.find((a) => a.status === 'open' && a.date === data.today);
    return `${open ? `<div class="hero arrive"><div class="arr-top">${ui.ic('pin')}<div><b>At ${ui.esc(CC.nameOf(loc(c, open.location)))}. Log it?</b><span class="sub">${ui.esc(loc(c, open.location).address)} · ${open.time} · ${v.person(open.who).name}</span></div></div>
        <div class="btns"><button class="btn p tap" type="button" data-arrlog="${open.id}">Log It</button><button class="btn s tap" type="button" data-arrdis="${open.id}">Dismiss</button></div></div>` : ''}
      ${pv.adult && reviewCount(c, pv) ? (() => {
        const parts = [[pv.matches.length, 'to match'], [data.whereReview.length, 'online or in store'], [pv.unlogged.length, 'no log']].filter(([k]) => k).map(([k, l]) => `${k} ${l}`);
        return `<div class="rows">${ui.row({ icon: 'bell', title: `To Review <span class="n">${reviewCount(c, pv)}</span>`, sub: parts.join(' · '), href: '#places-review' })}</div>`; })() : ''}
      ${ui.sec('Quick Logs')}
      <div class="qgrid">${pv.quickButtons.map((id) => { const p = biz(c, id); return `<button class="qbtn tap" type="button" data-quick="${id}">${mark(p)}<span>${ui.esc(p.name)}</span></button>`; }).join('')}</div>
      ${ui.sec('Recent')}
      <div class="rows">${[...pv.quickLogs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 6).map((q) => {
        const p = biz(c, q.business);
        const tx = q.charge && data.transactions.find((t) => t.id === q.charge);
        return ui.row({ lead: mark(p), title: ui.esc(p.name), sub: `${ui.date(q.date)} · ${v.person(q.who).name}${pv.adult ? (tx || q.matched ? ' · Matched' : ' · No charge yet') : ''}`, amt: pv.adult && q.amount != null ? ui.money(-q.amount) : null, amtCls: 'out', act: 'qlog', attrs: `data-id="${q.id}"` });
      }).join('')}</div>`;
  }

  // A quick log opens to its details; a kid changes or removes only their own, and never sees amounts (decision 154)
  function openLog(c, q) {
    const { adult } = c.v, matched = q.matched || (q.charge && CC.lineOf(CC.find(c.data, 'transaction', q.charge)));
    c.app.sheet(ui.esc(biz(c, q.business).name), CC.form.details([['Date', ui.dateY(q.date)], ['Who', ui.esc(c.v.person(q.who).name)], adult && q.amount != null && ['Amount', ui.money(q.amount)], adult && ['Charge', matched ? ui.esc(matched) : 'No charge yet']]), null,
      adult || q.who === c.v.viewer.id ? () => logForm(c, q) : null);
  }
  function logForm(c, q) {
    const F = CC.form, { data, v } = c, item = { kind: 'quicklog', rec: q };
    // Where the family goes: the businesses with a location, a quick log button or a Convenience Run
    const places = CC.visibleBusinesses(c).filter((b) => b.id === q.business || data.quickButtons.includes(b.id) || b.convenience || data.locations.some((l) => l.tracked && l.business === b.id));
    c.app.sheet(`Edit ${ui.esc(biz(c, q.business).name)}`, `${F.select('qlPlace', 'Place', [...places, ...(places.some((b) => b.id === q.business) ? [] : [biz(c, q.business)])].map((b) => [b.id, b.name]), q.business)}
      ${F.date('qlDate', 'Date', q.date)}
      ${v.adult ? `${F.who('qlWho', 'Who', data.people, [q.who])}${F.money('qlAmt', 'Amount', q.amount)}` : ''}
      ${F.save(item, c)}`, (body) => {
      if (v.adult) F.bindWho(body, 'qlWho', true);
      F.bindSave(body, c, item, (val) => {
        const n = { business: val('qlPlace'), date: val('qlDate') };
        if (!n.date) return 'Date is required';
        if (v.adult) {
          n.who = F.chosen(body, 'qlWho')[0]; n.amount = val('qlAmt') ? F.num(val('qlAmt')) : null;
          if (!n.who) return 'Select who it was';
          if (n.amount != null && !(n.amount > 0)) return 'Amount is not a number';
        }
        F.change(c, q, n);
      });
    });
  }

  // To Review (adults): log and charge pairs, retailer charges online or in store (decision 111), charges with no log
  const reviewCount = (c, pv) => pv.matches.length + c.data.whereReview.length + pv.unlogged.length;
  function review(c, pv) {
    const { data, v } = c;
    if (!pv.adult || !reviewCount(c, pv)) return ui.empty('check', 'Nothing to review');
    return `${pv.adult ? `
        ${pv.matches.length ? `<div class="card pad" style="margin-top:var(--s2)"><b>These ${pv.matches.length} charges match your logs</b></div>
          <div class="rows">${pv.matches.map((mt) => { const q = data.quickLogs.find((x) => x.id === mt.log); const p = biz(c, q.business);
            return `<div class="row sug rev">${mark(p)}<span class="t"><b>${ui.esc(mt.charge.line)}</b><span>${ui.date(mt.charge.date)} · Log: ${ui.esc(p.name)}, ${ui.date(q.date)}, ${v.person(q.who).name}</span></span><span class="amt out">${ui.money(mt.charge.amount)}</span><span class="btns"><button class="btn p sm tap" type="button" data-yes="${mt.id}">Yes</button><button class="btn s sm tap" type="button" data-no="${mt.id}">Not this one</button></span></div>`; }).join('')}</div>` : ''}
        <div class="rows">${data.whereReview.map((w) => { const r = biz(c, w.business);
          return `<div class="row sug rev">${mark(r)}<span class="t"><b>Was this ${ui.esc(r.name)} charge online or in store?</b><span>${ui.esc(w.charge.line)} · ${ui.date(w.charge.date)}</span></span><span class="amt out">${ui.money(w.charge.amount)}</span><span class="btns"><button class="btn p sm tap" type="button" data-online="${w.id}">Online</button><button class="btn s sm tap" type="button" data-instore="${w.id}">In Store</button></span></div>`; }).join('')}
        ${pv.unlogged.map((u) => { const p = biz(c, u.business);
          return `<div class="row sug rev">${mark(p)}<span class="t"><b>This ${ui.esc(p.name)} charge has no log. Add one?</b><span>${ui.esc(u.charge.line)} · ${ui.date(u.charge.date)}</span></span><span class="amt out">${ui.money(u.charge.amount)}</span><span class="btns"><button class="btn p sm tap" type="button" data-addlog="${u.id}">Add</button><button class="btn s sm tap" type="button" data-skip="${u.id}">Not now</button></span></div>`; }).join('')}</div>` : ''}`;
  }

  function arrivals(c, pv) {
    const { v } = c;
    return `<div class="rows">${pv.arrivals.map((a) => { const l = loc(c, a.location);
      return `<div class="row${a.status === 'open' ? ' sug rev' : ''}">${locMark(l)}<span class="t"><b>${ui.esc(CC.nameOf(l))}</b><span>${ui.date(a.date)} · ${a.time} · ${v.person(a.who).name}</span></span><span class="tag ${STATUS[a.status][1]}">${STATUS[a.status][0]}</span>${a.status === 'open' ? `<span class="btns"><button class="btn p sm tap" type="button" data-arrlog="${a.id}">Log It</button></span>` : ''}</div>`; }).join('')}</div>`;
  }

  // Home first, then what the phones watch for; the rest, a doctor's address or a job's site, folded with their count
  function saved(c, pv) {
    const row = (l) => ui.row({ lead: locMark(l), title: ui.esc(CC.nameOf(l)), sub: ui.esc(l.address || ''), act: `place-${l.id}` });
    const on = pv.locations.filter((l) => l.tracked || l.home), off = pv.locations.filter((l) => !on.includes(l)), open = !!c.st.untracked;
    return `<div class="rows">${on.map(row).join('') || ui.empty('pin', 'No places')}</div>
      <div class="muted" style="text-align:center">${pv.locations.filter((l) => l.tracked).length} of 100</div>
      ${off.length ? `<button class="sec-h fold tap" type="button" id="plOff" data-untracked aria-expanded="${open}"><span>Not Tracked<span class="n">${off.length}</span></span><span class="fr">${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>${open ? `<div class="rows">${off.map(row).join('')}</div>` : ''}` : ''}`;
  }

  const position = (at) => (at ? at.map((n) => n.toFixed(5)).join(', ') : 'Not set');
  function openLocation(c, l) {
    const b = CC.businessOf(l), quick = b && c.data.quickButtons.includes(b.id);
    c.app.sheet(ui.esc(CC.nameOf(l)), CC.form.details([b && ['Business', ui.esc(b.name)], ['Address', ui.esc(l.address || 'None')], ['Position', position(l.at)], l.phone && ['Phone', ui.esc(l.phone)], ['Tracked', l.tracked ? 'On' : 'Off'],
      b && ['In-store charge descriptor', b.words.map(ui.esc).join(', ') || 'None'], b && ['Quick log button', quick ? 'On' : 'Off']]), null, () => form(c, l));
  }

  // Adding a location, or changing l. It names its business, or none; Home is one and is never removed.
  function form(c, l) {
    const F = CC.form, { data } = c, item = l && { kind: 'location', rec: l }, quick = (id) => data.quickButtons.includes(id);
    c.app.sheet(l ? `Edit ${ui.esc(CC.nameOf(l))}` : 'Add Place', `${l?.home ? '' : CC.bizField(c, 'plBiz', { label: 'Business', cur: l?.business, none: 'None' })}
      ${l?.home ? '' : F.text('plName', 'Name', l?.name)}
      ${F.text('plWhere', 'Address', l?.address)}
      <button class="btn s w tap" type="button" data-here>${ui.ic('pin')}Use Current Location</button>
      <dl class="kv flat"><div><dt>Position</dt><dd id="plAt">${position(l?.at)}</dd></div></dl>
      ${l?.home ? '' : F.text('plPhone', 'Phone', l?.phone, 'type="tel" autocomplete="off"')}
      <div class="card pad fields"><label class="switch"><span>Tracked</span><input type="checkbox" id="plTrack"${!l || l.tracked ? ' checked' : ''}><i aria-hidden="true"></i></label>
        <label class="switch" id="plQuickBox"${l && !l.business ? ' hidden' : ''}><span>Quick log button</span><input type="checkbox" id="plQuick"${!l || quick(l.business) ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
      ${F.save(item, c, 'Add Place', l?.home)}`, (body) => {
      let at = l?.at;
      const pick = body.querySelector('#plBiz'), box = body.querySelector('#plQuickBox'), on = (id) => body.querySelector('#' + id).checked;
      if (pick) {
        CC.views.businesses.bindPick(body, 'plBiz');
        const fit = () => { box.hidden = !pick.value; };
        pick.addEventListener('change', () => { fit(); if (pick.value && pick.value !== '+') body.querySelector('#plQuick').checked = quick(pick.value); }); fit();
      } else box.hidden = true;
      // The phone's own position; nothing is looked up from it (decision 187)
      body.querySelector('[data-here]').addEventListener('click', () => { at = [35.52917, -97.61842]; body.querySelector('#plAt').textContent = position(at); });
      F.bindSave(body, c, item, (val) => {
        const n = { address: val('plWhere') || undefined, at, tracked: on('plTrack') || undefined };
        if (!l?.home) { n.name = val('plName') || undefined; n.phone = val('plPhone') || undefined; if (!n.name && !pick.value) return 'Name is required'; }
        if (n.tracked && !n.address && !at) return 'Address is required';
        if (n.tracked && !l?.tracked && data.locations.filter((x) => x.tracked).length >= 100) return 'Limit of 100 tracked places reached';
        const picked = pick ? CC.bizPicked(c, body, 'plBiz') : { undo() {} };
        if (picked.error) return picked.error;
        if (pick) n.business = picked.id;
        const was = data.quickButtons, b = picked.id;
        if (b && on('plQuick') !== quick(b)) data.quickButtons = on('plQuick') ? [...was, b] : was.filter((x) => x !== b);
        const back = () => { data.quickButtons = was; picked.undo(); };
        if (l) F.change(c, l, n, 'Saved', back); else F.add(c, data.locations, { id: 'loc' + Date.now(), ...n }, 'Place added', back);
      });
    });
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
      m.querySelectorAll('[data-act=qlog]').forEach((b) => b.addEventListener('click', () => openLog(c, data.quickLogs.find((q) => q.id === b.dataset.id))));
      m.querySelectorAll('[data-arrlog]').forEach((b) => b.addEventListener('click', () => { const a = data.arrivals.find((x) => x.id === b.dataset.arrlog); logIt(c, loc(c, a.location).business, a); }));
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
        q.amount = -mt.charge.amount; q.matched = mt.charge.line;
        return () => Object.assign(q, before);
      };
      // Add: a log for the charge, on its day, from whoever taps Add, already matched
      const addLog = (u) => {
        const q = { id: 'q' + Date.now(), business: u.business, who: c.v.viewer.id, date: u.charge.date, amount: -u.charge.amount, charge: null, matched: u.charge.line };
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
        openLocation(c, loc(c, b.dataset.act.slice(6)));
      }));
      document.getElementById('addPlace')?.addEventListener('click', () => form(c));
      m.querySelector('[data-untracked]')?.addEventListener('click', () => { c.st.untracked = !c.st.untracked; c.app.refresh(); });
    },
  };
})();
