/* Archive and Delete on every edit form, the step that settles what uses a record, and the Archived & Deleted
   screen with Restore (decisions 149-151). CC.keep.buttons() goes under a form's Save and CC.keep.bind() works it.
   Archiving something active things use lists them, each with a replacement to pick or Archive It Too; restoring
   something whose account is itself archived asks the same way. A kid's phone shows Remove, which archives.
   What happens to the records is js/records.js. Plan: docs/plan/10-write-rules-and-history.md ("Archiving and deleting") */
(() => {
  const CC = globalThis.CC;
  const { ui, records: R } = CC;
  const K = CC.views.keep; // what it looks like (public/js/shared/views-keep.js)

  const buttons = (c, item) => {
    if (!R.canArchive(c.data, item, c.v.viewer.id)) return '';
    return K.buttons({ adult: c.v.adult, del: c.v.adult && R.canDelete(c.data, item) });
  };
  const bind = (body, c, item, after) => body.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => start(c, item, b.dataset.remove, after)));

  const optName = (c, to, o) => (to === 'account' ? `${o.name} · ${CC.accountLabel(c.v, o)}` : o.name);

  // Which one, where several share a name: whose account, or who uses the subscription (decision 146)
  const whose = (c, kind, rec) => (kind === 'account' ? CC.accountLabel(c.v, rec) : kind === 'sub' ? CC.usersText(c.v, rec)
    : kind === 'chore' || kind === 'answer' ? c.v.person(rec.who).name : kind === 'gift' ? c.v.person(rec.about).name : kind === 'log' ? CC.fam.names(c.v, rec.who) : '');
  const called = (c, kind, rec, name) => [name, whose(c, kind, rec)].filter(Boolean).join(' · ');

  // Asks before the kids can see an adult's account (decision 159)
  const opens = (c, was, now) => { const kid = (o) => c.data.people.some((p) => p.id === o && !p.adult); return !was.some(kid) && now.some(kid); };
  const confirmKids = (c, accounts, go) => c.app.sheet(CC.views.accounts.OPENS, CC.views.accounts.opens(c.v.person, accounts), (body, close) => {
    body.querySelector('[data-cancel]').addEventListener('click', close);
    body.querySelector('[data-ok]').addEventListener('click', go);
  });

  // Deleting a business or location that's in use: another takes its place first. go deletes it and returns the undo
  function replace(c, { kind, rec: b }, go) {
    const { data } = c, name = CC.nameOf(b), rest = (kind === 'business' ? data.businesses : data.locations.filter((l) => !l.home)).filter((x) => x !== b).map((x) => ({ id: x.id, name: CC.nameOf(x) }));
    c.app.sheet(`Delete ${ui.esc(name)}`, K.replace({ links: R.links(data, b.id), options: CC.views.businesses.sorted(rest).map((x) => ({ id: x.id, label: x.name })) }), (body) => K.bindReplace(body, (to) => {
      const back = R.merge(data, b.id, to), undo = go();
      c.app.closeSheet(); c.app.refresh();
      c.app.toast(`${name} deleted`, () => { undo(); back(); });
    }));
  }

  // Settles a record's links, then those of whatever goes or comes back with it, one pop-up each
  function start(c, item, mode, after) {
    const { data } = c, back = mode === 'restore';
    // Whatever names a deleted business gets another in its place, past records included
    if (['business', 'location'].includes(item.kind) && mode === 'deleted' && R.links(data, item.rec.id).length) { replace(c, item, () => { const undo = R.remove(data, item, mode, c.v.viewer.id); after?.(); return undo; }); return; }
    const choices = [], also = [...(item.also || [])], queue = [item];
    const gone = (r) => (back ? also.some((e) => e === R.entryOf(data, r.to, r.id)) : [item, ...also].some((x) => R.same(x, r.by)));
    const next = () => {
      const cur = queue.shift();
      if (!cur) return finish();
      const refs = CC.views.accounts.sorted((back ? R.missing(data, cur) : R.uses(data, cur).active).filter((r) => !gone(r)), (r) => !back && r.by.kind === 'account' && r.by.rec);
      if (!refs.length) return next();
      return ask(c, cur, refs, mode, (picked) => {
        for (const { ref, v } of picked) {
          choices.push({ ref, v });
          if (v !== 'too') continue;
          const x = back ? R.entryOf(data, ref.to, ref.id) : ref.by;
          if (!also.some((y) => (back ? y === x : R.same(x, y)))) { also.push(x); queue.push(x); }
        }
        next();
      });
    };
    const finish = () => {
      // What the choices would open to the kids: adults' accounts a kid now owns
      const after = new Map();
      for (const { ref: r, v } of choices) {
        const a = r.to === 'person' && r.by.kind === 'account' && r.by.rec;
        if (!a || v === 'too' || v === 'none') continue;
        after.set(a, (after.get(a) || a.owners).map((o) => (o === r.id ? v : o)));
      }
      const open = [...after].filter(([a, o]) => opens(c, a.owners, o)).map(([a, o]) => ({ name: a.name, owners: o }));
      if (open.length) confirmKids(c, open, apply); else apply();
    };
    const apply = () => {
      const name = R.nameOf(data, item);
      // A choice for something that is going too no longer matters
      const kept = choices.filter((x) => back || !also.some((y) => R.same(y, x.ref.by)));
      const undo = back ? R.restore(data, item, kept, also) : R.remove(data, item, mode, c.v.viewer.id, kept, also);
      c.app.closeSheet(); after?.(); c.app.refresh();
      c.app.toast(`${name} ${K.said(c.v.adult, mode)}`, undo);
    };
    next();
  }

  function ask(c, item, refs, mode, onDone) {
    const { data } = c, back = mode === 'restore', name = R.nameOf(data, item);
    const other = (r) => { const e = R.entryOf(data, r.to, r.id), x = !e && CC.find(data, r.to, r.id); return e ? called(c, e.kind, e.rec, R.nameOf(data, e)) : x ? CC.nameOf(x, data) : ''; };
    const has = (r) => back && !!R.entryOf(data, r.to, r.id); // one past its 30 days can't come back
    c.app.sheet(`${K.verb(c.v.adult, mode)} ${ui.esc(name)}`, K.settle({ adult: c.v.adult, mode, refs: refs.map((r) => ({
      title: back ? other(r) : called(c, r.by.kind, r.by.rec, R.nameOf(data, r.by)), what: r.what, none: r.none, too: back ? has(r) && other(r) : r.too,
      options: r.options.map((o) => ({ id: o.id, label: optName(c, r.to, o) })) })) }),
    (body) => K.bindSettle(body, (vals) => onDone(vals.map((v, i) => ({ ref: refs[i], v })))));
  }

  // Settings › Archived & Deleted (adults)
  function screen(c) {
    const { data, st, v } = c;
    R.expire(data);
    const tab = st.tab || 'archived';
    const list = R.kept(data, v.viewer.id).filter((e) => e.state === tab).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    return K.screen({ tab, more: st.moreKept, list: list.map((e) => ({ key: data.removed.indexOf(e), icon: e.kind === 'category' || e.kind === 'logType' ? e.rec.icon : R.KINDS[e.kind].icon, name: R.nameOf(data, e), label: R.KINDS[e.kind].label,
      whose: whose(c, e.kind, e.rec), at: e.at, by: v.person(e.by).name, left: R.daysLeft(data, e), del: tab === 'archived' && R.canDelete(data, e) })) });
  }
  function bindScreen(m, c) {
    const { data } = c;
    m.querySelector('[data-kmore]')?.addEventListener('click', () => { c.st.moreKept = true; c.app.refresh(); });
    m.querySelectorAll('[data-kback]').forEach((b) => b.addEventListener('click', () => start(c, data.removed[+b.dataset.kback], 'restore')));
    m.querySelectorAll('[data-kdel]').forEach((b) => b.addEventListener('click', () => {
      const e = data.removed[+b.dataset.kdel], was = { state: e.state, at: e.at, by: e.by };
      const go = () => { Object.assign(e, { state: 'deleted', at: data.today, by: c.v.viewer.id }); return () => Object.assign(e, was); };
      if (['business', 'location'].includes(e.kind) && R.links(data, e.rec.id).length) { replace(c, e, go); return; }
      go();
      c.app.refresh(); c.app.toast(`${R.nameOf(data, e)} deleted`, () => Object.assign(e, was));
    }));
  }

  // An item with little to show: its details, with the pencil
  const details = (rows) => `<div class="card pad"><dl class="kv">${rows.filter(Boolean).map(([k, x]) => `<div><dt>${k}</dt><dd>${x}</dd></div>`).join('')}</dl></div>`;
  // Changes a record and offers Undo, keeping the same record so everything pointing at it still does
  const change = (c, rec, n, msg = 'Saved', also) => {
    const before = { ...rec };
    Object.assign(rec, n); CC.pay?.update(c.data);
    c.app.closeSheet(); c.app.refresh();
    c.app.toast(msg, () => { Object.keys(rec).forEach((k) => delete rec[k]); Object.assign(rec, before); also?.(); CC.pay?.update(c.data); });
  };
  const add = (c, list, rec, msg, also, first) => {
    if (first) list.unshift(rec); else list.push(rec); CC.pay?.update(c.data);
    c.app.closeSheet(); c.app.refresh();
    c.app.toast(msg, () => { list.splice(list.indexOf(rec), 1); also?.(); CC.pay?.update(c.data); });
  };
  // Form pieces: a labeled input, a labeled select, and what was typed
  const text = (id, label, val, more = 'type="text" autocomplete="off"') => `<label class="field"><span>${label}</span><input id="${id}" ${more} value="${ui.esc(val ?? '')}"></label>`;
  const money = (id, label, val) => text(id, label, val == null ? '' : val.toFixed(2), 'type="text" inputmode="decimal"');
  const date = (id, label, val) => text(id, label, val, 'type="date"');
  const select = (id, label, opts, cur) => `<label class="field"><span>${label}</span><select id="${id}">${opts.map((o) => (Array.isArray(o) ? o : [o, o])).map(([x, l]) => `<option value="${ui.esc(x)}"${x === cur ? ' selected' : ''}>${ui.esc(l)}</option>`).join('')}</select></label>`;
  const area = (id, label, val) => `<label class="field"><span>${label}</span><textarea id="${id}">${ui.esc(val ?? '')}</textarea></label>`;
  // People as buttons, for one (single) or several
  const who = (id, label, people, ids) => `<div class="field"><span>${label}</span><div class="pick" id="${id}">${people.map((p) => `<button class="pk tap" type="button" data-pk="${p.id}" aria-pressed="${ids.includes(p.id)}">${ui.av(p, 'sm')}${ui.esc(p.name)}</button>`).join('')}</div></div>`;
  const bindWho = (body, id, single) => { const all = [...body.querySelectorAll(`#${id} button`)];
    all.forEach((b) => b.addEventListener('click', () => { if (single) all.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); else b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); })); };
  const chosen = (body, id) => [...body.querySelectorAll(`#${id} [aria-pressed=true]`)].map((b) => b.dataset.pk);
  // '2:00 PM' as a time field has it, and back
  const to24 = (t) => { const m = /(\d+):(\d+) (AM|PM)/.exec(t || ''); return m ? `${String((+m[1] % 12) + (m[3] === 'PM' ? 12 : 0)).padStart(2, '0')}:${m[2]}` : ''; };
  const to12 = (t) => { if (!t) return undefined; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const num = (s) => Math.round(parseFloat(String(s).replace(/[$,%]/g, '')) * 100) / 100;
  const reader = (body) => (id) => body.querySelector('#' + id).value.trim();
  // stay: it can be changed but not removed
  const save = (item, c, label, stay) => `<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${item || !label ? 'Save' : `${ui.ic('plus')}${label}`}</button>${item && !stay ? buttons(c, item) : ''}`;
  // onSave returns an error to show, or nothing once it has saved
  const bindSave = (body, c, item, onSave, after) => {
    body.querySelector('[data-save]').addEventListener('click', () => { body.querySelector('[data-err]').textContent = onSave(reader(body)) || ''; });
    if (item) bind(body, c, item, after);
  };
  const press = (body, chip) => body.querySelectorAll(`[data-chip=${chip}]`).forEach((b) => b.addEventListener('click', () => body.querySelectorAll(`[data-chip=${chip}]`).forEach((x) => x.setAttribute('aria-pressed', String(x === b)))));
  const pressed = (body, chip) => body.querySelector(`[data-chip=${chip}][aria-pressed=true]`)?.dataset.v;

  CC.keep = { opens, confirmKids, buttons, bind, start, screen, bindScreen };
  CC.form = { details, change, add, text, area, money, date, select, who, bindWho, chosen, to24, to12, num, save, bindSave, press, pressed };
})();
