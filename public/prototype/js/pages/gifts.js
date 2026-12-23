/* Gift lookup, "Shopping for [name]?": wishlist, likes, sizes, right now and already has in one view, and
   gift notes with a status of idea, bought or given. Notes about the viewer never show to them (an honor
   system, not encryption). Likes, Sizes, Right Now and Already Has fold with counts (decision 116). What it looks like
   is public/js/shared/views-profiles.js. Plan: docs/plan/05-profiles.md ("Gift lookup") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const R = CC.views.profiles;

  // Adding a gift note about p, or changing g
  function noteForm(c, p, g) {
    const F = CC.form, item = g && { kind: 'gift', rec: g };
    c.app.sheet(g ? 'Edit Gift Note' : `Gift Note for ${ui.esc(p.name)}`, R.noteFields(g) + (g ? CC.keep.buttons(c, item) : ''), (body) => {
      R.bindNote(body);
      if (!g) body.querySelector('#gnText').focus();
      F.bindSave(body, c, item, () => {
        const { error, value } = R.readNote(body);
        if (error) return error;
        if (g) F.change(c, g, value); else F.add(c, c.data.giftNotes, { id: 'g' + Date.now(), about: p.id, by: c.v.viewer.id, ...value, date: c.data.today }, 'Gift note saved', null, true);
      });
    });
  }

  CC.pages.gifts = {
    tab: 'family',
    title: (c) => `Shopping for ${ui.esc(c.v.person(c.arg)?.name || '')}?`,
    back: 'profiles',
    render(c) {
      const f = fam.fv(c), p = f.person(c.arg);
      // With no one chosen there's no list to show: back to Profiles
      if (!p) { location.replace('#profiles'); return ''; }
      return R.gifts({ p, list: CC.profile.latest(c.data.answers, p.id), notes: p.id === c.v.viewer.id ? null : f.giftNotes.filter((g) => g.about === p.id).sort((a, b) => b.date.localeCompare(a.date)), canNote: f.canChangeNote, open: c.st.gOpen, person: f.person });
    },
    bind(main, c) {
      const f = fam.fv(c), p = f.person(c.arg), note = (id) => c.data.giftNotes.find((x) => x.id === id);
      if (!p) return;
      R.bindGifts(main, {
        fold: (k) => { c.st.gOpen = { ...c.st.gOpen, [k]: !c.st.gOpen?.[k] }; c.app.refresh(); },
        status: (id) => { note(id).status = R.nextStatus(note(id)); c.app.refresh(); },
        open: (id) => c.app.sheet('Gift Note', R.note(note(id), f.person), null, f.canChangeNote(note(id)) ? () => noteForm(c, p, note(id)) : null),
        add: () => noteForm(c, p),
      });
    },
  };
})();
