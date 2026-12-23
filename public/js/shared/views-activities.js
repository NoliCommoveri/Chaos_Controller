/* What the Activity Log looks like: each activity this month or this year, one activity's pop-up, logging and changing
   an entry, and Activities, where adults keep the list and Schoolwork's subjects (decision 171). Shared by the app
   and the prototype; each side finds the records and changes them. The figures, and what an activity and an entry
   hold, are js/shared/activity-figures.js. c, below: { today, people, person(id), all(ids) }.
   Plan: docs/plan/04-family.md ("Activity log") */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui, activity: F } = CC, V = (CC.views ||= {}), A = (V.activities = {}), D = V.dinner;
  const FIRST = 10; // entries before Show More
  const PER = [['month', 'This Month'], ['year', 'This Year']];
  const KINDS = [['time', 'Time of Day'], ['duration', 'Duration'], ['count', 'Occurrence']];
  const EACH = [['each', "Each Person's Time"], ['once', 'Session Once']];
  const esc = ui.esc;

  const trend = (ch) => { const up = ch.startsWith('+'); return ch ? `<span class="trend${up ? ' up' : ''}">${up ? '↑' : '↓'} ${esc(ch)}</span>` : ''; };
  const text = (id, label, val, more = 'type="text" autocomplete="off"') => `<label class="field"><span>${label}</span><input id="${id}" ${more} value="${esc(val ?? '')}"></label>`;
  const kv = (rows) => `<div class="card pad"><dl class="kv">${rows.map(([k, x]) => `<div><dt>${k}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl></div>`;
  const press = (body, sel, one, then) => body.querySelectorAll(sel).forEach((b, _, all) => b.addEventListener('click', () => {
    if (one) all.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); else b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    then?.();
  }));
  const SAVE = (label) => `<p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${label}</button>`;

  // Weekly trend bars; the last bar is this week
  A.bars = (vals, labels) => {
    const max = Math.max(...vals, 1);
    return `<div class="wbars" aria-hidden="true">${vals.map((n, i) => `<span><i style="height:${Math.max(4, Math.round((n / max) * 100))}%"${i === vals.length - 1 ? ' class="on"' : ''}></i><small>${labels[i]}</small></span>`).join('')}</div>`;
  };

  // ---------- the log ----------
  A.right = (adult, can) => {
    const add = can ? `<button class="ib tap" type="button" id="actAdd" aria-label="Log activity">${ui.ic('plus')}</button>` : '';
    return adult ? `<span class="rgt"><a class="ib tap" href="#activitylist" aria-label="Activities">${ui.ic('sliders-l')}</a>${add}</span>` : add || '<span></span>';
  };
  // reading: the activity shown for each kid under the list, while it's in use
  A.screen = ({ list, reading, per = 'month', today, people }) => {
    const kids = people.filter((p) => !p.adult), mins = reading && kids.map((p) => F.minutes(reading, per, today, p.id)), max = Math.max(1, ...(mins || []));
    return `${ui.tabs('per', PER, per)}
      ${list.length ? `<div class="rows">${list.map((a) => { const s = F.sum(a, per, today); return `<button class="row act tap" type="button" data-act="${esc(a.id)}">${ui.ic(a.icon)}<span class="t"><b>${esc(F.title(a))}</b><span class="av-val">${s.v}</span></span>${trend(s.ch)}</button>`; }).join('')}</div>` : ui.empty('chart', 'No activities')}
      ${reading && kids.length ? `${ui.sec('Reading by Kid')}
      <div class="card pad kidread">${kids.map((p, i) => `<div class="kr">${ui.av(p, 'sm')}<span class="kn">${esc(p.name)}</span><span class="kt"><i style="width:${Math.round((mins[i] / max) * 100)}%;background:${ui.fill(p)};color:var(--${p.color})"></i></span><b>${F.length(mins[i])}</b></div>`).join('')}</div>` : ''}`;
  };
  // on: { open(id), add() }
  A.bind = (m, root, on) => {
    m.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => on.open(b.dataset.act)));
    const add = root.querySelector('#actAdd');
    if (add) add.onclick = on.add; // in the bar, which isn't drawn again with the screen
  };

  // One activity's pop-up
  A.detail = (c, a, per = 'month') => {
    const s = F.sum(a, per, c.today), w = F.weeks(a, c.today), by = F.byPerson(a, per, c.today, c.people), subj = F.bySubject(a, per, c.today);
    return `<div class="card pad dhead">${ui.ic(a.icon)}<div style="flex:1"><div class="muted">${per === 'month' ? 'This Month' : 'This Year'}</div><div class="bignum">${s.v}</div>${trend(s.ch)}</div></div>
      ${ui.sec('Weekly')}<div class="card pad">${A.bars(w.vals, w.labels)}</div>
      ${by.length ? `${ui.sec(a.kind === 'time' ? 'Average by Person' : 'By Person')}${kv(by.map(([id, v]) => { const p = c.person(id); return [`<span class="who" style="margin:0">${ui.dot(p)}${esc(p.name)}</span>`, v]; }))}` : ''}
      ${subj.length ? `${ui.sec('By Subject')}${kv(subj.map(([n, v]) => [esc(n), v]))}` : ''}
      ${ui.sec('Recent')}<div data-recent>${recent(c, a, FIRST)}</div>
      <button class="btn p w tap" type="button" data-log>${ui.ic('plus')}Log ${esc(a.name)}</button>`;
  };
  const recent = (c, a, n) => (a.entries.length ? `<div class="rows">${a.entries.slice(0, n).map((l) => ui.row({ title: esc(D.names(c.person, c.all, l.who)), sub: `${ui.date(l.date)}${F.subject(a, l) ? ` · ${esc(F.subject(a, l))}` : ''}`, amt: esc(F.value(a, l) || '✓'), act: 'entry', attrs: `data-id="${esc(l.id)}"` })).join('')}</div>${a.entries.length > n ? '<button class="btn s w tap" type="button" data-older>Show More</button>' : ''}` : ui.empty('chart', 'No entries'));
  // on: { entry(id), log() }
  A.bindDetail = (body, c, a, on) => {
    const box = body.querySelector('[data-recent]');
    let n = FIRST;
    const bind = () => {
      box.querySelectorAll('[data-act=entry]').forEach((b) => b.addEventListener('click', () => on.entry(b.dataset.id)));
      box.querySelector('[data-older]')?.addEventListener('click', () => { const at = n; n += FIRST; box.innerHTML = recent(c, a, n); bind(); box.querySelectorAll('[data-act=entry]')[at]?.focus({ preventScroll: true }); });
    };
    bind();
    body.querySelector('[data-log]').addEventListener('click', on.log);
  };
  A.entry = (c, a, l) => kv([['Date', ui.dateY(l.date)], ['Who', D.names(c.person, c.all, l.who)], F.subject(a, l) && ['Subject', F.subject(a, l)],
    a.kind === 'time' ? ['Time', F.time(l.time)] : a.kind === 'duration' ? ['Minutes', l.min] : l.note && ['Note', l.note]].filter(Boolean));

  // ---------- logging, or changing entry l ----------
  A.pick = (list) => `<div class="rows">${list.map((a) => `<button class="row tap" type="button" data-pick="${esc(a.id)}">${ui.ic(a.icon)}<span class="t"><b>${esc(a.name)}</b></span></button>`).join('')}</div>`;
  A.bindPick = (body, fn) => body.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => fn(b.dataset.pick)));
  A.fields = (c, a, l, me) => {
    // One logged with a subject since taken off the list keeps it
    const subjects = [...(a.kind === 'duration' ? a.subjects || [] : [])];
    if (l?.subject && !subjects.some((s) => s.id === l.subject)) subjects.push({ id: l.subject, name: l.subjectName });
    const who = l ? l.who : [me];
    return `<div class="card pad dhead">${ui.ic(a.icon)}<b class="actname">${esc(a.name)}</b></div>
      <div class="field"><span>Who</span><div class="pick" id="lgWho">${c.people.map((p) => `<button class="pk tap" type="button" data-pk="${esc(p.id)}" aria-pressed="${who.includes(p.id)}">${ui.av(p, 'sm')}${esc(p.name)}</button>`).join('')}</div></div>
      ${subjects.length ? `<label class="field"><span>Subject</span><select id="lgSubj">${subjects.map((s) => `<option value="${esc(s.id)}"${s.id === l?.subject ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}
      ${a.kind === 'time' ? text('lgVal', 'Time', l?.time ?? '07:00', 'type="time"') : a.kind === 'duration' ? text('lgVal', 'Minutes', l?.min ?? 30, 'type="text" inputmode="numeric"') : text('lgVal', 'Note', l?.note)}
      ${text('lgDate', 'Date', l?.date ?? c.today, `type="date" max="${c.today}"`)}
      ${SAVE(l ? 'Save' : 'Log')}`;
  };
  A.bindFields = (body) => press(body, '#lgWho [data-pk]');
  // { error } or { value: { date, who, time or min or note, subject, subjectName } }
  A.read = (body, c, a, l) => {
    const val = (id) => body.querySelector('#' + id).value.trim(), all = [...body.querySelectorAll('#lgWho [data-pk]')], shown = all.map((b) => b.dataset.pk);
    const who = [...(l?.who || []).filter((id) => !shown.includes(id)), ...all.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.pk)]; // someone archived stays on it
    const raw = val('lgVal'), date = val('lgDate'), min = /^\d{1,4}$/.test(raw) ? +raw : 0, sel = body.querySelector('#lgSubj');
    if (!who.length) return { error: 'Select who took part' };
    if (a.kind === 'time' && !raw) return { error: 'Time is required' };
    if (a.kind === 'duration' && !(min > 0 && min <= 1440)) return { error: raw ? 'Minutes must be 1 to 1440' : 'Minutes are required' };
    if (!date) return { error: 'Date is required' };
    if (date > c.today) return { error: 'Date is in the future' };
    return { value: { date, who, ...(a.kind === 'time' ? { time: raw.slice(0, 5) } : a.kind === 'duration' ? { min } : { note: raw }), ...(sel && { subject: sel.value, subjectName: sel.selectedOptions[0].textContent }) } };
  };

  // ---------- Activities (adults) ----------
  A.ICONS = [['sun', 'Sun'], ['game', 'Game controller'], ['tree', 'Tree'], ['book', 'Book'], ['bible', 'Bible'], ['school', 'Graduation cap'], ['star', 'Star'], ['heart', 'Heart'], ['family', 'Family'], ['home', 'House'], ['car', 'Car'], ['paw', 'Paw'], ['play', 'Play'], ['fork', 'Fork and knife'], ['chef', "Chef's hat"], ['calendar', 'Calendar'], ['wrench', 'Wrench'], ['drop', 'Water'], ['gift', 'Gift'], ['piggy', 'Piggy bank'], ['chart', 'Chart']];
  const kindOf = (a) => KINDS.find(([k]) => k === a.kind)[1];
  A.listScreen = (list) => (list.length ? `<div class="rows">${list.map((a) => ui.row({ icon: a.icon, title: esc(a.name), sub: [kindOf(a), a.subjects?.length && `${a.subjects.length} ${a.subjects.length === 1 ? 'subject' : 'subjects'}`].filter(Boolean).join(' · '), act: 'type', attrs: `data-id="${esc(a.id)}"` })).join('')}</div>` : ui.empty('chart', 'No activities'));
  A.listRight = `<button class="ib tap" type="button" id="addType" aria-label="Add activity">${ui.ic('plus')}</button>`;
  A.bindList = (m, root, on) => {
    m.querySelectorAll('[data-act=type]').forEach((b) => b.addEventListener('click', () => on.open(b.dataset.id)));
    root.querySelector('#addType').onclick = on.add;
  };
  const subject = (s) => `<div class="subj" data-subj="${esc(s?.id ?? '')}"><input type="text" autocomplete="off" aria-label="Subject" value="${esc(s?.name ?? '')}"><button class="ib tap" type="button" data-rm aria-label="Remove subject">${ui.ic('close')}</button></div>`;
  // What it records is fixed once it has entries: used
  A.typeFields = (a, used) => `${text('atName', 'Name', a?.name)}
    ${used ? '' : `<div class="field"><span>Records</span>${ui.chips('atKind', KINDS, a?.kind ?? 'duration')}</div>`}
    <div class="fields" id="atTimed"${a && a.kind !== 'duration' ? ' hidden' : ''}><div class="field"><span>Total Counts</span>${ui.chips('atEach', EACH, !a || a.kind !== 'duration' || a.each ? 'each' : 'once')}</div>
      <div class="field"><span>Subjects</span><div class="subjs">${(a?.subjects || []).map(subject).join('')}</div><button class="btn s sm tap" type="button" data-addsubj>${ui.ic('plus')}Add Subject</button></div></div>
    <fieldset class="field iconpick"><legend>Icon</legend>${A.ICONS.map(([i, l]) => `<label><input type="radio" name="atIcon" value="${i}" aria-label="${l}"${i === (a?.icon ?? 'star') ? ' checked' : ''}>${ui.ic(i)}</label>`).join('')}</fieldset>
    ${SAVE(a ? 'Save' : `${ui.ic('plus')}Add Activity`)}`;
  const chip = (body, name) => body.querySelector(`[data-chip=${name}][aria-pressed=true]`)?.dataset.v;
  A.bindType = (body) => {
    const box = body.querySelector('.subjs'), add = body.querySelector('[data-addsubj]');
    const drop = (row) => row.querySelector('[data-rm]').addEventListener('click', () => { row.remove(); add.focus({ preventScroll: true }); });
    press(body, '[data-chip=atKind]', true, () => { body.querySelector('#atTimed').hidden = chip(body, 'atKind') !== 'duration'; });
    press(body, '[data-chip=atEach]', true);
    box.querySelectorAll('.subj').forEach(drop);
    add.addEventListener('click', () => { box.insertAdjacentHTML('beforeend', subject()); drop(box.lastElementChild); box.lastElementChild.querySelector('input').focus(); });
  };
  // { error } or { value: { name, icon, kind, each, subjects } }; a new subject has no id yet. list: the ones in use
  A.readType = (body, list, a) => {
    const name = body.querySelector('#atName').value.trim(), low = (s) => s.toLowerCase(), kind = chip(body, 'atKind') ?? a.kind;
    if (!name) return { error: 'Name is required' };
    if (list.some((x) => x.id !== a?.id && low(x.name) === low(name))) return { error: 'Name is already in use' };
    const subjects = kind !== 'duration' ? [] : [...body.querySelectorAll('.subj')].map((r) => ({ id: r.dataset.subj, name: r.querySelector('input').value.trim() })).filter((s) => s.name);
    if (new Set(subjects.map((s) => low(s.name))).size < subjects.length) return { error: 'Each subject must be different' };
    return { value: { name, icon: body.querySelector('[name=atIcon]:checked')?.value ?? a?.icon, kind, each: kind === 'duration' && chip(body, 'atEach') === 'each', subjects } };
  };
})();
