// Settings: Family Members, Security & Privacy (PIN, fingerprint, locking, phones, the recovery code, backup), Bank Connection (bank.js), App
// Preferences, Archived & Deleted (keep.js), Data & Sync and About. Notifications and Sounds come with the first things that notify.
// What it looks like is js/shared/views.js. Plan: docs/plan/09-keys-and-phones.md
import { localDay } from '../core/people.js';
import { addPerson } from './people-forms.js';
import { exportBackup, restoreBackup } from './backup.js';
import { bankPage, bindBank } from './bank.js';
import { bindKept, keepButtons, keptPage, said } from './keep.js';

const { ui, views: V } = globalThis.CC;
const time = (ms) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export function ago(ms, now = Date.now()) {
  if (!ms) return 'Not yet';
  if (now - ms < 60000) return 'Just now';
  const day = localDay(ms);
  if (day === localDay(now)) return `Today, ${time(ms)}`;
  return `${day === localDay(now - 864e5) ? 'Yesterday' : ui.date(day)}, ${time(ms)}`;
}
function phonesOf(app) {
  return (app.family.look()?.phones ?? []).map((p) => {
    const person = app.list.find((x) => x.member === p.member) ?? { name: '?', color: 'p6' };
    return { id: p.id, name: app.people.phoneName(app.list, p.member, p.id), person, role: p.role === 'adult' ? 'Adult' : 'Kid', added: localDay(p.addedAt), synced: ago(p.lastSyncAt), me: p.id === app.phone.me.phone };
  }).sort((a, b) => (b.role === 'Adult') - (a.role === 'Adult')); // adults first, then as added
}
const installed = () => matchMedia('(display-mode: standalone)').matches;

const SUBS = {
  members: ['Family Members', ({ app, adult }) => V.members(app.list, adult)],
  security: ['Security & Privacy', ({ app, adult }) => V.security({ finger: app.phone.hasFinger(), lockAfter: app.phone.lockAfter(), phones: adult ? phonesOf(app) : null, recoveryMade: app.family.look()?.codeAt ? localDay(app.family.look().codeAt) : '', lastBackup: app.lastBackup ? localDay(app.lastBackup) : '' })],
  bank: ['Bank Connection', (c) => (c.adult ? bankPage(c) : ui.empty('lock', 'Adults only'))],
  kept: ['Archived & Deleted', (c) => (c.adult ? keptPage(c) : ui.empty('lock', 'Adults only'))],
  prefs: ['App Preferences', ({ app }) => V.appearance(app.theme()) + (app.installer && !installed() ? V.install() : '')],
};

