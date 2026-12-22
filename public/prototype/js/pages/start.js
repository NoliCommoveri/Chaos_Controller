/* A phone before it's open: welcome, setting up the family, joining from a new phone, the recovery code, PIN,
   fingerprint, and the lock screen. No bottom navigation. The prototype moves on by itself where the app waits for
   the other phone; PIN 000000 counts as incorrect, any other opens. Reached from View as (New phone, Locked phone)
   and Lock Now. Also here: the recovery code card and its printed page, used by Settings.
   Plan: docs/plan/09-keys-and-phones.md */
(() => {
  const CC = globalThis.CC;
  const { ui } = CC;
  const SITE = 'chaos.immotus.app';
  const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const COLORS = ['p6', 'p1', 'p4', 'p2', 'p3', 'p5'];

  // ---------- shared with Settings ----------
  const newCode = () => Array.from({ length: 13 }, () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * 32)]).join(''));
  const digits = () => String(Math.floor(Math.random() * 1e6)).padStart(6, '0').replace(/(...)/, '$1 ');
  function qr(text, label) {
    const q = globalThis.qrcode(0, 'M');
    q.addData(text); q.make();
    const n = q.getModuleCount(), size = n + 8;
    let d = '';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k + 4} ${r + 4}h1v1h-1z`;
    return `<svg class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#160a33"/></svg>`;
  }
  const codeCard = (groups) => `<div class="codegrid">${groups.map((g) => `<span>${g}</span>`).join('')}</div>${qr(groups.join(''), 'Recovery code as a QR code')}`;
  function printCode(groups, date) {
    document.getElementById('printsheet')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<section id="printsheet"><h1>Carson Chaos Controller</h1><h2>Recovery Code</h2>${codeCard(groups)}<p>Made ${ui.dateY(date)}</p></section>`);
    window.print();
  }
  const ageOn = (birthday, today) => { const [y, m, d] = birthday.split('-').map(Number), [Y, M, D] = today.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };
  // Name, birthday and color; Role only when adding. A color someone has shows their initial; picking it swaps the two.
  function personFields(p, people, adding) {
    const has = (k) => people.find((x) => x.color === k && x !== p);
    const free = COLORS.filter((k) => !has(k)), cur = p.color || free[0] || COLORS[0];
    return `<label class="field"><span>Name</span><input id="pName" autocomplete="off" value="${ui.esc(p.name || '')}"></label>
      <label class="field"><span>Birthday</span><input id="pBirthday" type="date" value="${p.birthday || ''}"></label>
      ${adding ? '<label class="field"><span>Role</span><select id="pRole"><option value="kid">Kid</option><option value="adult">Adult</option></select></label>' : ''}
      <fieldset class="field swatches"><legend>Color</legend>${COLORS.map((k) => { const o = has(k); return `<label><input type="radio" name="pColor" value="${k}"${k === cur ? ' checked' : ''}${adding && o && free.length ? ' disabled' : ''}><span class="av${k === 'p6' ? ' silver' : ''}" style="background:${ui.fill({ color: k })};color:var(--${k})"><span>${o ? ui.esc(o.name[0]) : ''}</span></span></label>`; }).join('')}</fieldset>
      <p class="err" role="alert" id="pErr"></p>`;
  }
  // What was typed, or null with the error shown
  function readPerson(body, today) {
    const name = body.querySelector('#pName').value.trim(), birthday = body.querySelector('#pBirthday').value, role = body.querySelector('#pRole')?.value;
    const err = !name ? 'Name is required' : birthday > today ? 'Birthday is in the future' : '';
    body.querySelector('#pErr').textContent = err;
    return err ? null : { name, birthday, role, color: body.querySelector('[name=pColor]:checked').value };
  }
  const describe = (p) => (p.adult ? 'Adult' : ['Kid', p.age].filter((x) => x !== undefined && x !== '').join(' · '));
  function addPerson(app, people, today, done) {
    app.sheet('Add a person', `${personFields({}, people, true)}<button class="btn p w tap" type="button" data-ok>Add</button>`, (body, close) => body.querySelector('[data-ok]').addEventListener('click', () => {
      const n = readPerson(body, today);
      if (!n) return;
      people.push({ id: 'n' + Date.now(), name: n.name, birthday: n.birthday, color: n.color, login: false, ...(n.role === 'adult' ? { adult: true } : { age: n.birthday ? ageOn(n.birthday, today) : undefined }) });
      close(); done(); app.toast(`${n.name} added`);
    }));
  }
  CC.start_ = { SITE, newCode, digits, qr, codeCard, printCode, personFields, readPerson, describe, addPerson, ageOn };

  // ---------- the flow ----------
  let f = {};
  const go = (to) => { location.hash = to; };
  let timer;
  const later = (ms, fn) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const waiting = (label) => `<div class="waiting" role="status"><i aria-hidden="true"></i>${label}</div>`;
  const emblem = (icon) => `<div class="emblem">${ui.ic(icon)}</div>`;

  function pad(finger) {
    const key = (k) => `<button class="key tap" type="button" id="k${k}" data-k="${k}">${k}</button>`;
    return `<div class="dots" role="img" aria-label="${(f.pin || '').length} of 6 digits entered">${Array.from({ length: 6 }, (_, i) => `<i${i < (f.pin || '').length ? ' class="on"' : ''}></i>`).join('')}</div>
      <p class="err center" role="alert">${f.err || ''}</p>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}
        ${finger ? `<button class="key plain tap" type="button" data-finger aria-label="Fingerprint">${ui.ic('finger')}</button>` : '<span></span>'}${key(0)}
        <button class="key plain tap" type="button" id="kdel" data-k="del" aria-label="Delete">${ui.ic('back')}</button></div>`;
  }
  const bindPad = (m, app, full) => m.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    f.pin = k === 'del' ? (f.pin || '').slice(0, -1) : ((f.pin || '') + k).slice(0, 6);
    if (k !== 'del') f.err = '';
    if (f.pin.length === 6) { const pin = f.pin; f.pin = ''; full(pin); }
    if (m.isConnected && location.hash.startsWith('#start')) app.refresh();
  }));

  const STEPS = {
    '': {
      title: '',
      render: () => `<div class="welcome">${CC.house}<h2>Carson<br>Chaos Controller</h2></div>
        <div class="stackb"><a class="btn p w tap" href="#start-join">Join the family</a>
        <a class="btn s w tap" href="#start-recover">Use recovery code</a>
        <a class="btn s w tap" href="#start-setup">Set up the family</a></div>`,
      enter: () => { f = {}; },
    },
    setup: {
      title: 'Set Up the Family', back: 'start',
      render: () => `<div class="card pad formc"><label class="field"><span>Setup code</span><input id="sCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9"></label></div>
        ${ui.sec('Your Profile')}<div class="card pad formc">${personFields({}, [], false)}</div>
        <button class="btn p w tap" type="button" data-next>Continue</button>`,
      bind(m, c) {
        m.querySelector('[data-next]').addEventListener('click', () => {
          const p = readPerson(m, c.data.today);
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
      render: () => (f.digits
        ? `${emblem('phone')}<div class="card pad vcode"><span class="muted">Verification code</span><b>${f.digits}</b></div>${waiting('Waiting for approval')}`
        : `${emblem('phone')}<div class="card pad"><dl class="kv path flat"><div><dt>On an adult's phone</dt><dd>Settings › Security &amp; Privacy › Add a phone</dd></div></dl></div>${waiting('Waiting for an adult')}`)
        + '<a class="btn s w tap" href="#start">Cancel</a>',
      bind(m, c) { later(f.digits ? 5000 : 3500, () => { if (location.hash !== '#start-join') return; if (f.digits) return go('start-pin'); f.digits = digits(); c.app.refresh(); }); },
    },
    recover: {
      title: 'Recovery Code', back: () => (f.kind === 'lock' ? 'start-lock' : 'start'),
      render: () => `${emblem('key')}<label class="field"><span>Recovery code</span><textarea id="rCode" rows="4" autocomplete="off" autocapitalize="characters" spellcheck="false"></textarea></label>
        <p class="err" role="alert" id="rErr"></p>
        <button class="btn s w tap" type="button" data-scan>Scan QR code</button>
        <button class="btn p w tap" type="button" data-next>Continue</button>`,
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
      render: ({ data }) => `<div class="rows">${data.people.filter((p) => p.adult).map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), href: '#start-pin' })).join('')}</div>`,
    },
    pin: {
      title: () => (f.first ? 'Confirm PIN' : 'Create a PIN'),
      enter: () => { f.pin = ''; f.first = ''; f.err = ''; },
      render: () => emblem('lock') + pad(),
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
      render: () => `${emblem('finger')}<div class="stackb"><button class="btn p w tap" type="button" data-yes>Turn on fingerprint</button><button class="btn s w tap" type="button" data-no>Not now</button></div>`,
      bind(m) { m.querySelectorAll('[data-yes],[data-no]').forEach((b) => b.addEventListener('click', () => go(f.kind === 'setup' ? 'start-code' : 'home'))); },
    },
    code: {
      title: 'Recovery Code',
      right: () => '<button class="info tap" type="button" data-info aria-label="About the recovery code">i</button>',
      render: ({ data }) => { f.code ||= newCode(); return `<div class="card pad codecard">${codeCard(f.code)}<span class="muted">Made ${ui.dateY(data.today)}</span></div>
        <button class="btn s w tap" type="button" data-print>Print</button>
        <button class="btn p w tap" type="button" data-next>Printed or written down</button>`; },
      bind(m, c) {
        c.app.root.querySelector('[data-info]').onclick = () => c.app.sheet('Recovery Code', `<p class="sheet-sub">${CC.start_.CODE_HELP}</p>`);
        m.querySelector('[data-print]').addEventListener('click', () => printCode(f.code, c.data.today));
        m.querySelector('[data-next]').addEventListener('click', () => { c.data.recoveryMade = c.data.today; go('start-family'); });
      },
    },
    family: {
      title: 'Family Members',
      render: ({ data }) => { f.people ||= [data.people[0]]; return `<div class="rows">${f.people.map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), sub: describe(p) })).join('')}</div>
        <button class="btn s w tap" type="button" data-add>${ui.ic('plus')}Add a person</button>
        <button class="btn p w tap" type="button" data-done>Done</button>`; },
      bind(m, c) {
        m.querySelector('[data-add]').addEventListener('click', () => addPerson(c.app, f.people, c.data.today, c.app.refresh));
        m.querySelector('[data-done]').addEventListener('click', () => go('home'));
      },
    },
    lock: {
      title: '',
      enter: () => { f = { kind: 'lock', tries: 0 }; },
      render({ v }) {
        const who = `<div class="lockwho">${ui.av(v.viewer, 'big')}<h2>${ui.esc(v.viewer.name)}</h2></div>`;
        return f.tries >= 10
          ? `${who}<p class="err center" role="alert">Too many attempts</p><div class="stackb"><button class="btn p w tap" type="button" data-finger>${ui.ic('finger')}Fingerprint</button>${v.adult ? '<a class="btn s w tap" href="#start-recover">Use recovery code</a>' : ''}</div>`
          : `${who}${pad(true)}<button class="btn g w tap" type="button" data-forgot>Forgot PIN</button>`;
      },
      bind(m, c) {
        bindPad(m, c.app, (pin) => {
          if (pin !== '000000') return go('home');
          f.tries++;
          const wait = 2 ** (f.tries - 5);
          f.err = f.tries < 5 ? 'Incorrect PIN' : `Too many attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.`;
        });
        m.querySelector('[data-finger]').addEventListener('click', () => go('home'));
        m.querySelector('[data-forgot]')?.addEventListener('click', () => c.app.sheet('Forgot PIN', c.v.adult
          ? '<a class="btn p w tap" href="#start-recover">Use recovery code</a>'
          : `<p class="sheet-sub">${CC.start_.FORGOT_KID}</p>`));
      },
    },
  };
  // Help behind ⓘ and the kids' Forgot PIN
  CC.start_.CODE_HELP = 'Restores the family’s records on a new phone if every adult’s phone is lost. Anyone who holds this code can read everything.';
  CC.start_.FORGOT_KID = 'An adult removes this phone under Security & Privacy, then adds it again.'.replace('&', '&amp;');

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
