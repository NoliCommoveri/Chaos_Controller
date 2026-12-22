/* A phone before it's open: welcome, setting up the family, joining from a new phone, the recovery code, PIN,
   fingerprint, and the lock screen. No bottom navigation. The prototype moves on by itself where the app waits for
   the other phone; PIN 000000 counts as incorrect, any other opens. Reached from View as (New phone, Locked phone)
   and Lock Now. What each looks like: public/js/shared/views.js, shared with the app.
   Plan: docs/plan/09-keys-and-phones.md */
(() => {
  const CC = globalThis.CC;
  const V = CC.views;
  const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const newCode = () => Array.from({ length: 13 }, () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * 32)]).join(''));
  const digits = () => String(Math.floor(Math.random() * 1e6)).padStart(6, '0').replace(/(...)/, '$1 ');
  function addPerson(app, people, today, done) {
    app.sheet('Add a person', V.addPerson(people), (body, close) => body.querySelector('[data-ok]').addEventListener('click', () => {
      const n = V.readPerson(body, today);
      if (!n) return;
      people.push({ id: 'n' + Date.now(), name: n.name, birthday: n.birthday, color: n.color, login: false, ...(n.role === 'adult' ? { adult: true } : { age: n.birthday ? V.ageOn(n.birthday, today) : undefined }) });
      close(); done(); app.toast(`${n.name} added`);
    }));
  }
  CC.sample = { newCode, digits, addPerson }; // Settings uses them too

  let f = {}, timer;
  const go = (to) => { location.hash = to; };
  const later = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const bindPad = (m, app, full) => m.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    f.pin = k === 'del' ? (f.pin || '').slice(0, -1) : ((f.pin || '') + k).slice(0, 6);
    if (k !== 'del') f.err = '';
    if (f.pin.length === 6) { const pin = f.pin; f.pin = ''; full(pin); }
    if (m.isConnected && location.hash.startsWith('#start')) app.refresh();
  }));
  const count = () => (f.pin || '').length;

  const STEPS = {
    '': { title: '', enter: () => { f = {}; }, render: () => V.welcome() },
    setup: {
      title: 'Set Up the Family', back: 'start',
      render: () => V.setup(),
      bind(m, c) {
        m.querySelector('[data-next]').addEventListener('click', () => {
          const p = V.readPerson(m, c.data.today);
          if (!p) return;
          if (m.querySelector('#sCode').value.replace(/[\s-]/g, '').length !== 8) { m.querySelector('#pErr').textContent = 'Incorrect setup code'; return; }
          f = { kind: 'setup', people: [{ id: 'me', adult: true, ...p }] };
          go('start-pin');
        });
      },
    },
    join: {
      title: 'Join the Family', back: 'start',
      enter: () => { f = { kind: 'join' }; },
      render: () => V.join({ digits: f.digits }),
      bind(m, c) { later(f.digits ? 5000 : 3500, () => { if (location.hash !== '#start-join') return; if (f.digits) return go('start-pin'); f.digits = digits(); c.app.refresh(); }); },
    },
    recover: {
      title: 'Recovery Code', back: () => (f.kind === 'lock' ? 'start-lock' : 'start'),
      render: () => V.recover(true),
      bind(m) {
        const box = m.querySelector('#rCode');
        m.querySelector('[data-scan]').addEventListener('click', () => { box.value = newCode().join(' '); });
        m.querySelector('[data-next]').addEventListener('click', () => {
          if (box.value.replace(/[\s-]/g, '').length !== 52) { m.querySelector('#rErr').textContent = 'Incorrect recovery code'; return; }
          const locked = f.kind === 'lock';
          f = { kind: 'recover' };
          go(locked ? 'start-pin' : 'start-whose');
        });
      },
    },
    whose: {
      title: 'Whose Phone', back: 'start-recover',
      render: ({ data }) => V.whose(data.people.filter((p) => p.adult)),
      bind: (m) => m.querySelectorAll('[data-act="whose"]').forEach((b) => b.addEventListener('click', () => go('start-pin'))),
    },
    pin: {
      title: () => (f.first ? 'Confirm PIN' : 'Create a PIN'),
      enter: () => { f.pin = ''; f.first = ''; f.err = ''; },
      render: () => V.newPin(count(), f.err),
      bind(m, c) {
        bindPad(m, c.app, (pin) => {
          if (!f.first) f.first = pin;
          else if (pin !== f.first) { f.first = ''; f.err = 'PINs do not match'; } else return go('start-finger');
          c.app.render(true); // the heading changes
        });
      },
    },
    finger: {
      title: 'Fingerprint',
      render: () => V.finger(),
      bind(m) { m.querySelectorAll('[data-yes],[data-no]').forEach((b) => b.addEventListener('click', () => go(f.kind === 'setup' ? 'start-code' : 'home'))); },
    },
    code: {
      title: 'Recovery Code',
      right: () => V.codeInfo('data-info'),
      render: ({ data }) => V.code(f.code ||= newCode(), data.today),
      bind(m, c) {
        c.app.root.querySelector('[data-info]').onclick = () => c.app.sheet('Recovery Code', `<p class="sheet-sub">${V.CODE_HELP}</p>`);
        m.querySelector('[data-print]').addEventListener('click', () => V.printCode(f.code, c.data.today));
        m.querySelector('[data-next]').addEventListener('click', () => { c.data.recoveryMade = c.data.today; go('start-family'); });
      },
    },
    family: {
      title: 'Family Members',
      render: ({ data }) => V.family(f.people ||= [data.people[0]]),
      bind(m, c) {
        m.querySelector('[data-add]').addEventListener('click', () => addPerson(c.app, f.people, c.data.today, c.app.refresh));
        m.querySelector('[data-done]').addEventListener('click', () => go('home'));
      },
    },
    lock: {
      title: '',
      enter: () => { f = { kind: 'lock', tries: 0 }; },
      render: ({ v }) => V.lock({ person: v.viewer, n: count(), err: f.err, finger: true, adult: v.adult, blocked: f.tries >= 10 }),
      bind(m, c) {
        bindPad(m, c.app, (pin) => {
          if (pin !== '000000') return go('home');
          f.err = V.triesLeft(++f.tries);
        });
        m.querySelector('[data-finger]').addEventListener('click', () => go('home'));
        m.querySelector('[data-forgot]')?.addEventListener('click', () => c.app.sheet('Forgot PIN', V.forgot(c.v.adult)));
      },
    },
  };

  const step = (c) => STEPS[c.arg] || STEPS[''];
  const val = (x, c) => (typeof x === 'function' ? x(c) : x);
  CC.pages.start = {
    bare: true,
    args: Object.keys(STEPS).filter(Boolean),
    title: (c) => val(step(c).title, c),
    back: (c) => val(step(c).back, c),
    right: (c) => step(c).right?.(c) || '<span></span>',
    enter: (c) => { clearTimeout(timer); step(c).enter?.(c); },
    render: (c) => `<div class="start">${step(c).render(c)}</div>`,
    bind: (m, c) => step(c).bind?.(m, c),
  };
})();