export const settings = {
  tab: 'more',
  back: (c) => (SUBS[c.arg] ? 'settings' : 'more'),
  title: (c) => (SUBS[c.arg] ? SUBS[c.arg][0].replace('&', '&amp;') : 'Settings'),
  enter: ({ app }) => app.family.refresh().then(() => app.load()).then((changed) => { if (changed) app.refresh(); }).catch(() => {}),
  render(c) {
    if (SUBS[c.arg]) return SUBS[c.arg][1](c);
    const adults = c.app.list.filter((p) => p.adult).length, kids = c.app.list.length - adults, n = (x, one) => `${x} ${one}${x === 1 ? '' : 's'}`;
    return V.menu([
      ['members', 'family', 'Family Members', `${n(adults, 'Adult')} · ${n(kids, 'Kid')}`],
      ['security', 'lock', 'Security & Privacy', c.adult ? 'Biometrics, Keys' : 'Biometrics, PIN'],
      ...(c.adult ? [['bank', 'bank', 'Bank Connection', V.accounts.status(c.app.bank.state())]] : []),
      ['prefs', 'sliders', 'App Preferences', 'Appearance'],
      ...(c.adult ? [['kept', 'archive', 'Archived &amp; Deleted', V.keep.count(...['archived', 'deleted'].map((s) => c.app.kept.filter((e) => e.state === s).length))]] : []),
    ], ago(c.app.lastSync));
  },
  bind(m, c) {
    const { app } = c;
    if (c.arg === 'bank') { if (c.adult) bindBank(m, app, c.st); return; }
    if (c.arg === 'kept') { if (c.adult) bindKept(m, c); return; }
    const on = (sel, fn, ev = 'click') => m.querySelectorAll(sel).forEach((b) => b.addEventListener(ev, () => fn(b)));
    on('[data-act="sync"]', async () => {
      const show = () => V.syncSheet(ago(app.lastSync), app.people.phoneName(app.list, app.phone.me.member, app.phone.me.phone));
      const el = app.sheet('Data &amp; Sync', show());
      await app.syncNow();
      if (el.isConnected) el.querySelector('.body').innerHTML = show();
    });
    on('[data-about]', () => app.sheet('About', V.about('Version 0.1')));
    on('[data-chip="theme"]', (b) => app.setTheme(b.dataset.v));
    on('[data-install]', async () => { const i = app.installer; app.installer = null; await i.prompt(); app.refresh(); });
    on('[data-addperson]', () => addPerson(app));
    on('[data-act="person"]', (b) => { const p = app.list.find((x) => x.id === b.dataset.id); app.sheet(ui.esc(p.name), V.person(p), null, () => editPerson(app, p.id)); });
    on('[data-lock]', () => app.lockNow());
    on('#lockAfter', (b) => app.phone.save({ lockAfter: b.value === 'day' ? 'day' : Number(b.value) }), 'change');
    on('#fingerOn', async (b) => {
      if (!b.checked) return app.phone.dropFinger();
      let ok = false, stopped = false;
      try { ok = await app.phone.canFinger() && await app.phone.addFinger(app.me?.name ?? ''); } catch { stopped = true; }
      b.checked = ok;
      if (!ok && !stopped) app.toast('Fingerprint unlock is not available on this phone');
    }, 'change');
    on('[data-pin]', () => changePin(app));
    on('[data-codeinfo]', () => app.sheet('Recovery Code', `<p class="sheet-sub">${V.CODE_HELP}</p>`));
    on('[data-rm]', (b) => removePhone(app, phonesOf(app).find((p) => p.id === b.dataset.rm)));
    on('[data-addphone]', () => addPhone(app));
    on('[data-newcode]', () => newCode(app));
    on('[data-export]', (b) => exportBackup(app, b));
    on('[data-restore]', () => m.querySelector('#bkFile').click());
    on('#bkFile', (b) => { const [file] = b.files; b.value = ''; if (file) restoreBackup(app, file); }, 'change');
  },
};

// Runs a button's work once at a time, with what went wrong shown in `err`
export const run = (app, btn, err, fn) => btn.addEventListener('click', async () => {
  btn.disabled = true; err.textContent = '';
  try { await fn(); } catch (e) { if (!['offline', 'look_again', 'maintenance', 'too_many_tries'].includes(e.code)) console.error(e); err.textContent = app.says(e); } finally { btn.disabled = false; }
});

function editPerson(app, id) {
  const p = app.list.find((x) => x.id === id);
  app.sheet(`Edit ${ui.esc(p.name)}`, V.editPerson(p, app.list, p.member === app.phone.me.member || (p.adult && p.login)), (body, close) => { keepButtons(app, body, { kind: 'person', id, name: p.name }); run(app, body.querySelector('[data-ok]'), body.querySelector('#pErr'), async () => {
    const n = V.readPerson(body, app.today());
    if (!n) return;
    const save = async () => { await app.people.edit(id, n); await app.load(); };
    if ((n.role === 'adult') !== p.adult) return changeRole(app, p, n.role, save);
    await save();
    close(); app.refresh(); said(app, 'Saved', () => app.people.edit(id, { name: p.name, birthday: p.birthday, color: p.color })); app.syncNow();
  }); });
}
function changeRole(app, p, role, save) {
  const kid = (m) => app.list.find((x) => x.member === m)?.adult === false;
  const opens = role === 'kid' ? V.accounts.sorted(app.accounts.filter((a) => a.owners.includes(p.member) && !a.owners.some(kid))).map((a) => a.name) : [];
  app.sheet('Change Role', V.changeRole(p, phonesOf(app).filter((x) => x.person.id === p.id).map((x) => x.name), opens), (body, close) => {
    body.querySelector('[data-cancel]').addEventListener('click', close);
    run(app, body.querySelector('[data-ok]'), body.querySelector('#roleErr'), async () => {
      await app.money.setRole(p.member, role);
      await save();
      close(); app.refresh(); app.toast('Saved'); app.syncNow();
    });
  });
}

