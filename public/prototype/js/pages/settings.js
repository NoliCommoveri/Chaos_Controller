/* Settings, after the concept: Family Members, Notifications, Security & Privacy (PIN and fingerprint,
   phones, recovery code), App Preferences (the app's own theme choice, decision 37), Data & Sync (kept as
   the concept shows it, decision 63) and About. Either adult adds or removes phones (decision 44) and makes
   a new recovery code (decision 47). Kids get their own preferences, notifications and the members list.
   Plan: docs/plan/09-keys-and-phones.md, docs/design/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const S = CC.start_;
  const LOCK_AFTER = ['5 minutes', '30 minutes', '1 hour', '4 hours', 'End of the day'];

  function members(c) {
    const { data } = c;
    const sub = (p) => S.describe(p) + (p.adult || p.login ? '' : ' · No login');
    return `<div class="rows">${data.people.map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), sub: sub(p), ...(c.v.adult ? { act: 'person', attrs: `data-id="${p.id}"` } : {}) })).join('')}</div>
      ${c.v.adult ? `<button class="btn p w tap" type="button" data-addperson>${ui.ic('plus')}Add a person</button>` : ''}`;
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
      <label class="field"><span>Lock after</span><select id="lockAfter">${LOCK_AFTER.map((l) => `<option${l === (c.st.lockAfter || '1 hour') ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <a class="btn s w tap" href="#start-lock">${ui.ic('lock')}Lock Now</a>
      ${pv.adult ? `${ui.sec('Phones')}
        <div class="rows">${pv.phones.map((p) => `<div class="row">${ui.av(v.person(p.who))}<span class="t"><b>${ui.esc(p.name)}</b><span>${p.role} · Added ${ui.date(p.added)}</span></span>${p === pv.phones.find((x) => x.who === v.viewer.id) ? '<span class="tag">This phone</span>' : `<button class="btn s sm tap" type="button" data-rm="${p.id}">Remove</button>`}</div>`).join('')}</div>
        <button class="btn p w tap" type="button" data-addphone>${ui.ic('plus')}Add a phone</button>
        ${ui.sec('Recovery Code', '<button class="info tap" type="button" data-codeinfo aria-label="About the recovery code">i</button>')}
        <div class="card pad"><dl class="kv"><div><dt>Made</dt><dd>${ui.dateY(data.recoveryMade)}</dd></div></dl></div>
        <button class="btn s w tap" type="button" data-newcode>${ui.ic('key')}New recovery code</button>` : ''}`;
  }

  function prefs(c) {
    const { state } = c.app;
    const st = (c.st.prefs ||= { sounds: true });
    return `${ui.sec('Appearance')}
      ${ui.tabs('theme', [['dark', 'Dark'], ['light', 'Light']], state.theme)}
      <div class="card pad"><label class="switch"><span>Sounds</span><input type="checkbox" data-sounds${st.sounds ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
      ${st.installed ? '' : '<button class="btn s w tap" type="button" data-install>Install app</button>'}`;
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
      m.querySelector('#lockAfter')?.addEventListener('change', (e) => { c.st.lockAfter = e.target.value; });
      m.querySelector('[data-install]')?.addEventListener('click', () => { c.st.prefs.installed = true; app.refresh(); app.toast('App installed'); });
      m.querySelector('[data-codeinfo]')?.addEventListener('click', () => app.sheet('Recovery Code', `<p class="sheet-sub">${S.CODE_HELP}</p>`));

      // The people list: adults change it, kids read it
      m.querySelector('[data-addperson]')?.addEventListener('click', () => S.addPerson(app, data.people, data.today, app.refresh));
      m.querySelectorAll('[data-act="person"]').forEach((b) => b.addEventListener('click', () => {
        const p = data.people.find((x) => x.id === b.dataset.id);
        app.sheet(ui.esc(p.name), `${S.personFields(p, data.people, false)}<button class="btn p w tap" type="button" data-ok>Save</button>`, (body, close) => body.querySelector('[data-ok]').addEventListener('click', () => {
          const n = S.readPerson(body, data.today);
          if (!n) return;
          const other = data.people.find((x) => x !== p && x.color === n.color);
          if (other) other.color = p.color;
          Object.assign(p, { name: n.name, birthday: n.birthday, color: n.color });
          if (!p.adult) p.age = n.birthday ? S.ageOn(n.birthday, data.today) : undefined;
          close(); app.refresh(); app.toast('Saved');
        }));
      }));

      // Phones: the other adult sees a notice on Home (decision 44)
      const notice = (text) => data.phoneNotices.push({ id: 'n' + Date.now(), text, by: c.v.viewer.id, date: data.today });
      m.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => {
        const p = data.phones.find((x) => x.id === b.dataset.rm), who = c.v.person(p.who);
        app.sheet('Remove phone', `<div class="dhead">${ui.av(who)}<span class="t"><b>${ui.esc(p.name)}</b><span class="muted">${p.role}</span></span></div>
          <dl class="kv"><div><dt>Added</dt><dd>${ui.dateY(p.added)}</dd></div><div><dt>Last sync</dt><dd>${p.synced}</dd></div></dl>
          <div class="btns"><button class="btn s tap" type="button" data-cancel>Cancel</button><button class="btn p tap" type="button" data-ok>Remove</button></div>`, (body, close) => {
          body.querySelector('[data-cancel]').addEventListener('click', close);
          body.querySelector('[data-ok]').addEventListener('click', () => {
            data.phones.splice(data.phones.indexOf(p), 1);
            notice(`${p.name} removed`); close(); app.refresh(); app.toast(`${p.name} removed`);
          });
        });
      }));
      m.querySelector('[data-addphone]')?.addEventListener('click', () => app.sheet('Add a phone', `${S.qr('https://' + S.SITE, 'Address for the new phone')}
        <div class="site">${S.SITE}</div>
        <dl class="kv flat"><div><dt>On the new phone</dt><dd>Join the family</dd></div><div><dt>Open until</dt><dd>9:51 AM</dd></div></dl>
        <div class="waiting" role="status"><i aria-hidden="true"></i>Waiting for the new phone</div>`, (body, close) => setTimeout(() => {
        if (!body.isConnected) return;
        body.innerHTML = `<div class="card vcode"><span class="muted">Verification code</span><b>${S.digits()}</b></div>
          <fieldset class="field whose"><legend>Whose phone</legend>${data.people.map((p) => `<label><input type="radio" name="whose" value="${p.id}">${ui.av(p)}${ui.esc(p.name)}</label>`).join('')}</fieldset>
          <label class="field"><span>Phone name</span><input id="phName" autocomplete="off"></label>
          <p class="err" role="alert" id="phErr"></p>
          <div class="btns"><button class="btn s tap" type="button" data-no>Decline</button><button class="btn p tap" type="button" data-yes>Approve</button></div>`;
        const name = body.querySelector('#phName');
        let own = false;
        name.addEventListener('input', () => { own = !!name.value; });
        body.querySelectorAll('[name=whose]').forEach((r) => r.addEventListener('change', () => { if (!own) name.value = `${c.v.person(r.value).name}'s phone`; body.querySelector('#phErr').textContent = ''; }));
        body.querySelector('[data-no]').addEventListener('click', () => { close(); app.toast('Phone declined'); });
        body.querySelector('[data-yes]').addEventListener('click', () => {
          const who = body.querySelector('[name=whose]:checked')?.value;
          if (!who || !name.value.trim()) { body.querySelector('#phErr').textContent = who ? 'Phone name is required' : 'Select whose phone it is'; return; }
          const p = c.v.person(who);
          data.phones.push({ id: 'ph' + Date.now(), who, name: name.value.trim(), role: p.adult ? 'Adult' : 'Kid', added: data.today, synced: 'Just now' });
          p.login = true;
          notice(`${name.value.trim()} added`); close(); app.refresh(); app.toast(`${name.value.trim()} added`);
        });
      }, 3500)));
      m.querySelector('[data-newcode]')?.addEventListener('click', () => {
        const groups = S.newCode();
        app.sheet('New recovery code', `<div class="card codecard">${S.codeCard(groups)}<span class="muted">Made ${ui.dateY(data.today)}</span></div>
        <button class="btn s w tap" type="button" data-print>Print</button>
        <button class="btn p w tap" type="button" data-done>Done</button>`, (body, close) => {
          body.querySelector('[data-print]').addEventListener('click', () => S.printCode(groups, data.today));
          body.querySelector('[data-done]').addEventListener('click', () => { data.recoveryMade = data.today; close(); app.refresh(); app.toast('New recovery code made'); });
        });
      });
    },
  };
})();
