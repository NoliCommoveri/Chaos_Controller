/* Settings, after the concept: Family Members, Notifications, Security & Privacy (PIN and fingerprint,
   phones, recovery code), App Preferences (the app's own theme choice, decision 37), Data & Sync (kept as
   the concept shows it, decision 63), Archived & Deleted for adults (js/records-ui.js) and About. Either adult adds or removes phones (decision 44) and makes
   a new recovery code (decision 47). Kids get their own preferences, notifications and the members list.
   Plan: docs/plan/09-keys-and-phones.md, docs/design/README.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const V = CC.views, S = CC.sample;

  const members = (c) => V.members(c.data.people, c.v.adult);

  function notifications(c) {
    const st = (c.st.notif ||= { bills: true, reminders: true, alerts: true });
    const items = c.v.adult ? [['bills', 'Bills'], ['reminders', 'Reminders'], ['alerts', 'Alerts']] : [['reminders', 'Reminders'], ['alerts', 'Alerts']];
    return `<div class="card pad">${items.map(([k, l]) => `<label class="switch"><span>${l}</span><input type="checkbox" data-notif="${k}"${st[k] ? ' checked' : ''}><i aria-hidden="true"></i></label>`).join('')}</div>`;
  }

  // Adults only: every phone, the first of the viewer's own marked as the one in hand
  function phones(c) {
    const pv = CC.viewPhone(c.data, c.v.viewer.id);
    return pv.adult ? pv.phones.map((p) => ({ ...p, person: c.v.person(p.who), role: c.v.person(p.who).adult ? 'Adult' : 'Kid', me: p === pv.phones.find((x) => x.who === c.v.viewer.id) })) : null;
  }
  const security = (c) => V.security({ finger: c.st.finger ?? true, lockAfter: c.st.lockAfter ?? 60, phones: phones(c), recoveryMade: c.data.recoveryMade, lastBackup: c.data.lastBackup });

  function prefs(c) {
    const st = (c.st.prefs ||= { sounds: true });
    return `${V.appearance(c.app.state.theme)}
      <div class="card pad"><label class="switch"><span>Sounds</span><input type="checkbox" data-sounds${st.sounds ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
      ${st.installed ? '' : V.install()}`;
  }

  // Archive shows once the person's phone is removed, Delete only when they have no records (decision 152)
  function editPerson(c, p) {
    const { data, app } = c, item = { kind: 'person', rec: p };
    app.sheet(`Edit ${ui.esc(p.name)}`, V.editPerson(p, data.people, p.id === c.v.viewer.id || (p.adult && data.phones.some((x) => x.who === p.id))) + CC.keep.buttons(c, item), (body) => {
      CC.keep.bind(body, c, item);
      body.querySelector('[data-ok]').addEventListener('click', () => {
        const n = V.readPerson(body, data.today);
        if (!n) return;
        const adult = n.role === 'adult', save = () => {
          const other = data.people.find((x) => x !== p && x.color === n.color), was = p.name, color = p.color;
          const limits = data.limits.filter((l) => l.who === was);
          if (other) other.color = color;
          limits.forEach((l) => { l.who = n.name; });
          CC.form.change(c, p, { name: n.name, birthday: n.birthday, color: n.color, adult, age: adult || !n.birthday ? undefined : V.ageOn(n.birthday, data.today) }, 'Saved', () => { if (other) other.color = n.color; limits.forEach((l) => { l.who = was; }); });
        };
        if (adult === !!p.adult) save(); else changeRole(c, p, save);
      });
    });
  }

  // Kid to adult, or back once their phones are removed (decision 129)
  function changeRole(c, p, save) {
    const phones = c.data.phones.filter((x) => x.who === p.id);
    c.app.sheet('Change Role', V.changeRole(p, phones.map((x) => x.name), p.adult ? V.accounts.sorted(c.data.accounts.filter((a) => a.owners.includes(p.id) && a.owners.every((o) => c.v.person(o).adult))).map((a) => a.name) : []), (body, close) => {
      body.querySelector('[data-cancel]').addEventListener('click', close);
      body.querySelector('[data-ok]').addEventListener('click', () => { save(); c.data.people.sort((a, b) => !!b.adult - !!a.adult); c.app.refresh(); c.app.toast('Saved'); }); // no Undo: their phones have the keys by then
    });
  }

  // What the backup holds and the app no longer does, to choose from (decision 155)
  function restoreBackup(c) {
    const { data, app } = c, R = CC.records;
    const groups = [['meal', 'Meals'], ['business', 'Businesses']].map(([kind, label]) => ({ label, items: data.backup.items.filter((x) => x.kind === kind && !R.KINDS[kind].list(data).some((r) => r.id === x.rec.id))
      .map((x) => ({ id: x.rec.id, name: x.rec.name, sub: `Deleted ${ui.dateY(x.deleted)}` })) })).filter((g) => g.items.length);
    app.sheet('Restore Backup', V.backupList(data.backup.made, groups), (body, close) => V.bindBackupList(body, (chosen) => {
      data.backup.items.filter((x) => chosen.has(x.rec.id)).forEach((x) => {
        R.KINDS[x.kind].list(data).push(x.rec);
        if (x.location) data.locations.push(x.location);
        if (x.details) data.providerDetails[x.rec.id] = x.details;
      });
      close(); app.refresh(); app.toast(`${chosen.size} restored`);
    }));
  }

  // Settings › Bank Connection, adults only
  function bankPage(c) {
    const { data, st } = c, b = data.bank;
    return V.accounts.bank({ state: b.state, lastCheck: b.lastCheck, waiting: b.accounts.filter((a) => !a.hidden).length, messages: b.messages, open: st.msgs, attention: b.attention, hidden: b.accounts.filter((a) => a.hidden), dates: CC.bankDates(c) });
  }
  function bindBank(m, c) {
    const { data: { bank: b }, app } = c;
    const link = () => {
      if (!m.querySelector('#bkToken').value.trim()) { m.querySelector('#bkErr').textContent = 'Setup token is required'; return; }
      Object.assign(b, { state: { connected: true, status: 'ok', accounts: 14, codes: '' }, lastCheck: 'Just now', attention: [], messages: [] }); app.refresh(); app.toast('SimpleFIN connected');
    };
    m.querySelector('[data-msgs]')?.addEventListener('click', () => { c.st.msgs = !c.st.msgs; app.refresh(); });
    m.querySelector('[data-act=dates]')?.addEventListener('click', () => app.sheet('Balance Dates', V.accounts.dates(CC.bankDates(c))));
    m.querySelector('[data-connect]')?.addEventListener('click', link);
    m.querySelector('[data-check]')?.addEventListener('click', () => { b.lastCheck = 'Just now'; app.refresh(); });
    m.querySelectorAll('[data-unhide]').forEach((x) => x.addEventListener('click', () => { const a = b.accounts.find((y) => y.id === x.dataset.unhide); a.hidden = false; app.refresh(); app.toast(`${a.name} shown on Accounts`); }));
    m.querySelector('[data-disconnect]')?.addEventListener('click', () => app.sheet('Disconnect SimpleFIN', V.accounts.disconnect(), (body, close) => {
      body.querySelector('[data-cancel]').addEventListener('click', close);
      body.querySelector('[data-ok]').addEventListener('click', () => { b.state = { connected: false }; close(); app.refresh(); app.toast('SimpleFIN disconnected'); });
    }));
  }

  const SUBS = {
    bank: ['Bank Connection', bankPage],
    members: ['Family Members', members], notifications: ['Notifications', notifications], security: ['Security & Privacy', security],
    prefs: ['App Preferences', prefs], kept: ['Archived &amp; Deleted', CC.keep.screen],
  };

  CC.pages.settings = {
    tab: 'more',
    back: 'more',
    title: (c) => (SUBS[c.arg] ? SUBS[c.arg][0] : 'Settings'),
    render(c) {
      const { data, v } = c;
      if (['kept', 'bank'].includes(c.arg) && !v.adult) return ui.empty('lock', 'Adults only');
      if (SUBS[c.arg]) return SUBS[c.arg][1](c);
      const adults = data.people.filter((p) => p.adult).length;
      const items = [
        ['members', 'family', 'Family Members', `${adults} Adults · ${data.people.length - adults} Kids`],
        ['notifications', 'bell', 'Notifications', v.adult ? 'Bills, Reminders, Alerts' : 'Reminders, Alerts'],
        ['security', 'lock', 'Security & Privacy', v.adult ? 'Biometrics, Keys' : 'Biometrics, PIN'],
        ...(v.adult ? [['bank', 'bank', 'Bank Connection', V.accounts.status(data.bank.state)]] : []),
        ['prefs', 'sliders', 'App Preferences', 'Appearance, Sounds'],
        ...(v.adult ? [['kept', 'archive', 'Archived &amp; Deleted', V.keep.count(...['archived', 'deleted'].map((s) => CC.records.kept(data, v.viewer.id).filter((e) => e.state === s).length))]] : []),
      ];
      return V.menu(items, 'Just now');
    },
    bind(m, c) {
      const { data, app } = c;
      if (c.arg === 'bank') { if (c.v.adult) bindBank(m, c); return; }
      if (c.arg === 'kept') { CC.keep.bindScreen(m, c); return; }
      m.querySelectorAll('[data-chip="theme"]').forEach((b) => b.addEventListener('click', () => app.setTheme(b.dataset.v)));
      m.querySelectorAll('[data-notif]').forEach((b) => b.addEventListener('change', () => { c.st.notif[b.dataset.notif] = b.checked; }));
      m.querySelector('[data-sounds]')?.addEventListener('change', (e) => { c.st.prefs.sounds = e.target.checked; });
      m.querySelector('[data-act="sync"]')?.addEventListener('click', () => app.sheet('Data &amp; Sync', V.syncSheet('Just now', `${c.v.viewer.name}'s phone`)));
      m.querySelector('[data-about]')?.addEventListener('click', () => app.sheet('About', V.about('Version 0.1 · Prototype')));
      m.querySelector('[data-pin]')?.addEventListener('click', () => app.sheet('Change PIN', V.changePin(), (body, close) => body.querySelector('[data-ok]').addEventListener('click', () => { close(); app.toast('PIN changed'); })));
      m.querySelector('#fingerOn')?.addEventListener('change', (e) => { c.st.finger = e.target.checked; });
      m.querySelector('[data-lock]')?.addEventListener('click', () => { location.hash = 'start-lock'; });
      m.querySelector('#lockAfter')?.addEventListener('change', (e) => { c.st.lockAfter = e.target.value; });
      m.querySelector('[data-install]')?.addEventListener('click', () => { c.st.prefs.installed = true; app.refresh(); app.toast('App installed'); });
      m.querySelector('[data-codeinfo]')?.addEventListener('click', () => app.sheet('Recovery Code', `<p class="sheet-sub">${V.CODE_HELP}</p>`));

      // The people list: adults change it, kids read it
      m.querySelector('[data-addperson]')?.addEventListener('click', () => S.addPerson(app, data.people, data.today, app.refresh));
      m.querySelectorAll('[data-act="person"]').forEach((b) => b.addEventListener('click', () => { const p = data.people.find((x) => x.id === b.dataset.id); app.sheet(ui.esc(p.name), V.person(p), null, () => editPerson(c, p)); }));

      // Phones: the other adult sees a notice on Home (decision 44)
      const notice = (text) => data.phoneNotices.push({ id: 'n' + Date.now(), text, by: c.v.viewer.id, date: data.today });
      m.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => {
        const p = phones(c).find((x) => x.id === b.dataset.rm);
        app.sheet('Remove phone', V.removePhone(p), (body, close) => {
          body.querySelector('[data-cancel]').addEventListener('click', close);
          body.querySelector('[data-ok]').addEventListener('click', () => {
            data.phones.splice(data.phones.findIndex((x) => x.id === p.id), 1);
            notice(`${p.name} removed`); close(); app.refresh(); app.toast(`${p.name} removed`);
          });
        });
      }));
      m.querySelector('[data-addphone]')?.addEventListener('click', () => app.sheet('Add a phone', V.addPhoneWait('9:51 AM'), (body, close) => setTimeout(() => {
        if (!body.isConnected) return;
        body.innerHTML = V.addPhoneApprove(S.digits(), data.people);
        body.querySelector('[data-no]').addEventListener('click', () => { close(); app.toast('Phone declined'); });
        V.bindApprove(body, data.people, (p, name) => {
          data.phones.push({ id: 'ph' + Date.now(), who: p.id, name, role: p.adult ? 'Adult' : 'Kid', added: data.today, synced: 'Just now' });
          p.login = true;
          notice(`${name} added`); close(); app.refresh(); app.toast(`${name} added`);
        });
      }, 3500)));
      m.querySelector('[data-export]')?.addEventListener('click', () => { data.lastBackup = data.today; app.refresh(); app.toast('Backup exported'); });
      m.querySelector('[data-restore]')?.addEventListener('click', () => restoreBackup(c));
      m.querySelector('[data-newcode]')?.addEventListener('click', () => {
        const groups = S.newCode();
        app.sheet('New recovery code', V.newCode(groups, data.today), (body, close) => {
          body.querySelector('[data-print]').addEventListener('click', () => V.printCode(groups, data.today));
          body.querySelector('[data-done]').addEventListener('click', () => { data.recoveryMade = data.today; close(); app.refresh(); app.toast('New recovery code made'); });
        });
      });
    },
  };
})();
