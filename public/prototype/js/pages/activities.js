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
    const by = a.by ? `${ui.sec(a.kind === 'time' ? 'Average by Person' : 'By Person')}<div class="card pad"><dl class="kv">${a.by.map(([id, val]) => { const p = f.person(id); return `<div><dt><span class="who" style="margin:0">${ui.dot(p)}${p.name}</span></dt><dd>${val}</dd></div>`; }).join('')}</dl></div>` : '';
    const who = (s) => (s === 'all' ? 'Everyone' : s.split(', ').map((id) => f.person(id)?.name || id).join(', '));
    return `<div class="card pad dhead">${ui.ic(a.icon)}<div style="flex:1"><div class="muted">${per === 'month' ? 'This Month' : 'This Year'}</div><div class="bignum">${a[per].v}</div>${trend(a[per].ch)}</div></div>
      ${ui.sec('Weekly')}<div class="card pad">${fam.bars(a.weeks, fam.weekLabels)}</div>
      ${by}
      ${a.bySubject ? `${ui.sec('By Subject')}<div class="card pad"><dl class="kv">${a.bySubject.map(([s, val]) => `<div><dt>${ui.esc(s)}</dt><dd>${val}</dd></div>`).join('')}</dl></div>` : ''}
      ${ui.sec('Recent')}<div class="card pad"><dl class="kv">${a.recent.map(([d, w, val, subj]) => `<div><dt>${ui.date(d)} · ${ui.esc(who(w))}${subj ? ` · ${ui.esc(subj)}` : ''}</dt><dd>${ui.esc(val || '✓')}</dd></div>`).join('')}</dl></div>
      <button class="btn p w tap" type="button" data-log="${a.id}">${ui.ic('plus')}Log ${ui.esc(a.name.replace('Average ', ''))}</button>`;
  }

  // Log sheet: the activity, who took part, and a time or minutes where the activity records one
  function logForm(c, a) {
    const field = a.kind === 'time' ? '<label class="field"><span>Time</span><input id="lgVal" type="time" value="07:00"></label>'
      : a.kind === 'duration' ? '<label class="field"><span>Minutes</span><input id="lgVal" type="text" inputmode="numeric" value="30"></label>' : '';
    return `<div class="card pad dhead">${ui.ic(a.icon)}<b style="font:700 20px var(--font-display)">${ui.esc(a.name.replace('Average ', ''))}</b></div>
      <div class="field"><span>Who</span><div class="pick">${c.data.people.map((p) => `<button class="pk tap" type="button" data-pk="${p.id}" aria-pressed="${p.id === c.v.viewer.id}">${ui.av(p, 'sm')}${p.name}</button>`).join('')}</div></div>
      ${a.subjects ? `<label class="field"><span>Subject</span><select id="lgSubj">${a.subjects.map((s) => `<option>${ui.esc(s)}</option>`).join('')}</select></label>` : ''}
      ${field}
      <label class="field"><span>Date</span><input id="lgDate" type="date" value="${c.data.today}"></label>
      <button class="btn p w tap" type="button" id="lgSave">Log</button>`;
  }

  function openLog(c, a) {
    c.app.sheet('Log Activity', logForm(c, a), (body, close) => {
      body.querySelectorAll('[data-pk]').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')));
      body.querySelector('#lgSave').addEventListener('click', () => {
        const who = [...body.querySelectorAll('[data-pk][aria-pressed=true]')].map((b) => b.dataset.pk);
        if (!who.length) return;
        const raw = body.querySelector('#lgVal')?.value || '';
        const val = a.kind === 'duration' ? `${parseInt(raw, 10) || 0} min` : a.kind === 'time' ? (() => { const [h, m] = raw.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; })() : '';
        const entry = [body.querySelector('#lgDate').value, who.length === 6 ? 'all' : who.join(', '), val];
        if (a.subjects) entry.push(body.querySelector('#lgSubj').value);
        a.recent.unshift(entry);
        close(); c.app.refresh();
        c.app.toast(`Logged: ${a.name.replace('Average ', '')}`, () => a.recent.splice(a.recent.indexOf(entry), 1));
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
        <div class="card pad kidread">${c.data.activities.find((a) => a.id === 'reading').by.map(([id, val]) => { const p = f.person(id); const mins = toMin(val); return `<div class="kr">${ui.av(p, 'sm')}<span class="kn">${p.name}</span><span class="kt"><i style="width:${Math.round((mins / 400) * 100)}%;background:${ui.fill(p)};color:var(--${p.color})"></i></span><b>${val}</b></div>`; }).join('')}</div>`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      main.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
        const a = c.data.activities.find((x) => x.id === b.dataset.act);
        c.app.sheet(ui.esc(a.name), detail(c, f, a), (body, close) => {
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

  function toMin(s) { const h = /(\d+) h/.exec(s), m = /(\d+) min/.exec(s); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); }
})();
