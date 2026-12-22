/* Providers: insurance, utilities, doctors and loans. Everyone sees the general part (kind, name, phone,
   address, portal); adults also see policy and account numbers, who's covered, renewals, the linked bill,
   card photos and calls matched from the call log, with notes and follow-up dates. Recently Contacted folds into its heading with a count;
   each kind is a tile with its count that opens its own page (#providers-insurance). Tapping Call logs the
   call at tap time. Plan: docs/plan/06-phone-and-waste.md ("Providers", "Call logging") */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const KINDS = ['Insurance', 'Utilities', 'Doctors', 'Loans'];
  const KIND_ICON = { Insurance: 'shield', Utilities: 'bolt', Doctors: 'heart', Loans: 'bank' };
  const kindOf = (arg) => KINDS.find((k) => k.toLowerCase() === arg);
  const DIR = { out: ['out', 'Outgoing'], in: ['in', 'Incoming'], missed: ['miss', 'Missed'] };

  function callRow(c, k, showName) {
    const p = CC.find(c.data, 'provider', k.provider); // a past call still names an archived provider
    const head = showName ? ui.esc(p.name) : `${DIR[k.dir][1]} · ${k.mins ? `${k.mins} min` : 'No answer'}`;
    return `<button class="call tap${k.dir === 'missed' ? ' missed' : ''}" type="button" data-callid="${k.id}"><span class="cdir">${ui.ic(DIR[k.dir][0])}</span><span class="t"><b>${head}</b><span>${ui.date(k.date)} · ${k.time} · ${c.v.person(k.who).name}</span>${k.note ? `<span class="cnote">“${ui.esc(k.note)}”</span>` : ''}${k.follow ? `<span class="tag ${ui.daysUntil(k.follow, c.data.today) <= 3 ? 'warn' : 'inf'}">${ui.ic('flag')}Follow up ${ui.date(k.follow)}</span>` : ''}</span></button>`;
  }

  function detail(c, pv, p) {
    const { data, v } = c;
    const d = p.details;
    const calls = pv.calls.filter((k) => k.provider === p.id);
    // Bills and loan accounts name their provider (decision 123)
    const mine = (list) => (pv.adult ? list.filter((x) => x.provider === p.id) : []);
    const rows = [['Phone', ui.esc(p.phone)], ['Address', ui.esc(p.address)]];
    if (d?.policy) rows.push(['Policy or account', ui.esc(d.policy)]);
    if (d?.renews) rows.push(['Renews', ui.dateY(d.renews)]);
    mine(data.bills).forEach((b) => rows.push(['Bill', `<a href="#bills">${ui.esc(b.name)} · ${ui.money(b.amount)}</a>`]));
    mine(data.accounts).forEach((a) => rows.push(['Account', `<a href="#accounts">${ui.esc(a.name)} · ${ui.money(a.bank)}</a>`]));
    return `<div class="dhead">${ui.ic(p.icon)}<span class="t"><b>${ui.esc(p.name)}</b><span class="muted">${p.kind}</span></span></div>
      <div class="btns"><button class="btn p tap" type="button" data-call="${p.id}">${ui.ic('dial')}Call</button>${p.portal ? `<a class="btn s tap" href="#providers" data-portal>${ui.ic('ext')}Portal</a>` : ''}</div>
      <div class="card pad"><dl class="kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl></div>
      ${d?.covers?.length ? `<div class="card pad"><div class="muted">Covers</div><div class="covers">${d.covers.map((id) => `<span class="who">${ui.av(v.person(id), 'sm')}${v.person(id).name}</span>`).join('')}</div></div>` : ''}
      ${d?.cards ? `<div class="card pad"><div class="muted">Card photos</div><div class="cardph">${Array.from({ length: Math.min(d.cards, 3) }, (_, i) => `<span class="cshot">${ui.ic('card')}<small>${i ? 'Back' : 'Front'}</small></span>`).join('')}${d.cards > 3 ? `<span class="cshot more">+${d.cards - 3}</span>` : ''}</div></div>` : ''}
      ${pv.adult ? `${ui.sec('Calls')}<div class="card pad">${calls.length ? calls.map((k) => callRow(c, k)).join('') : '<div class="muted">No calls yet</div>'}</div>` : ''}`;
  }

  function open(c, id) {
    const pv = CC.viewPhone(c.data, c.v.viewer.id);
    const p = pv.providers.find((x) => x.id === id);
    c.app.sheet(ui.esc(p.name), detail(c, pv, p), (body, close) => {
      body.querySelector('[data-call]').addEventListener('click', () => { close(); call(c, p); });
      body.querySelector('[data-portal]')?.addEventListener('click', (e) => { e.preventDefault(); c.app.toast(`Opens ${p.portal}`); });
      bindCalls(body, c);
    }, pv.adult ? () => form(c, p) : null);
  }

  const bindCalls = (box, c) => box.querySelectorAll('[data-callid]').forEach((b) => b.addEventListener('click', () => openCall(c, c.data.calls.find((k) => k.id === b.dataset.callid))));

  function openCall(c, k) {
    c.app.sheet(ui.esc(CC.find(c.data, 'provider', k.provider).name), CC.form.details([['Call', DIR[k.dir][1]], ['Date', `${ui.date(k.date)} · ${k.time}`], ['Who', ui.esc(c.v.person(k.who).name)], k.mins && ['Minutes', k.mins], k.note && ['Note', ui.esc(k.note)], k.follow && ['Follow up', ui.dateY(k.follow)]]), null, () => callForm(c, k));
  }
  // Changing a call's note and follow-up; the phone recorded the rest
  function callForm(c, k) {
    const F = CC.form, item = { kind: 'call', rec: k };
    c.app.sheet('Edit Call', `${F.area('cNote', 'Note', k.note)}${F.date('cFollow', 'Follow up', k.follow)}${F.save(item, c)}`,
      (body) => F.bindSave(body, c, item, (val) => { F.change(c, k, { note: val('cNote') || undefined, follow: val('cFollow') || undefined }); }));
  }

  // Adding a provider, or changing p
  function form(c, p) {
    const F = CC.form, d = p?.details, item = p && { kind: 'provider', rec: p };
    c.app.sheet(p ? `Edit ${ui.esc(p.name)}` : 'Add Provider', `${F.select('pvKind', 'Kind', KINDS, p?.kind || kindOf(c.arg))}
      ${F.text('pvName', 'Name', p?.name)}
      ${F.text('pvPhone', 'Phone', p?.phone, 'type="tel" autocomplete="off"')}
      ${F.text('pvAddr', 'Address', p?.address)}
      ${F.text('pvPortal', 'Portal', p?.portal, 'type="url" autocomplete="off"')}
      ${F.text('pvPolicy', 'Policy or account number', d?.policy)}
      ${F.date('pvRenews', 'Renews', d?.renews)}
      ${F.who('pvCovers', 'Covers', c.data.people, d?.covers || [])}
      ${F.save(item, c, 'Add Provider')}`, (body) => {
      F.bindWho(body, 'pvCovers');
      F.bindSave(body, c, item, (val) => {
        const kind = val('pvKind'), n = { kind, name: val('pvName'), phone: val('pvPhone'), address: val('pvAddr'), portal: val('pvPortal'),
          details: { ...d, policy: val('pvPolicy') || undefined, renews: val('pvRenews') || undefined, covers: F.chosen(body, 'pvCovers') } };
        if (!n.name) return 'Name is required';
        if (!n.phone) return 'Phone is required';
        if (p) F.change(c, p, { ...n, icon: kind === p.kind ? p.icon : KIND_ICON[kind] }); else F.add(c, c.data.providers, { id: 'pv' + Date.now(), icon: KIND_ICON[kind], ...n }, 'Provider added');
      });
    });
  }

  // A call placed from the app is logged at tap time, then a note and follow-up can be added
  function call(c, p) {
    const { data, v } = c;
    if (!v.adult) { c.app.toast(`Calling ${p.name}`); return; }
    const k = { id: 'c' + Date.now(), provider: p.id, dir: 'out', who: v.viewer.id, date: data.today, time: '9:41 AM', mins: 0 };
    data.calls.unshift(k);
    c.app.refresh();
    c.app.sheet(`Call: ${ui.esc(p.name)}`, `<label class="field"><span>Note</span><textarea id="cNote"></textarea></label>
      <label class="field"><span>Follow up</span><input id="cFollow" type="date"></label>
      <button class="btn p w tap" type="button" data-save>Save</button>`, (body, close) => {
      body.querySelector('[data-save]').addEventListener('click', () => {
        k.note = body.querySelector('#cNote').value.trim() || undefined;
        k.follow = body.querySelector('#cFollow').value || undefined;
        close(); c.app.refresh(); c.app.toast('Call saved', () => { data.calls.splice(data.calls.indexOf(k), 1); });
      });
    });
  }

  // A heading folded with its count; tap opens it in place (decision 85's fold)
  const foldH = (c, key, label, n) => {
    const open = !!c.st.pOpen?.[key];
    return `<button class="sec-h fold tap" type="button" id="pf-${key}" data-pf="${key}" aria-expanded="${open}"><span>${label}<span class="n">${n}</span></span><span class="fr">${ui.ic('chev', `chev${open ? ' up' : ''}`)}</span></button>`;
  };

  function provRow(pv, p) {
    const last = pv.calls.find((x) => x.provider === p.id);
    return `<div class="row prow">${ui.ic(p.icon)}<button class="t tap linkish" type="button" data-open="${p.id}"><b>${ui.esc(p.name)}</b><span>${last ? `Last call ${ui.date(last.date)}` : ui.esc(p.phone)}</span></button><button class="callbtn tap" type="button" data-callp="${p.id}" aria-label="Call ${ui.esc(p.name)}">${ui.ic('call')}</button></div>`;
  }

  CC.pages.providers = {
    tab: 'more',
    back: (c) => (kindOf(c.arg) ? 'providers' : 'more'),
    title: (c) => kindOf(c.arg) || 'Providers',
    right: (c) => (c.v.adult ? `<button class="ib tap" type="button" id="addProv" aria-label="Add provider">${ui.ic('plus')}</button>` : '<span></span>'),
    render(c) {
      const { data, st } = c;
      const pv = CC.viewPhone(data, c.v.viewer.id);
      // A kind's own page, opened from its tile: its providers with Call buttons
      const kind = kindOf(c.arg);
      if (kind) {
        const list = pv.providers.filter((p) => p.kind === kind);
        return list.length ? `<div class="rows" style="margin-top:var(--s2)">${list.map((p) => provRow(pv, p)).join('')}</div>` : ui.empty('shield', 'No providers found');
      }
      const q = (st.q || '').trim().toLowerCase();
      const search = `<label class="search">${ui.ic('search')}<input id="provQ" type="search" placeholder="Search providers..." value="${ui.esc(st.q || '')}" autocomplete="off"></label>`;
      // A search lists its matches by kind, open
      if (q) {
        const list = pv.providers.filter((p) => p.name.toLowerCase().includes(q));
        return `${search}${KINDS.filter((k) => list.some((p) => p.kind === k)).map((k) => `<h2 class="grp">${k}</h2><div class="rows">${list.filter((p) => p.kind === k).map((p) => provRow(pv, p)).join('')}</div>`).join('') || ui.empty('shield', 'No providers found')}`;
      }
      const follow = pv.calls.filter((k) => k.follow && k.follow >= data.today && data.providers.some((p) => p.id === k.provider)).sort((a, b) => (a.follow < b.follow ? -1 : 1));
      return `${search}
        ${pv.adult ? `${follow.length ? `<div class="hero follow-hero"><div class="lbl">Follow-ups</div>${follow.map((k) => { const p = data.providers.find((x) => x.id === k.provider);
            return `<button class="fu tap" type="button" data-open="${p.id}">${ui.ic(p.icon)}<span class="t"><b>${ui.esc(p.name)}</b><span>${ui.esc(k.note || '')}</span></span><span class="fd">${ui.date(k.follow)}</span></button>`; }).join('')}</div>` : ''}
          ${foldH(c, 'recent', 'Recently Contacted', Math.min(3, pv.calls.length))}${st.pOpen?.recent ? `<div class="card pad">${pv.calls.slice(0, 3).map((k) => callRow(c, k, true)).join('')}</div>` : ''}` : ''}
        <div class="tiles">${KINDS.map((k) => { const n = pv.providers.filter((p) => p.kind === k).length;
          return `<a class="tile2 tap" href="#providers-${k.toLowerCase()}">${ui.ic(KIND_ICON[k])}${k}<span>${n} provider${n === 1 ? '' : 's'}</span></a>`; }).join('')}</div>`;
    },
    bind(m, c) {
      m.querySelectorAll('[data-pf]').forEach((b) => b.addEventListener('click', () => { c.st.pOpen = { ...c.st.pOpen, [b.dataset.pf]: !c.st.pOpen?.[b.dataset.pf] }; c.app.refresh(); }));
      bindCalls(m, c);
      m.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => open(c, b.dataset.open)));
      m.querySelectorAll('[data-callp]').forEach((b) => b.addEventListener('click', () => call(c, c.data.providers.find((x) => x.id === b.dataset.callp))));
      const q = m.querySelector('#provQ');
      q?.addEventListener('input', () => { c.st.q = q.value; c.app.refresh(); });
      document.getElementById('addProv')?.addEventListener('click', () => form(c));
    },
  };
})();
