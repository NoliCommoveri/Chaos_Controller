/* Activity Log: this month or this year for each activity, with the change from the period before; a
   detail sheet with weekly trend bars, per person and recent entries; one-tap logging with who took part.
   Starting activities: decision 57; Bible study is a duration (decision 56); Schoolwork is a duration with
   a subject, shown by kid and by subject (decision 131). Trends, not scores.
   Plan: docs/plan/04-family.md ("Activity log") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const trend = (ch) => {
    if (!ch) return '';
    const up = ch.startsWith('+');
    return `<span class="trend${up ? ' up' : ''}">${up ? '↑' : '↓'} ${ui.esc(ch)}</span>`;
  };

  function detail(c, f, a) {
    const per = c.st.per || 'month';
    const by = a.by ? `${ui.sec(a.kind === 'time' ? 'Average by Person' : 'By Person')}<div class="card pad"><dl class="kv">${a.by.filter(([id]) => c.data.people.some((p) => p.id === id)).map(([id, val]) => { const p = f.person(id); return `<div><dt><span class="who" style="margin:0">${ui.dot(p)}${p.name}</span></dt><dd>${val}</dd></div>`; }).join('')}</dl></div>` : '';
    return `<div class="card pad dhead">${ui.ic(a.icon)}<div style="flex:1"><div class="muted">${per === 'month' ? 'This Month' : 'This Year'}</div><div class="bignum">${a[per].v}</div>${trend(a[per].ch)}</div></div>
      ${ui.sec('Weekly')}<div class="card pad">${fam.bars(a.weeks, fam.weekLabels)}</div>
      ${by}
      ${a.bySubject ? `${ui.sec('By Subject')}<div class="card pad"><dl class="kv">${a.bySubject.map(([s, val]) => `<div><dt>${ui.esc(s)}</dt><dd>${val}</dd></div>`).join('')}</dl></div>` : ''}
      ${ui.sec('Recent')}${a.recent.length ? `<div class="rows">${a.recent.map((l) => ui.row({ title: ui.esc(fam.names(f, l.who)), sub: `${ui.date(l.date)}${l.subj ? ` · ${ui.esc(l.subj)}` : ''}`, amt: ui.esc(l.val || '✓'), act: 'entry', attrs: `data-id="${l.id}"` })).join('')}</div>` : ui.empty('chart', 'No entries')}
      <button class="btn p w tap" type="button" data-log="${a.id}">${ui.ic('plus')}Log ${ui.esc(a.name.replace('Average ', ''))}</button>`;
  }

  const short = (a) => a.name.replace('Average ', '');
  const VAL = { time: 'Time', duration: 'Minutes', count: 'Note' };
  const minutes = (s) => { const h = /(\d+) h/.exec(s), m = /(\d+) min/.exec(s); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); };

  function openEntry(c, f, a, l) {
    c.app.sheet(ui.esc(short(a)), CC.form.details([['Date', ui.dateY(l.date)], ['Who', ui.esc(fam.names(f, l.who))], a.subjects && ['Subject', ui.esc(l.subj)], l.val && [VAL[a.kind], ui.esc(a.kind === 'duration' ? minutes(l.val) : l.val)]]), null, f.canChangeLog(l) ? () => openLog(c, a, l) : null);
  }

  // Logging an activity, or changing entry l: who took part, and a time, minutes or a note
  function openLog(c, a, l) {
    const F = CC.form, item = l && { kind: 'log', rec: l, parent: a };
    const field = a.kind === 'time' ? F.text('lgVal', 'Time', l ? F.to24(l.val) : '07:00', 'type="time"')
      : a.kind === 'duration' ? F.text('lgVal', 'Minutes', l ? minutes(l.val) : '30', 'type="text" inputmode="numeric"') : F.text('lgVal', 'Note', l?.val);
    c.app.sheet(l ? `Edit ${ui.esc(short(a))}` : 'Log Activity', `<div class="card pad dhead">${ui.ic(a.icon)}<b style="font:700 20px var(--font-display)">${ui.esc(short(a))}</b></div>
      ${F.who('lgWho', 'Who', c.data.people, l ? l.who : [c.v.viewer.id])}
      ${a.subjects ? F.select('lgSubj', 'Subject', a.subjects, l?.subj) : ''}
      ${field}
      ${F.date('lgDate', 'Date', l?.date || c.data.today)}
      <p class="err" role="alert" data-err></p><button class="btn p w tap" type="button" data-save>${l ? 'Save' : 'Log'}</button>${l ? CC.keep.buttons(c, item) : ''}`, (body) => {
      F.bindWho(body, 'lgWho');
      F.bindSave(body, c, item, (val) => {
        const who = F.chosen(body, 'lgWho'), raw = val('lgVal');
        if (!who.length) return 'Select who took part';
        if (!val('lgDate')) return 'Date is required';
        if (a.kind === 'time' && !raw) return 'Time is required';
        if (a.kind === 'duration' && !(parseInt(raw, 10) > 0)) return 'Minutes are required';
        const n = { date: val('lgDate'), who, val: a.kind === 'duration' ? `${parseInt(raw, 10)} min` : a.kind === 'time' ? F.to12(raw) : raw, ...(a.subjects ? { subj: val('lgSubj') } : {}) };
        if (l) F.change(c, l, n); else F.add(c, a.recent, { id: 'lg' + Date.now(), ...n, by: c.v.viewer.id }, `Logged: ${short(a)}`, null, true);
      });
    });
  }

  CC.pages.activities = {
    tab: 'family',
    title: 'Activity Log',
    back: 'family',
    right: () => `<button class="ib tap" type="button" id="actAdd" aria-label="Log activity">${ui.ic('plus')}</button>`,
    render(c) {
      const f = fam.fv(c);
      const per = c.st.per || 'month';
      return `${ui.tabs('per', [['month', 'This Month'], ['year', 'This Year']], per)}
        <div class="rows">${c.data.activities.map((a) => `<button class="row act tap" type="button" data-act="${a.id}">${ui.ic(a.icon)}<span class="t"><b>${ui.esc(a.name)}</b><span class="av-val">${a[per].v}</span></span>${trend(a[per].ch)}</button>`).join('')}</div>
        ${ui.sec('Reading by Kid')}
        <div class="card pad kidread">${c.data.activities.find((a) => a.id === 'reading').by.filter(([id]) => c.data.people.some((p) => p.id === id)).map(([id, val]) => { const p = f.person(id); const mins = minutes(val); return `<div class="kr">${ui.av(p, 'sm')}<span class="kn">${p.name}</span><span class="kt"><i style="width:${Math.round((mins / 400) * 100)}%;background:${ui.fill(p)};color:var(--${p.color})"></i></span><b>${val}</b></div>`; }).join('')}</div>`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      main.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        const a = c.data.activities.find((x) => x.id === b.dataset.act);
        c.app.sheet(ui.esc(a.name), detail(c, f, a), (body, close) => {
          body.querySelectorAll('[data-act=entry]').forEach((b) => b.addEventListener('click', () => openEntry(c, f, a, a.recent.find((l) => l.id === b.dataset.id))));
          body.querySelector('[data-log]').addEventListener('click', () => { close(); setTimeout(() => openLog(c, a), 230); });
        });
      }));
      document.getElementById('actAdd')?.addEventListener('click', () => {
        c.app.sheet('Log Activity', `<div class="rows">${c.data.activities.map((a) => `<button class="row tap" type="button" data-pick="${a.id}">${ui.ic(a.icon)}<span class="t"><b>${ui.esc(a.name.replace('Average ', ''))}</b></span></button>`).join('')}</div>`, (body, close) => {
          body.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { close(); setTimeout(() => openLog(c, c.data.activities.find((x) => x.id === b.dataset.pick)), 230); }));
        });
      });
    },
  };
})();
