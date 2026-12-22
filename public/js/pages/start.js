// A phone before it's open: welcome, setting up the family, joining, the recovery code, PIN, fingerprint, and
// the lock screen. What each looks like is js/shared/views.js; the work is core/family.js and core/phone.js.
// Plan: docs/plan/09-keys-and-phones.md
import { addPerson } from './people-forms.js';
import { canScan, scan } from './scan.js';

const { ui, views: V } = globalThis.CC;
const ASK_EVERY = 5000, CHECK_EVERY = 3000;
// The way in: kind is setup, join, restore (a new phone from the code) or forgot (a new PIN on this phone)
let f = {};
let timer, resumed = false;
const stop = () => clearTimeout(timer);
const later = (ms, fn) => { stop(); timer = setTimeout(fn, ms); };
const at = (arg) => location.hash === '#start-' + arg;
const codes = (text) => text.split(' ');

// ---------- PIN pad ----------
const bindPad = (m, app, full) => m.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
  if (f.busy) return;
  const k = b.dataset.k;
  f.pin = k === 'del' ? (f.pin || '').slice(0, -1) : (f.pin || '') + k;
  if (k !== 'del') f.err = '';
  app.refresh();
  if (f.pin.length < 6) return;
  const pin = f.pin;
  f.busy = true;
  setTimeout(async () => { try { await full(pin); } finally { f.pin = ''; f.busy = false; if (at('pin') || at('lock')) app.refresh(); } }, 30); // the sixth dot shows first
}));
const count = () => (f.pin || '').length;

// PIN chosen: this phone becomes the family's
async function finish(app, pin) {
  try {
    if (f.kind === 'setup') {
      f.made ??= await app.family.make();
      const tried = f.tried; f.tried = true;
      await app.family.setUp(pin, f.made, f.code, tried);
      f.addMe = f.profile;
    } else if (f.kind === 'join') await app.family.finishJoin(pin, f.ready);
    else if (f.kind === 'restore') await app.family.restore(pin, f.found, f.member);
    else await app.phone.newPin(pin, f.found.rings);
  } catch (e) {
    if (f.kind === 'setup' && ['wrong_code', 'already_set_up'].includes(e.code)) { f.setupErr = e.code === 'wrong_code' ? 'Incorrect setup code' : 'The family is already set up'; f.tried = false; return app.go('start-setup'); }
    if (e.code === 'offline' || e.code === 'maintenance') { f.first = ''; f.err = app.says(e); return app.refresh(); }
    if (!['too_many_tries', 'look_again', 'signed_out', 'not_found'].includes(e.code)) console.error(e);
    f.first = ''; f.err = app.says(e); return app.refresh();
  }
  const next = await app.phone.canFinger().catch(() => false);
  if (f.addMe) {
    await app.store.start();
    await app.family.refresh().catch(() => {});
    await app.people.addMe(app.phone.me.member, f.addMe);
  }
  const after = f.kind === 'setup' ? 'start-code' : 'home';
  f = { after };
  await app.opened(next ? 'start-finger' : after);
}

