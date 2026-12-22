/* Archive and Delete on every edit form, the step that settles what uses a record, and the Archived & Deleted
   screen with Restore (decisions 149-151). CC.keep.buttons() goes under a form's Save and CC.keep.bind() works it.
   Archiving something active things use lists them, each with a replacement to pick or Archive It Too; restoring
   something whose account is itself archived asks the same way. A kid's phone shows Remove, which archives.
   What happens to the records is js/records.js. Plan: docs/plan/10-write-rules-and-history.md ("Archiving and deleting") */
(() => {
  const CC = globalThis.CC;
  const { ui, records: R } = CC;
  const FIRST = 7; // rows before Show More, to stay under 1250px (decision 84)
  const VERB = { archived: 'Archive', deleted: 'Delete', restore: 'Restore' };

  // A kid's label for the same step
  const verb = (c, mode) => (!c.v.adult && mode === 'archived' ? 'Remove' : VERB[mode]);
  const buttons = (c, item) => {
    if (!R.canArchive(c.data, item, c.v.viewer.id)) return '';
    if (!c.v.adult) return '<button class="btn s w tap" type="button" data-remove="archived">Remove</button>';
    return `<div class="btns"><button class="btn s tap" type="button" data-remove="archived">${ui.ic('archive')}Archive</button>${R.canDelete(c.data, item) ? `<button class="btn s tap" type="button" data-remove="deleted">${ui.ic('trash')}Delete</button>` : ''}</div>`;
  };
  const bind = (body, c, item, after) => body.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => start(c, item, b.dataset.remove, after)));

  const optName = (c, to, o) => (to === 'account' ? `${o.name} · ${CC.accountLabel(c.v, o)}` : o.name);

  // Which one, where several share a name: whose account, or who uses the subscription (decision 146)
  const whose = (c, kind, rec) => (kind === 'account' ? CC.accountLabel(c.v, rec) : kind === 'sub' ? CC.usersText(c.v, rec)
    : kind === 'chore' || kind === 'answer' ? c.v.person(rec.who).name : kind === 'gift' ? c.v.person(rec.about).name : kind === 'log' ? CC.fam.names(c.v, rec.who) : '');
  const called = (c, kind, rec, name) => [name, whose(c, kind, rec)].filter(Boolean).join(' · ');

  // Settles a record's links, then those of whatever goes or comes back with it, one pop-up each
  function start(c, item, mode, after) {
    const { data } = c, back = mode === 'restore';
    const choices = [], also = [], queue = [item];
    const gone = (r) => (back ? also.some((e) => e === R.entryOf(data, r.to, r.id)) : [item, ...also].some((x) => R.same(x, r.by)));
    const next = () => {
      const cur = queue.shift();
      if (!cur) return finish();
      const refs = (back ? R.missing(data, cur) : R.uses(data, cur).active).filter((r) => !gone(r));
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
      const name = R.nameOf(data, item);
      // A choice for something that is going too no longer matters
      const kept = choices.filter((x) => back || !also.some((y) => R.same(y, x.ref.by)));
      const undo = back ? R.restore(data, item, kept, also) : R.remove(data, item, mode, c.v.viewer.id, kept, also);
      c.app.closeSheet(); after?.(); c.app.refresh();
      c.app.toast(`${name} ${back ? 'restored' : c.v.adult ? mode : 'removed'}`, undo);
    };
    next();
  }

  function ask(c, item, refs, mode, onDone) {
    const { data } = c, back = mode === 'restore', name = R.nameOf(data, item);
    const other = (r) => { const e = R.entryOf(data, r.to, r.id); return e ? called(c, e.kind, e.rec, R.nameOf(data, e)) : CC.find(data, r.to, r.id)?.name || ''; };
    const has = (r) => back && !!R.entryOf(data, r.to, r.id); // one past its 30 days can't come back
    // One list for several at once: whatever two or more of them can take. Each can still be changed on its own.
    const shared = [...new Map(refs.flatMap((r) => r.options).map((o) => [o.id, o])).values()].filter((o) => refs.filter((r) => r.options.some((x) => x.id === o.id)).length > 1);
    const together = !back && refs.filter((r) => r.too).length > 1;
    const nones = !back && refs.filter((r) => r.none).length > 1;
    // With only one choice, it's already made
    const opts = (r) => `${r.options.length + !!r.none + !!(has(r) || r.too) > 1 ? '<option value="">Select</option>' : ''}${r.options.map((o) => `<option value="${ui.esc(o.id)}">${ui.esc(optName(c, r.to, o))}</option>`).join('')}${r.none ? '<option value="none">None</option>' : ''}${has(r) ? `<option value="too">Restore ${ui.esc(other(r))} Too</option>` : !back && r.too ? '<option value="too">Archive It Too</option>' : ''}`;
    c.app.sheet(`${verb(c, mode)} ${ui.esc(name)}`, `${ui.sec(back ? 'No Longer Active' : `Used By<span class="n">${refs.length}</span>`)}
      ${shared.length || nones || (together && refs.some((r) => r.options.length || r.none)) ? `<label class="field"><span>Replace All With</span><select data-all><option value="">Select</option>${shared.map((o) => `<option value="${ui.esc(o.id)}">${ui.esc(optName(c, refs[0].to, o))}</option>`).join('')}${nones ? '<option value="none">None</option>' : ''}${together ? '<option value="too">Archive Them Too</option>' : ''}</select></label>` : ''}
      <div class="card pad fields">${refs.map((r, i) => `<label class="field"><span><b class="usedby">${ui.esc(back ? other(r) : called(c, r.by.kind, r.by.rec, R.nameOf(data, r.by)))}</b>${r.what}</span><select data-ref="${i}">${opts(r)}</select></label>`).join('')}</div>
      <p class="err" role="alert" id="keepErr"></p>
      <button class="btn p w tap" type="button" data-go>${verb(c, mode)}</button>`, (body) => {
      const sel = [...body.querySelectorAll('[data-ref]')];
      body.querySelector('[data-all]')?.addEventListener('change', (e) => sel.forEach((s) => { if ([...s.options].some((o) => o.value === e.target.value)) s.value = e.target.value; }));
      body.querySelector('[data-go]').addEventListener('click', () => {
        const open = sel.find((s) => !s.value);
        body.querySelector('#keepErr').textContent = open ? 'Select one for each' : '';
        if (open) { open.focus(); return; }
        onDone(sel.map((s, i) => ({ ref: refs[i], v: s.value })));
      });
    });
  }

  // Settings › Archived & Deleted (adults)
  function screen(c) {
    const { data, st, v } = c;
    R.expire(data);
    const tab = st.tab || 'archived';
    const list = R.kept(data, v.viewer.id).filter((e) => e.state === tab).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    const shown = st.moreKept ? list : list.slice(0, FIRST);
    return `${ui.tabs('tab', [['archived', 'Archived'], ['deleted', 'Recently Deleted']], tab)}
      ${list.length ? `<div class="rows">${shown.map((e) => {
        const K = R.KINDS[e.kind], left = R.daysLeft(data, e), i = data.removed.indexOf(e);
        return `<div class="row sug rev">${ui.ic(K.icon)}<span class="t"><b>${ui.esc(R.nameOf(data, e))}</b><span>${[K.label, ui.esc(whose(c, e.kind, e.rec))].filter(Boolean).join(' · ')}<br>${tab === 'archived' ? 'Archived' : 'Deleted'} ${ui.date(e.at)} · ${ui.esc(v.person(e.by).name)}${tab === 'deleted' ? ` · ${left} ${left === 1 ? 'day' : 'days'} left` : ''}</span></span><span class="btns">${tab === 'archived' && R.canDelete(data, e) ? `<button class="btn s sm tap" type="button" data-kdel="${i}">Delete</button>` : ''}<button class="btn p sm tap" type="button" data-kback="${i}">Restore</button></span></div>`;
      }).join('')}</div>` : ui.empty(tab === 'archived' ? 'archive' : 'trash', tab === 'archived' ? 'Nothing archived' : 'Nothing deleted')}
      ${list.length > shown.length ? '<button class="btn s w tap" type="button" data-kmore>Show More</button>' : ''}`;
  }
  function bindScreen(m, c) {
    const { data } = c;
    m.querySelector('[data-kmore]')?.addEventListener('click', () => { c.st.moreKept = true; c.app.refresh(); });
    m.querySelectorAll('[data-kback]').forEach((b) => b.addEventListener('click', () => start(c, data.removed[+b.dataset.kback], 'restore')));
    m.querySelectorAll('[data-kdel]').forEach((b) => b.addEventListener('click', () => {
      const e = data.removed[+b.dataset.kdel], was = { state: e.state, at: e.at, by: e.by };
      Object.assign(e, { state: 'deleted', at: data.today, by: c.v.viewer.id });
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

  CC.keep = { buttons, bind, start, screen, bindScreen };
  CC.form = { details, change, add, text, area, money, date, select, who, bindWho, chosen, to24, to12, num, save, bindSave, press, pressed };
})();
