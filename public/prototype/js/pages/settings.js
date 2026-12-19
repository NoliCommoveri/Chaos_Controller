/* Settings, after the concept: Family Members, Notifications, Security & Privacy (PIN and fingerprint,
   phones, recovery code), App Preferences (the app's own theme choice, decision 37), Data & Sync (kept as
   the concept shows it, decision 59) and About. Either adult adds or removes phones (decision 44) and makes
   a new recovery code (decision 47). Kids get their own preferences, notifications and the members list.
   Plan: docs/plan/09-keys-and-phones.md, docs/design/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const code = () => Array.from({ length: 6 }, () => Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X')).join('-');

  function members(c) {
    const { data } = c;
    return `<div class="rows">${data.people.map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), sub: p.adult ? 'Adult' : `Kid · ${p.age}${p.login ? '' : ' · No login'}` })).join('')}</div>`;
  }

  function notifications(c) {
    const st = (c.st.notif ||= { bills: true, reminders: true, alerts: true });
    const items = c.v.adult ? [['bills', 'Bills'], ['reminders', 'Reminders'], ['alerts', 'Alerts']] : [['reminders', 'Reminders'], ['alerts', 'Alerts']];
    return `<div class="card pad">${items.map(([k, l]) => `<label class="switch"><span>${l}</span><input type="checkbox" data-notif="${k}"${st[k] ? ' checked' : ''}><i aria-hidden="true"></i></label>`).join('')}</div>`;
  }

  function security(c) {
    const { data, v } = c;
    const pv = CC.viewPhone(data, v.viewer.id);
    return `<div class="card pad"><label class="switch"><span>Fingerprint</span><input type="checkbox" checked><i aria-hidden="true"></i></label></div>
      <button class="btn s w tap" type="button" data-pin>Change PIN</button>
      ${pv.adult ? `${ui.sec('Phones')}
        <div class="rows">${pv.phones.map((p) => `<div class="row">${ui.av(v.person(p.who))}<span class="t"><b>${ui.esc(p.name)}</b><span>${p.role} · Added ${ui.date(p.added)}</span></span>${p.who === v.viewer.id ? '<span class="tag">This phone</span>' : `<button class="btn s sm tap" type="button" data-rm="${p.id}">Remove</button>`}</div>`).join('')}</div>
        <button class="btn p w tap" type="button" data-addphone>${ui.ic('plus')}Add a phone</button>
        ${ui.sec('Recovery Code')}
        <div class="card pad"><dl class="kv"><div><dt>Made</dt><dd>${ui.dateY(data.recoveryMade)}</dd></div></dl></div>
        <button class="btn s w tap" type="button" data-newcode>${ui.ic('key')}New recovery code</button>` : ''}`;
  }

  function prefs(c) {
    const { state } = c.app;
    const st = (c.st.prefs ||= { sounds: true });
    return `${ui.sec('Appearance')}
      ${ui.tabs('theme', [['dark', 'Dark'], ['light', 'Light']], state.theme)}
      <div class="card pad"><label class="switch"><span>Sounds</span><input type="checkbox" data-sounds${st.sounds ? ' checked' : ''}><i aria-hidden="true"></i></label></div>`;
  }

  const SUBS = {
    members: ['Family Members', members], notifications: ['Notifications', notifications], security: ['Security & Privacy', security],
    prefs: ['App Preferences', prefs],
  };

  CC.pages.settings = {
    tab: 'more',
    back: 'more',
    title: (c) => (SUBS[c.arg] ? SUBS[c.arg][0] : 'Settings'),
    render(c) {
      const { data, v } = c;
      if (SUBS[c.arg]) return SUBS[c.arg][1](c);
      const adults = data.people.filter((p) => p.adult).length;
      const items = [
        ['members', 'family', 'Family Members', `${adults} Adults · ${data.people.length - adults} Kids`],
        ['notifications', 'bell', 'Notifications', v.adult ? 'Bills, Reminders, Alerts' : 'Reminders, Alerts'],
        ['security', 'lock', 'Security & Privacy', v.adult ? 'Biometrics, Keys' : 'Biometrics, PIN'],
        ['prefs', 'sliders', 'App Preferences', 'Appearance, Sounds'],
      ];
      return `<div class="rows set">${items.map(([k, i, l, s]) => `<a class="row tap" href="#settings-${k}">${ui.ic(i)}<span class="t"><b>${l}</b><span>${s}</span></span>${ui.ic('chev', 'sm')}</a>`).join('')}
        <button class="row tap" type="button" data-act="sync">${ui.ic('sync')}<span class="t"><b>Data &amp; Sync</b><span>Last Sync: Just now</span></span>${ui.ic('chev', 'sm')}</button></div>
        <button class="btn p tap about-btn" type="button" data-about>About</button>`;
    },
    bind(m, c) {
      const { data, app } = c;
      m.querySelectorAll('[data-chip="theme"]').forEach((b) => b.addEventListener('click', () => app.setTheme(b.dataset.v)));
      m.querySelectorAll('[data-notif]').forEach((b) => b.addEventListener('change', () => { c.st.notif[b.dataset.notif] = b.checked; }));
      m.querySelector('[data-sounds]')?.addEventListener('change', (e) => { c.st.prefs.sounds = e.target.checked; });
      m.querySelector('[data-act="sync"]')?.addEventListener('click', () => app.sheet('Data &amp; Sync', `<div class="card pad"><dl class="kv"><div><dt>Last sync</dt><dd>Just now</dd></div><div><dt>This phone</dt><dd>${ui.esc(c.v.viewer.name)}'s phone</dd></div></dl></div>`));
      m.querySelector('[data-about]')?.addEventListener('click', () => app.sheet('About', `<div class="about">${ui.ic('home', 'big')}<b>Carson Chaos Controller</b><span class="muted">Version 0.1 · Prototype</span></div>`));
      m.querySelector('[data-pin]')?.addEventListener('click', () => app.sheet('Change PIN', `<label class="field"><span>Current PIN</span><input type="password" inputmode="numeric" autocomplete="off"></label>
        <label class="field"><span>New PIN</span><input type="password" inputmode="numeric" autocomplete="off"></label>
        <button class="btn p w tap" type="button" data-ok>Save</button>`, (body, close) => body.querySelector('[data-ok]').addEventListener('click', () => { close(); app.toast('PIN changed'); })));
      m.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => {
        const i = data.phones.findIndex((p) => p.id === b.dataset.rm);
        const [p] = data.phones.splice(i, 1);
        app.refresh();
        app.toast(`${p.name} removed`, () => data.phones.splice(i, 0, p));
      }));
      m.querySelector('[data-addphone]')?.addEventListener('click', () => app.sheet('Add a phone', `<div class="qr" aria-label="Code for the new phone" role="img">${Array.from({ length: 81 }, (_, i) => `<i${(i * 7 + (i % 9) * 3) % 5 < 2 || [0, 1, 2, 9, 11, 18, 19, 20, 6, 7, 8, 15, 17, 24, 25, 26, 54, 55, 56, 63, 65, 72, 73, 74].includes(i) ? ' class="on"' : ''}></i>`).join('')}</div>
        <div class="code">${code().slice(0, 14)}</div>
        <label class="field"><span>Role</span><select><option>Kid</option><option>Adult</option></select></label>`));
      m.querySelector('[data-newcode]')?.addEventListener('click', () => app.sheet('New recovery code', `<div class="code big">${code()}</div>
        <button class="btn s w tap" type="button" onclick="window.print()">Print</button>
        <button class="btn p w tap" type="button" data-done>Done</button>`, (body, close) => body.querySelector('[data-done]').addEventListener('click', () => {
        data.recoveryMade = data.today; close(); app.refresh(); app.toast('New recovery code made');
      })));
    },
  };
})();