const STEPS = {
  '': {
    title: '', render: () => V.welcome(),
    // The app was closed while it waited to be approved: back to waiting, once
    enter: ({ app }) => { f = {}; if (resumed) return; resumed = true; app.family.joining().then((j) => { if (j && location.hash.replace('#', '') === 'start') app.go('start-join'); }); },
  },
  setup: {
    title: 'Set Up the Family', back: 'start',
    render: () => V.setup(f.profile, f.code),
    bind(m, { app }) {
      if (f.setupErr) { m.querySelector('#pErr').textContent = f.setupErr; f.setupErr = ''; }
      m.querySelector('[data-next]').addEventListener('click', () => {
        const p = V.readPerson(m, app.today()), code = m.querySelector('#sCode').value.trim();
        if (!p) return;
        if (code.replace(/[\s-]/g, '').length !== 8) { m.querySelector('#pErr').textContent = 'Incorrect setup code'; return; }
        f = { kind: 'setup', profile: { name: p.name, birthday: p.birthday, color: p.color }, code, made: f.made };
        app.go('start-pin');
      });
    },
  },
  join: {
    title: 'Join the Family', back: 'start',
    enter: ({ app }) => { f = { kind: 'join' }; ask(app); },
    render: () => V.join(f),
    bind(m, { app }) {
      m.querySelector('[data-cancel]').addEventListener('click', async (e) => { e.preventDefault(); stop(); await app.family.cancelJoin(); app.go('start'); });
      m.querySelector('[data-again]')?.addEventListener('click', () => { f = { kind: 'join' }; app.refresh(); ask(app); });
    },
  },
  recover: {
    title: 'Recovery Code', back: ({ app }) => (app.phone.me ? 'start-lock' : 'start'),
    render: () => V.recover(canScan()),
    bind(m, { app }) {
      const box = m.querySelector('#rCode'), err = m.querySelector('#rErr'), next = m.querySelector('[data-next]');
      m.querySelector('[data-scan]')?.addEventListener('click', () => scan(app, (text) => { box.value = text.replace(/(.{4})(?=.)/g, '$1 '); }));
      next.addEventListener('click', async () => {
        err.textContent = ''; next.disabled = true;
        try {
          const found = await app.family.findCode(box.value);
          if (app.phone.me && found.familyId !== app.phone.me.familyId) throw Object.assign(new Error('wrong_code'), { code: 'wrong_code' });
          f = { kind: app.phone.me ? 'forgot' : 'restore', found };
          app.go(app.phone.me ? 'start-pin' : 'start-whose');
        } catch (e) { next.disabled = false; err.textContent = e.code === 'wrong_code' ? 'Incorrect recovery code' : app.says(e); }
      });
    },
  },
  whose: {
    title: 'Whose Phone', back: 'start-recover',
    render: () => V.whose(adults()),
    bind: (m, { app }) => m.querySelectorAll('[data-act="whose"]').forEach((b) => b.addEventListener('click', () => { f.member = f.found.people.find((p) => p.id === b.dataset.id).member; app.go('start-pin'); })),
  },
  pin: {
    title: () => (f.first ? 'Confirm PIN' : 'Create a PIN'),
    enter: ({ app }) => { if (!f.kind) return app.go(app.phone.me ? 'start-lock' : 'start'); Object.assign(f, { pin: '', first: '', err: '' }); },
    render: () => V.newPin(count(), f.err),
    bind: (m, { app }) => bindPad(m, app, async (pin) => {
      if (!f.first) f.first = pin;
      else if (pin !== f.first) { f.first = ''; f.err = 'PINs do not match'; } else await finish(app, pin);
    }),
  },
  finger: {
    title: 'Fingerprint',
    render: () => V.finger(),
    bind(m, { app }) {
      const on = () => app.go(f.after ?? 'home');
      m.querySelector('[data-no]').addEventListener('click', on);
      m.querySelector('[data-yes]').addEventListener('click', async () => {
        let ok;
        try { ok = await app.phone.addFinger(app.me?.name ?? ''); } catch { return; } // canceled: still here to try again or skip
        on();
        if (!ok) app.toast('Fingerprint unlock is not available on this phone');
      });
    },
  },
  code: {
    title: 'Recovery Code',
    right: () => V.codeInfo('data-info'),
    enter: ({ app }) => { f.sheet = null; app.phone.sheet().then((t) => { if (!t) return app.go('home'); f.sheet = codes(t); app.refresh(); }); },
    render: ({ app }) => (f.sheet ? V.code(f.sheet, app.today()) : ''),
    bind(m, { app }) {
      app.root.querySelector('[data-info]').onclick = () => app.sheet('Recovery Code', `<p class="sheet-sub">${V.CODE_HELP}</p>`);
      m.querySelector('[data-print]')?.addEventListener('click', () => V.printCode(f.sheet, app.today()));
      m.querySelector('[data-next]')?.addEventListener('click', async () => { await app.phone.dropSheet(); app.go('start-family'); });
    },
  },
  family: {
    title: 'Family Members',
    render: ({ app }) => V.family(app.list),
    bind(m, { app }) {
      m.querySelector('[data-add]').addEventListener('click', () => addPerson(app));
      m.querySelector('[data-done]').addEventListener('click', () => app.go('home'));
    },
  },
  lock: {
    title: '',
    enter: () => { f = { kind: 'lock' }; },
    render({ app, adult }) {
      const s = app.phone.pinState();
      return V.lock({ person: app.phone.who() ?? { name: ' ', color: 'p6' }, n: count(), err: f.err, finger: app.phone.hasFinger(), adult, blocked: s.blocked });
    },
    bind(m, { app, adult }) {
      bindPad(m, app, async (pin) => {
        try { await app.phone.unlockPin(pin); } catch {
          const s = app.phone.pinState(), min = Math.ceil(s.waitMs / 60000);
          f.err = min ? `Too many attempts. Try again in ${min} minute${min === 1 ? '' : 's'}.` : 'Incorrect PIN';
          return;
        }
        await app.opened('home');
      });
      m.querySelector('[data-finger]')?.addEventListener('click', async () => {
        try { await app.phone.unlockFinger(); } catch { return; } // canceled: the PIN is still there
        await app.opened('home');
      });
      m.querySelector('[data-forgot]')?.addEventListener('click', () => app.sheet('Forgot PIN', V.forgot(adult)));
    },
  },
};
const adults = () => f.found?.people.filter((p) => f.found.members.some((x) => x.id === p.member && x.role === 'adult')) ?? [];

// ---------- the new phone, waiting ----------
// Asks until an adult taps Add a phone, then shows the digits and waits for the approval.
async function ask(app) {
  try { f.digits = await app.family.ask(); f.err = ''; } catch (e) {
    if (!at('join')) return;
    const err = e.code === 'not_adding' ? '' : e.code === 'not_set_up' ? 'The family is not set up' : app.says(e);
    if (err !== (f.err ?? '')) { f.err = err; app.refresh(); }
    return later(ASK_EVERY, () => ask(app));
  }
  if (!at('join')) return;
  app.refresh();
  check(app);
}
async function check(app) {
  try {
    const ready = await app.family.approved();
    if (!at('join')) return;
    if (ready) { f.ready = ready; return app.go('start-pin'); }
    if (f.err) { f.err = ''; app.refresh(); }
  } catch (e) {
    if (!at('join')) return;
    if (e.code === 'signed_out' || e.code === 'removed') { await app.family.cancelJoin(); f = { kind: 'join', ended: true }; return app.refresh(); }
    if (f.err !== app.says(e)) { f.err = app.says(e); app.refresh(); }
  }
  later(CHECK_EVERY, () => check(app));
}

const step = (c) => STEPS[c.arg] ?? STEPS[''];
const val = (x, c) => (typeof x === 'function' ? x(c) : x);
export const start = {
  bare: true,
  title: (c) => val(step(c).title, c),
  back: (c) => val(step(c).back, c),
  right: (c) => step(c).right?.(c),
  enter: (c) => { stop(); step(c).enter?.(c); },
  leave: stop,
  render: (c) => `<div class="start">${step(c).render(c)}</div>`,
  bind: (m, c) => step(c).bind?.(m, c),
};
