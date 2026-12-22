/* Gift lookup, "Shopping for [name]?": wishlist, likes, sizes, right now and already has in one view, and
   gift notes with a status of idea, bought or given. Notes about the viewer never show to them (an honor
   system, not encryption). Likes, Sizes, Right Now and Already Has fold with counts (decision 116). Plan: docs/plan/05-profiles.md ("Gift lookup") */
(() => {
  const CC = globalThis.CC;
  const { ui, fam } = CC;
  const STATUS = [['idea', 'Idea'], ['bought', 'Bought'], ['given', 'Given']];
  const statusOf = (g) => STATUS.find(([k]) => k === g.status)[1];

  // Each block folds into its heading with its count, as on profile pages (decision 116); tap opens it in place
  function block(c, key, title, icon, rows) {
    if (!rows.length) return '';
    const open = !!c.st.gOpen?.[key];
    const head = `<button class="pt-h tap" type="button" id="gb-${key}" data-gb="${key}" aria-expanded="${open}">${ui.ic(icon)}<b>${title}<span class="n">${rows.length}</span></b>${ui.ic('chev', `chev${open ? ' up' : ''}`)}</button>`;
    if (!open) return `<section class="card ptopic shut">${head}</section>`;
    return `<section class="card ptopic">${head}${rows.map(([q, a]) => `<div class="pa"><span class="q">${ui.esc(q)}</span><span class="a">${ui.esc(a)}</span></div>`).join('')}</section>`;
  }

  const openNote = (c, f, g) => c.app.sheet('Gift Note', `<div class="card pad">${ui.esc(g.text)}</div>${CC.form.details([['For', ui.esc(f.person(g.about).name)], ['Added by', ui.esc(f.person(g.by).name)], ['Date', ui.dateY(g.date)], ['Status', statusOf(g)]])}`, null, f.canChangeNote(g) ? () => noteForm(c, f.person(g.about), g) : null);

  // Adding a gift note about p, or changing g
  function noteForm(c, p, g) {
    const F = CC.form, item = g && { kind: 'gift', rec: g };
    c.app.sheet(g ? 'Edit Gift Note' : `Gift Note for ${ui.esc(p.name)}`, `${F.area('gnText', 'Idea', g?.text)}
      <div class="field"><span>Status</span>${ui.chips('gnst', STATUS, g?.status || 'idea')}</div>
      ${F.save(item, c)}`, (body) => {
      F.press(body, 'gnst');
      if (!g) body.querySelector('#gnText').focus();
      F.bindSave(body, c, item, (val) => {
        const n = { text: val('gnText'), status: F.pressed(body, 'gnst') };
        if (!n.text) return 'Idea is required';
        if (g) F.change(c, g, n); else F.add(c, c.data.giftNotes, { id: 'g' + Date.now(), about: p.id, by: c.v.viewer.id, ...n, date: c.data.today }, 'Gift note saved', null, true);
      });
    });
  }

  CC.pages.gifts = {
    tab: 'family',
    title: (c) => `Shopping for ${ui.esc(c.v.person(c.arg)?.name || '')}?`,
    back: 'profiles',
    render(c) {
      const f = fam.fv(c);
      const p = f.person(c.arg);
      // With no one chosen there's no list to show: back to Profiles
      if (!p) { location.replace('#profiles'); return ''; }
      const ans = c.data.answers.filter((a) => a.who === p.id);
      const pick = (fn) => ans.filter(fn).map((a) => [a.q, a.a]);
      const wish = ans.find((a) => a.q === 'Wishlist');
      const has = ans.find((a) => a.q === 'Already has');
      const notes = p.id === c.v.viewer.id ? [] : f.giftNotes.filter((g) => g.about === p.id);
      return `<section class="hero gift-hero" style="--pc:var(--${p.color})">${ui.av(p, 'big')}<div><span class="lbl">Wishlist</span><b>${wish ? ui.esc(wish.a) : '—'}</b></div></section>
        ${block(c, 'likes', 'Likes', 'star', pick((a) => a.topic === 'food' || a.topic === 'fun' || a.topic === 'school'))}
        ${block(c, 'sizes', 'Sizes', 'shirt', pick((a) => a.topic === 'sizes'))}
        ${block(c, 'now', 'Right Now', 'star', pick((a) => a.topic === 'now'))}
        ${has ? block(c, 'has', 'Already Has', 'gift', [['Has', has.a]]) : ''}
        ${p.id === c.v.viewer.id ? '' : `${ui.sec('Gift Notes', `<button class="tap" type="button" id="gnAdd">${ui.ic('plus')}Add</button>`)}
        <div class="rows">${notes.length ? notes.map((g) => `<div class="row gnote">${ui.av(f.person(g.by), 'sm')}<button class="t tap linkish" type="button" id="gn-${g.id}" data-note="${g.id}"><b>${ui.esc(g.text)}</b><span>${f.person(g.by).name} · ${ui.date(g.date)}</span></button>
          ${f.canChangeNote(g) ? `<button class="tag st-${g.status} tap" type="button" data-st="${g.id}" aria-label="Status: ${g.status}. Change">${statusOf(g)}</button>` : `<span class="tag st-${g.status}">${statusOf(g)}</span>`}</div>`).join('') : ui.empty('gift', 'No gift notes')}</div>`}`;
    },
    bind(main, c) {
      const f = fam.fv(c);
      const p = f.person(c.arg);
      if (!p) return;
      main.querySelectorAll('[data-gb]').forEach((b) => b.addEventListener('click', () => { c.st.gOpen = { ...c.st.gOpen, [b.dataset.gb]: !c.st.gOpen?.[b.dataset.gb] }; c.app.refresh(); }));
      main.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
        const g = c.data.giftNotes.find((x) => x.id === b.dataset.st);
        const i = STATUS.findIndex(([k]) => k === g.status);
        g.status = STATUS[(i + 1) % 3][0];
        c.app.refresh();
        main.querySelector(`[data-st="${g.id}"]`)?.focus({ preventScroll: true });
      }));
      main.querySelectorAll('[data-note]').forEach((b) => b.addEventListener('click', () => openNote(c, f, c.data.giftNotes.find((x) => x.id === b.dataset.note))));
      main.querySelector('#gnAdd')?.addEventListener('click', () => noteForm(c, p));
    },
  };
})();
