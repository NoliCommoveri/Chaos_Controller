/* Activity Log: this month or this year for each activity, with the change from the same days before; a pop-up with
   weekly bars, by person and subject, and recent entries; logging with who took part. Activities, beside the +, is where
   adults keep the list (decision 171). Starting activities: decisions 57, 131. What it looks like is
   public/js/shared/views-activities.js; the figures, activity-figures.js. Plan: docs/plan/04-family.md ("Activity log") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const A = CC.views.activities;
  const about = (c) => ({ today: c.data.today, people: c.data.people, person: c.v.person, all: CC.everyone });
  const find = (c, id) => c.data.activities.find((a) => a.id === id);

  function openActivity(c, a) {
    const f = fam.fv(c);
    c.app.sheet(ui.esc(CC.activity.title(a)), A.detail(about(c), a, c.st.per), (body, close) => A.bindDetail(body, about(c), a, {
      entry: (id) => { const l = a.entries.find((x) => x.id === id); c.app.sheet(ui.esc(a.name), A.entry(about(c), a, l), null, f.canChangeLog(l) ? () => entryForm(c, a, l) : null); },
      log: () => { close(); setTimeout(() => entryForm(c, a), 230); },
    }));
  }

  // Logging, or changing entry l
  function entryForm(c, a, l) {
    const F = CC.form, item = l && { kind: 'log', rec: l, parent: a };
    c.app.sheet(l ? `Edit ${ui.esc(a.name)}` : 'Log Activity', A.fields(about(c), a, l, c.v.viewer.id) + (l ? CC.keep.buttons(c, item) : ''), (body) => {
      A.bindFields(body);
      F.bindSave(body, c, item, () => {
        const { error, value } = A.read(body, about(c), a, l);
        if (error) return error;
        const sort = () => a.entries.sort(CC.activity.newest); // newest first
        if (l) F.change(c, l, value, 'Saved', sort); else F.add(c, a.entries, { id: 'lg' + Date.now(), ...value, by: c.v.viewer.id }, `Logged: ${a.name}`, null, true);
        sort(); c.app.refresh();
      });
    });
  }

  function typeForm(c, a) {
    const F = CC.form, item = a && { kind: 'logType', rec: a };
    c.app.sheet(a ? `Edit ${ui.esc(a.name)}` : 'Add Activity', A.typeFields(a, a?.entries.length > 0) + (a ? CC.keep.buttons(c, item) : ''), (body) => {
      A.bindType(body);
      F.bindSave(body, c, item, () => {
        const { error, value } = A.readType(body, c.data.activities, a);
        if (error) return error;
        value.subjects.forEach((s, i) => { s.id ||= `sj${Date.now()}${i}`; });
        if (a) F.change(c, a, value); else F.add(c, c.data.activities, { id: 'ac' + Date.now(), ...value, entries: [] }, 'Activity added');
      });
    });
  }

  CC.pages.activities = {
    tab: 'family',
    title: 'Activity Log',
    back: 'family',
    right: (c) => A.right(c.v.adult, c.data.activities.length > 0),
    render: (c) => A.screen({ list: c.data.activities, reading: find(c, 'reading'), per: c.st.per, ...about(c) }),
    bind: (main, c) => A.bind(main, c.app.root, {
      open: (id) => openActivity(c, find(c, id)),
      add: () => c.app.sheet('Log Activity', A.pick(c.data.activities), (body, close) => A.bindPick(body, (id) => { close(); setTimeout(() => entryForm(c, find(c, id)), 230); })),
    }),
  };
  CC.pages.activitylist = {
    tab: 'family',
    title: 'Activities',
    back: 'activities',
    right: (c) => (c.v.adult ? A.listRight : '<span></span>'),
    render: (c) => (c.v.adult ? A.listScreen(c.data.activities) : ui.empty('lock', 'Adults only')),
    bind(main, c) { if (c.v.adult) A.bindList(main, c.app.root, { open: (id) => typeForm(c, find(c, id)), add: () => typeForm(c) }); },
  };
})();