function changePin(app) {
  app.sheet('Change PIN', V.changePin(), (body, close) => {
    const err = body.querySelector('#pinErr'), old = body.querySelector('#pinOld'), pin = body.querySelector('#pinNew');
    run(app, body.querySelector('[data-ok]'), err, async () => {
      if (!/^\d{6}$/.test(pin.value)) { err.textContent = 'New PIN must be 6 digits'; return; }
      try { await app.phone.changePin(old.value, pin.value); } catch (e) {
        if (!['PIN_WRONG', 'PIN_WAIT'].includes(e.code)) throw e;
        if (app.phone.pinState().blocked) return app.lockNow();
        const min = Math.ceil(app.phone.pinState().waitMs / 60000);
        err.textContent = min ? `Too many attempts. Try again in ${min} minute${min === 1 ? '' : 's'}.` : 'Incorrect PIN';
        return;
      }
      close(); app.toast('PIN changed');
    });
  });
}

function removePhone(app, p) {
  app.sheet('Remove phone', V.removePhone(p), (body, close) => {
    body.querySelector('[data-cancel]').addEventListener('click', close);
    run(app, body.querySelector('[data-ok]'), body.querySelector('#rmErr'), async () => {
      await app.family.remove(p.id);
      await app.load();
      close(); app.refresh(); app.toast(`${p.name} removed`); app.syncNow();
    });
  });
}

// Joining is open for ten minutes; the first phone that asks shows its digits here
function addPhone(app) {
  app.sheet('Add a phone', '', async (body, close) => {
    let until;
    try { ({ until } = await app.family.openAdding()); } catch (e) { body.innerHTML = `<p class="err center" role="alert">${app.says(e)}</p>`; return; }
    body.innerHTML = V.addPhoneWait(time(until));
    const look = async () => {
      if (!body.isConnected) return;
      const err = body.querySelector('#phErr');
      let w = null;
      try { w = await app.family.waiting(); err.textContent = ''; } catch (e) { err.textContent = app.says(e); }
      if (!body.isConnected) return;
      if (w) return approve(app, body, close, w);
      if (Date.now() > until) return close();
      setTimeout(look, 3000);
    };
    look();
  });
}
function approve(app, body, close, w) {
  body.innerHTML = V.addPhoneApprove(w.digits, app.list);
  const err = body.querySelector('#phErr');
  run(app, body.querySelector('[data-no]'), err, async () => { await app.family.decline(w); close(); app.toast('Phone declined'); });
  const yes = body.querySelector('[data-yes]');
  V.bindApprove(body, app.list, async (person, name) => {
    yes.disabled = true;
    try {
      await app.family.approve(w, person.member);
      await app.people.namePhone(person.member, w.id, name);
    } catch (e) { yes.disabled = false; err.textContent = e.code === 'not_found' ? 'The request has expired' : app.says(e); return; }
    await app.load();
    close(); app.refresh(); app.toast(`${name} added`); app.syncNow();
  });
}

// The old code works until Done, once the new one is on paper
function newCode(app) {
  const text = app.family.showCode(), groups = text.split(' '), date = app.today();
  app.sheet('New recovery code', V.newCode(groups, date), (body, close) => {
    body.querySelector('[data-print]').addEventListener('click', () => V.printCode(groups, date));
    run(app, body.querySelector('[data-done]'), body.querySelector('#cErr'), async () => {
      await app.family.useCode(text);
      await app.load();
      close(); app.refresh(); app.toast('New recovery code made');
    });
  });
}
