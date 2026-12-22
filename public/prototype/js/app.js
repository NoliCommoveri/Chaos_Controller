/* Prototype shell: routes (#page, #page-arg), the top bar and bottom navigation, the View as switch (adult and
   kid views) and theme switch, per-screen state (a screen's enter() runs on arrival), sheets and toasts. Screens register in CC.pages from
   js/pages/. S03 and S04 add their screens the same way. Plan: docs/sessions/S02-prototype-money.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC;
  const pages = (CC.pages ||= {});
  const store = (() => { try { return window.localStorage; } catch { return null; } })();
  const saved = (() => { try { return JSON.parse(store?.getItem('cc-proto') || '{}'); } catch { return {}; } })();
  const state = { viewer: saved.viewer || 'jen', theme: saved.theme || 'dark', screens: {}, scroll: {} };
  const save = () => { try { store?.setItem('cc-proto', JSON.stringify({ viewer: state.viewer, theme: state.theme })); } catch { /* no storage */ } };

  const NAV = [['home', 'home', 'Home'], ['money', 'coin', 'Money'], ['family', 'family', 'Family'], ['more', 'more', 'More']];
  const root = document.getElementById('app');
  let current = null;

  function route() {
    // Routes are plain #names (#accounts, #settings-security), the only kind an artifact link carries.
    const h = location.hash.replace(/^#\/?/, '') || 'home';
    const i = h.indexOf('-');
    const name = pages[h] ? h : i > 0 && pages[h.slice(0, i)] ? h.slice(0, i) : 'home';
    return { name, arg: name === h ? '' : h.slice(i + 1) };
  }

  function ctx(r) {
    const v = CC.view(CC.data, state.viewer);
    const key = r.name + '/' + r.arg;
    const st = (state.screens[key] ||= {});
    return { v, data: CC.data, ui, st, arg: r.arg, key, app };
  }

  function render(keepScroll) {
    const r = route();
    const page = pages[r.name];
    const c = ctx(r);
    if (page.adultOnly && !c.v.adult) { location.replace('#money'); return; }
    // A screen may reset its own state on arrival; it's told which screen you came from
    if (c.key !== current) page.enter?.(c, current ? current.split('/')[0] : null);
    const main = root.querySelector('main');
    if (main && current) state.scroll[current] = main.scrollTop;
    const title = typeof page.title === 'function' ? page.title(c) : page.title;
    const back = typeof page.back === 'function' ? page.back(c) : page.back;
    // A page about one item has its pencil at the top left, after Back (decision 147)
    const edits = page.edit && page.canEdit(c);
    const arrow = `<a class="ib tap" href="#${back}" aria-label="Back">${ui.ic('back')}</a>`;
    const left = back ? (edits ? `<span class="lft">${arrow}<button class="ib tap" type="button" id="pagePencil" aria-label="Edit">${ui.ic('pencil')}</button></span>` : arrow)
      : page.left ? page.left(c) : '<span></span>';
    const right = page.right ? page.right(c) : '<span></span>';
    root.className = 'cc app' + (state.theme === 'light' ? ' light' : '');
    root.innerHTML = `<div class="status"><span>9:41</span><span aria-hidden="true">●●● ▮</span></div>
      ${page.overlay ? '' : `<header class="bar${edits ? ' edits' : ''}">${left}<h1>${title || ''}</h1>${right}</header>`}
      <main class="scr${page.overlay ? ' overlay' : ''}" id="main">${page.overlay ? `<header class="bar">${left}<h1>${title || ''}</h1>${right}</header>` : ''}${page.render(c)}</main>
      ${page.bare ? '' : `<nav class="nav" aria-label="Main">${NAV.map(([n, i, l]) => `<a class="tap" href="#${n}"${n === page.tab ? ' aria-current="page"' : ''}>${ui.ic(i)}${l}</a>`).join('')}</nav>`}`;
    if (!title) root.querySelector('.bar h1').setAttribute('aria-hidden', 'true');
    const m = root.querySelector('main');
    m.scrollTop = keepScroll ? state.scroll[c.key] || 0 : 0;
    current = c.key;
    root.querySelector('#pagePencil')?.addEventListener('click', () => page.edit(ctx(route())));
    bind(m, c, page);
  }

  // Re-render the current screen in place: same scroll, focus kept on the same control.
  function refresh() {
    const m = root.querySelector('main');
    const top = m.scrollTop;
    const a = document.activeElement;
    const focusKey = a && a.dataset && (a.dataset.chip ? `[data-chip="${a.dataset.chip}"][data-v="${a.dataset.v}"]` : a.id ? '#' + a.id : null);
    if (shownIds && shownIds !== String(CC.data.people.filter((p) => p.login).map((p) => p.id + p.name))) controls(); // someone renamed or archived
    const r = route(), c = ctx(r), page = pages[r.name];
    m.innerHTML = (page.overlay ? m.querySelector('.bar').outerHTML : '') + page.render(c);
    m.scrollTop = top;
    if (focusKey) m.querySelector(focusKey)?.focus({ preventScroll: true });
    bind(m, c, page);
  }

  function bind(m, c, page) {
    m.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => { c.st[b.dataset.chip] = b.dataset.v; refresh(); }));
    page.bind?.(m, c);
  }

  const { sheet, closeSheet, toast } = CC.sheets(root, () => refresh());

  let shownIds = '';
  // Prototype controls: who is using the app, and the theme
  function controls() {
    const people = CC.data.people.filter((p) => p.login);
    shownIds = String(people.map((p) => p.id + p.name));
    const bar = document.getElementById('pbar');
    bar.innerHTML = `<span class="ptitle">Prototype</span>
      <label>View as <select id="viewAs">${people.map((p) => `<option value="${p.id}"${p.id === state.viewer ? ' selected' : ''}>${p.name} (${p.adult ? 'adult' : 'kid, ' + p.age})</option>`).join('')}<option value="#start">New phone</option><option value="#start-lock">Locked phone</option></select></label>
      <label>Theme <select id="theme"><option value="dark"${state.theme === 'dark' ? ' selected' : ''}>Dark</option><option value="light"${state.theme === 'light' ? ' selected' : ''}>Light</option></select></label>`;
    bar.querySelector('#viewAs').addEventListener('change', (e) => {
      const to = e.target.value;
      if (to[0] === '#') { e.target.value = state.viewer; location.hash = to; return; }
      state.viewer = to; save(); closeSheet(true);
      if (route().name === 'start' && route().arg !== 'lock') location.hash = 'home'; else render(true);
    });
    bar.querySelector('#theme').addEventListener('change', (e) => setTheme(e.target.value));
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('hashchange', () => { closeSheet(true); render(true); });

  // Theme from Settings or the prototype's Theme switch; each follows the other
  function setTheme(t) {
    state.theme = t; save();
    root.classList.toggle('light', t === 'light');
    const sel = document.getElementById('theme');
    if (sel) sel.value = t;
    refresh();
  }

  // Another screen at once, with a message still to come staying on it
  const go = (h) => { history.replaceState(null, '', '#' + h); render(true); };

  const app = { root, render, go, refresh, sheet, closeSheet, toast, state, setTheme };
  CC.app = app;
  CC.start = () => { controls(); render(true); };
})();
