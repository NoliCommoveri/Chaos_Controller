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
    const left = back ? `<a class="ib tap" href="#${back}" aria-label="Back">${ui.ic('back')}</a>`
      : page.left ? page.left(c) : '<span></span>';
    const right = page.right ? page.right(c) : '<span></span>';
    root.className = 'cc app' + (state.theme === 'light' ? ' light' : '');
    root.innerHTML = `<div class="status"><span>9:41</span><span aria-hidden="true">●●● ▮</span></div>
      ${page.overlay ? '' : `<header class="bar">${left}<h1>${title || ''}</h1>${right}</header>`}
      <main class="scr${page.overlay ? ' overlay' : ''}" id="main">${page.overlay ? `<header class="bar">${left}<h1>${title || ''}</h1>${right}</header>` : ''}${page.render(c)}</main>
      ${page.bare ? '' : `<nav class="nav" aria-label="Main">${NAV.map(([n, i, l]) => `<a class="tap" href="#${n}"${n === page.tab ? ' aria-current="page"' : ''}>${ui.ic(i)}${l}</a>`).join('')}</nav>`}`;
    if (!title) root.querySelector('.bar h1').setAttribute('aria-hidden', 'true');
    const m = root.querySelector('main');
    m.scrollTop = keepScroll ? state.scroll[c.key] || 0 : 0;
    current = c.key;
    bind(m, c, page);
  }

  // Re-render the current screen in place: same scroll, focus kept on the same control.
  function refresh() {
    const m = root.querySelector('main');
    const top = m.scrollTop;
    const a = document.activeElement;
    const focusKey = a && a.dataset && (a.dataset.chip ? `[data-chip="${a.dataset.chip}"][data-v="${a.dataset.v}"]` : a.id ? '#' + a.id : null);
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

  // Bottom sheet over the screen; focus moves in, and back to the opener on close.
  function sheet(title, html, onBind) {
    closeSheet(true);
    const opener = document.activeElement;
    const scrim = document.createElement('div');
    scrim.className = 'scrim';
    const el = document.createElement('section');
    el.className = 'sheet';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', title.replace(/<[^>]+>/g, ''));
    el.innerHTML = `<header class="bar"><span></span><h1>${title}</h1><button class="ib tap" data-close aria-label="Close">${ui.ic('close')}</button></header><div class="body">${html}</div>`;
    root.append(scrim, el);
    requestAnimationFrame(() => { scrim.classList.add('on'); el.classList.add('on'); });
    const close = () => closeSheet();
    scrim.addEventListener('click', close);
    el.querySelector('[data-close]').addEventListener('click', close);
    el._opener = opener;
    el.querySelector('[data-close]').focus({ preventScroll: true });
    onBind?.(el.querySelector('.body'), close);
    return el;
  }
  function closeSheet(now) {
    const el = root.querySelector('.sheet');
    if (!el) return;
    const scrim = root.querySelector('.scrim');
    const opener = el._opener;
    const done = () => { el.remove(); scrim?.remove(); };
    if (now) done(); else { el.classList.remove('on'); scrim?.classList.remove('on'); setTimeout(done, 220); }
    if (opener && root.contains(opener)) opener.focus({ preventScroll: true });
  }

  let toastTimer;
  function toast(msg, undo) {
    root.querySelector('.toast')?.remove();
    clearTimeout(toastTimer);
    const t = document.createElement('div');
    t.className = 'toast';
    t.setAttribute('role', 'status');
    t.innerHTML = `<span>${ui.esc(msg)}</span>${undo ? '<button class="btn tap" type="button">Undo</button>' : ''}`;
    root.append(t);
    if (undo) t.querySelector('button').addEventListener('click', () => { t.remove(); undo(); refresh(); });
    toastTimer = setTimeout(() => t.remove(), 5000);
  }

  // Prototype controls: who is using the app, and the theme
  function controls() {
    const people = CC.data.people.filter((p) => p.login);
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

  const app = { root, render, refresh, sheet, closeSheet, toast, state, setTheme };
  CC.app = app;
  CC.start = () => { controls(); render(true); };
})();
