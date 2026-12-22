/* What the setup, joining, PIN, lock, phones, people and Settings screens look like, shared by the app and the
   prototype so their words, order and marks can't differ. Only markup: each side binds the taps itself.
   Plan: docs/plan/09-keys-and-phones.md, docs/design/README.md */
(() => {
  const CC = (globalThis.CC ||= {});
  const { ui } = CC;
  const COLORS = ['p6', 'p1', 'p4', 'p2', 'p3', 'p5'];
  const V = (CC.views = {});

  V.SITE = 'chaos.immotus.app';
  V.CODE_HELP = 'Restores the family’s records on a new phone if every adult’s phone is lost. Anyone who holds this code can read everything.';
  V.FORGOT_KID = 'An adult removes this phone under Security &amp; Privacy, then adds it again.';
  V.LOCK_AFTER = [[5, '5 minutes'], [30, '30 minutes'], [60, '1 hour'], [240, '4 hours'], ['day', 'End of the day']];
  // Beside this file, so it's found from the app, /prototype/ and the claude.ai copy alike
  const ICON = new URL('../../icons/icon-512.png', globalThis.document?.currentScript?.src || 'http://localhost/js/shared/').href;
  V.house = `<svg viewBox="0 0 120 105" aria-hidden="true"><path d="M20 52 60 18l40 34v42a5 5 0 0 1-5 5H25a5 5 0 0 1-5-5z" fill="url(#g-violet)"/><path d="M60 18l40 34v42a5 5 0 0 1-5 5H60z" fill="#2a0a7a" opacity=".3"/><path d="M12 55 60 12l48 43" stroke="url(#g-blue)" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 52c-5-8-18-6-18 5 0 9 18 18 18 18s18-9 18-18c0-11-13-13-18-5z" fill="url(#g-pink)"/><circle cx="51" cy="56" r="3" fill="#fff" opacity=".6"/><path d="M24 54 60 24l14 12c-18-6-35 4-50 18z" fill="url(#g-shine)" opacity=".45"/></svg>`;
  const btn = (kind, attrs, label) => `<button class="btn ${kind} w tap" type="button" ${attrs}>${label}</button>`;
  const waiting = (label) => `<div class="waiting" role="status"><i aria-hidden="true"></i>${label}</div>`;
  const emblem = (icon) => `<div class="emblem">${ui.ic(icon)}</div>`;
  const infoBtn = (attr, label) => `<button class="info tap" type="button" ${attr} aria-label="${label}">i</button>`;
  V.codeInfo = (attr) => infoBtn(attr, 'About the recovery code');

  // ---------- QR codes and the recovery code ----------
  V.qr = (text, label) => {
    const q = globalThis.qrcode(0, 'M');
    q.addData(text); q.make();
    const n = q.getModuleCount(), size = n + 8;
    let d = '';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k + 4} ${r + 4}h1v1h-1z`;
    return `<svg class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#160a33"/></svg>`;
  };
  V.codeCard = (groups) => `<div class="codegrid">${groups.map((g) => `<span>${g}</span>`).join('')}</div>${V.qr(groups.join(''), 'Recovery code as a QR code')}`;
  V.printCode = (groups, date) => {
    document.getElementById('printsheet')?.remove();
    document.body.insertAdjacentHTML('beforeend', `<section id="printsheet"><h1>Carson Chaos Controller</h1><h2>Recovery Code</h2>${V.codeCard(groups)}<p>Made ${ui.dateY(date)}</p></section>`);
    window.print();
  };

  // ---------- people ----------
  V.ageOn = (birthday, today) => { const [y, m, d] = birthday.split('-').map(Number), [Y, M, D] = today.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };
  V.describe = (p) => (p.adult ? 'Adult' : ['Kid', p.age].filter((x) => x !== undefined && x !== '').join(' · '));
  // Name, birthday, role and color. `role`: 'open' to pick one, 'fixed' to show it only, left out at setup. A color someone has shows their initial; picking it swaps the two.
  V.personFields = (p, people, adding, role = adding && 'open') => {
    const has = (k) => people.find((x) => x.color === k && x !== p);
    const free = COLORS.filter((k) => !has(k)), cur = p.color || free[0] || COLORS[0];
    return `<label class="field"><span>Name</span><input id="pName" autocomplete="off" value="${ui.esc(p.name || '')}"></label>
      <label class="field"><span>Birthday</span><input id="pBirthday" type="date" value="${p.birthday || ''}"></label>
      ${role ? `<label class="field"><span>Role</span><select id="pRole"${role === 'fixed' ? ' disabled' : ''}>${[['kid', 'Kid'], ['adult', 'Adult']].map(([k, l]) => `<option value="${k}"${(k === 'adult') === !!p.adult ? ' selected' : ''}>${l}</option>`).join('')}</select></label>` : ''}
      <fieldset class="field swatches"><legend>Color</legend>${COLORS.map((k) => { const o = has(k); return `<label><input type="radio" name="pColor" value="${k}"${k === cur ? ' checked' : ''}${adding && o && free.length ? ' disabled' : ''}><span class="av${k === 'p6' ? ' silver' : ''}" style="background:${ui.fill({ color: k })};color:var(--${k})"><span>${o ? ui.esc(o.name[0]) : ''}</span></span></label>`; }).join('')}</fieldset>
      <p class="err" role="alert" id="pErr"></p>`;
  };
  // What was typed, or null with the error shown
  V.readPerson = (body, today) => {
    const name = body.querySelector('#pName').value.trim(), birthday = body.querySelector('#pBirthday').value, role = body.querySelector('#pRole')?.value;
    const err = !name ? 'Name is required' : birthday > today ? 'Birthday is in the future' : '';
    body.querySelector('#pErr').textContent = err;
    return err ? null : { name, birthday, role, color: body.querySelector('[name=pColor]:checked').value };
  };
  V.addPerson = (people) => `${V.personFields({}, people, true)}${btn('p', 'data-ok', 'Add')}`;
  V.person = (p) => `<div class="dhead">${ui.av(p, 'big')}<span class="t"><b>${ui.esc(p.name)}</b><span class="muted">${V.describe(p)}</span></span></div>
    ${p.birthday ? `<div class="card pad"><dl class="kv"><div><dt>Birthday</dt><dd>${ui.dateY(p.birthday)}</dd></div></dl></div>` : ''}`;
  // Nobody changes their own role, and an adult becomes a kid only once their phones are removed
  V.editPerson = (p, people, fixed) => `${V.personFields(p, people, false, fixed ? 'fixed' : 'open')}${btn('p', 'data-ok', 'Save')}`;
  // phones: the names of the phones the person has; accounts: of an adult's accounts the kids will see
  V.changeRole = (p, phones, accounts = []) => `<div class="dhead">${ui.av(p)}<span class="t"><b>${ui.esc(p.name)}</b><span class="muted">${p.adult ? 'Adult → Kid' : 'Kid → Adult'}</span></span></div>
    <dl class="kv flat"><div><dt>Finances</dt><dd>${p.adult ? 'Kids’ access' : 'Full access'}</dd></div>${phones.length ? `<div><dt>${phones.length === 1 ? 'Phone' : 'Phones'}</dt><dd>${phones.map(ui.esc).join('<br>')}</dd></div>` : ''}${accounts.length ? `<div><dt>Visible to kids</dt><dd>${accounts.map(ui.esc).join('<br>')}</dd></div>` : ''}</dl>
    <p class="err" role="alert" id="roleErr"></p>
    <div class="btns"><button class="btn s tap" type="button" data-cancel>Cancel</button><button class="btn p tap" type="button" data-ok>Change</button></div>`;
  V.members = (people, adult) => `<div class="rows">${people.map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), sub: V.describe(p) + (p.adult || p.login ? '' : ' · No login'), ...(adult ? { act: 'person', attrs: `data-id="${p.id}"` } : {}) })).join('')}</div>
    ${adult ? btn('p', 'data-addperson', `${ui.ic('plus')}Add a person`) : ''}`;

  // ---------- before a phone is open ----------
  V.welcome = () => `<div class="welcome"><img src="${ICON}" alt="" width="512" height="512"><h2>Carson<br>Chaos Controller</h2></div>
    <div class="stackb"><a class="btn p w tap" href="#start-join">Join the family</a>
    <a class="btn s w tap" href="#start-recover">Use recovery code</a>
    <a class="btn s w tap" href="#start-setup">Set up the family</a></div>`;
  V.setup = (p = {}, code = '') => `<div class="card pad formc"><label class="field"><span>Setup code</span><input id="sCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="9" value="${ui.esc(code)}"></label></div>
    ${ui.sec('Your Profile')}<div class="card pad formc">${V.personFields(p, [], false)}</div>
    ${btn('p', 'data-next', 'Continue')}`;
  // digits: once the phone has asked; ended: the request was declined or ran out
  V.join = ({ digits, ended, err }) => `${emblem('phone')}${digits
    ? `<div class="card pad vcode"><span class="muted">Verification code</span><b>${digits}</b></div>${waiting('Waiting for approval')}`
    : ended ? `<p class="err center" role="alert">Not approved</p>${btn('p', 'data-again', 'Try again')}`
      : `<div class="card pad"><dl class="kv path flat"><div><dt>On an adult's phone</dt><dd>Settings › Security &amp; Privacy › Add a phone</dd></div></dl></div>${waiting('Waiting for an adult')}`}
    ${err ? `<p class="err center" role="alert">${err}</p>` : ''}<a class="btn s w tap" data-cancel href="#start">Cancel</a>`;
  V.recover = (scan) => `${emblem('key')}<label class="field"><span>Recovery code</span><textarea id="rCode" rows="4" autocomplete="off" autocapitalize="characters" spellcheck="false"></textarea></label>
    <p class="err" role="alert" id="rErr"></p>${scan ? btn('s', 'data-scan', 'Scan QR code') : ''}${btn('p', 'data-next', 'Continue')}`;
  V.whose = (adults) => `<div class="rows">${adults.map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), act: 'whose', attrs: `data-id="${p.id}"` })).join('')}</div>`;
  V.pad = (n, err, finger) => {
    const key = (k) => `<button class="key tap" type="button" id="k${k}" data-k="${k}">${k}</button>`;
    return `<div class="dots" role="img" aria-label="${n} of 6 digits entered">${Array.from({ length: 6 }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</div>
      <p class="err center" role="alert">${err || ''}</p>
      <div class="keypad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(key).join('')}
        ${finger ? `<button class="key plain tap" type="button" data-finger aria-label="Fingerprint">${ui.ic('finger')}</button>` : '<span></span>'}${key(0)}
        <button class="key plain tap" type="button" id="kdel" data-k="del" aria-label="Delete">${ui.ic('back')}</button></div>`;
  };
  V.newPin = (n, err) => emblem('lock') + V.pad(n, err);
  V.finger = () => `${emblem('finger')}<div class="stackb">${btn('p', 'data-yes', 'Turn on fingerprint')}${btn('s', 'data-no', 'Not now')}</div>`;
  V.code = (groups, date) => `<div class="card pad codecard">${V.codeCard(groups)}<span class="muted">Made ${ui.dateY(date)}</span></div>
    ${btn('s', 'data-print', 'Print')}${btn('p', 'data-next', 'Printed or written down')}`;
  V.family = (people) => `<div class="rows">${people.map((p) => ui.row({ lead: ui.av(p), title: ui.esc(p.name), sub: V.describe(p) })).join('')}</div>
    ${btn('s', 'data-add', `${ui.ic('plus')}Add a person`)}${btn('p', 'data-done', 'Done')}`;
  V.lock = ({ person, n, err, finger, adult, blocked }) => {
    const who = `<div class="lockwho">${ui.av(person, 'big')}<h2>${ui.esc(person.name)}</h2></div>`;
    if (!blocked) return `${who}${V.pad(n, err, finger)}<button class="btn g w tap" type="button" data-forgot>Forgot PIN</button>`;
    return `${who}<p class="err center" role="alert">Too many attempts</p><div class="stackb">${finger ? btn('p', 'data-finger', `${ui.ic('finger')}Fingerprint`) : ''}${adult ? '<a class="btn s w tap" href="#start-recover">Use recovery code</a>' : finger ? '' : `<p class="sheet-sub">${V.FORGOT_KID}</p>`}</div>`;
  };
  V.forgot = (adult) => (adult ? '<a class="btn p w tap" href="#start-recover">Use recovery code</a>' : `<p class="sheet-sub">${V.FORGOT_KID}</p>`);
  V.triesLeft = (fails) => { const m = 2 ** (fails - 5); return fails < 5 ? 'Incorrect PIN' : `Too many attempts. Try again in ${m} minute${m === 1 ? '' : 's'}.`; };

  // ---------- Settings ----------
  V.menu = (items, lastSync) => `<div class="rows set">${items.map(([k, i, l, s]) => `<a class="row tap" href="#settings-${k}">${ui.ic(i)}<span class="t"><b>${l}</b><span>${s}</span></span>${ui.ic('chev', 'sm')}</a>`).join('')}
    <button class="row tap" type="button" data-act="sync">${ui.ic('sync')}<span class="t"><b>Data &amp; Sync</b><span>Last Sync: ${lastSync}</span></span>${ui.ic('chev', 'sm')}</button></div>
    <button class="btn p tap about-btn" type="button" data-about>About</button>`;
  V.syncSheet = (lastSync, phone) => `<div class="card pad"><dl class="kv"><div><dt>Last sync</dt><dd>${lastSync}</dd></div><div><dt>This phone</dt><dd>${ui.esc(phone)}</dd></div></dl></div>`;
  V.about = (version) => `<div class="about">${ui.ic('home', 'big')}<b>Carson Chaos Controller</b><span class="muted">${version}</span></div>`;
  // phones: [{ id, name, person, role, added, me }], adults only
  V.security = ({ finger, lockAfter, phones, recoveryMade, lastBackup }) => `<div class="card pad"><label class="switch"><span>Fingerprint</span><input type="checkbox" id="fingerOn"${finger ? ' checked' : ''}><i aria-hidden="true"></i></label></div>
    ${btn('s', 'data-pin', 'Change PIN')}
    <label class="field"><span>Lock after</span><select id="lockAfter">${V.LOCK_AFTER.map(([v, l]) => `<option value="${v}"${String(v) === String(lockAfter) ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <button class="btn s w tap" type="button" data-lock>${ui.ic('lock')}Lock Now</button>
    ${phones ? `${ui.sec('Phones')}
      <div class="rows">${phones.map((p) => `<div class="row">${ui.av(p.person)}<span class="t"><b>${ui.esc(p.name)}</b><span>${p.role} · Added ${ui.date(p.added)}</span></span>${p.me ? '<span class="tag">This phone</span>' : `<button class="btn s sm tap" type="button" data-rm="${p.id}">Remove</button>`}</div>`).join('')}</div>
      ${btn('p', 'data-addphone', `${ui.ic('plus')}Add a phone`)}
      ${ui.sec('Recovery Code', V.codeInfo('data-codeinfo'))}
      <div class="card pad"><dl class="kv"><div><dt>Made</dt><dd>${recoveryMade ? ui.dateY(recoveryMade) : ''}</dd></div></dl></div>
      ${btn('s', 'data-newcode', `${ui.ic('key')}New recovery code`)}
      ${ui.sec('Backup')}
      <div class="card pad"><dl class="kv"><div><dt>Last on this phone</dt><dd>${lastBackup ? ui.dateY(lastBackup) : 'None'}</dd></div></dl></div>
      <div class="btns"><button class="btn s tap" type="button" data-export>Export</button><button class="btn s tap" type="button" data-restore>Restore</button></div>
      <input type="file" id="bkFile" hidden>` : ''}`;
  // A backup this phone's keys don't open: the code it was made with
  V.backupCode = ({ made, codeMade }) => `<dl class="kv flat"><div><dt>Backup made</dt><dd>${ui.dateY(made)}</dd></div>${codeMade ? `<div><dt>Recovery code made</dt><dd>${ui.dateY(codeMade)}</dd></div>` : ''}</dl>
    <label class="field"><span>Recovery code</span><textarea id="bCode" rows="4" autocomplete="off" autocapitalize="characters" spellcheck="false"></textarea></label>
    <p class="err" role="alert" id="bErr"></p>${btn('p', 'data-next', 'Continue')}`;
  // groups: [{ label, items: [{ id, name, sub }] }], what the backup holds that the app no longer does
  V.backupList = (made, groups) => {
    const n = groups.reduce((t, g) => t + g.items.length, 0);
    return `<dl class="kv flat"><div><dt>Backup made</dt><dd>${ui.dateY(made)}</dd></div></dl>
      ${n ? `${ui.sec(`No Longer in the App<span class="n">${n}</span>`, n > 1 ? '<button type="button" class="tap nw" data-all></button>' : '')}
      ${groups.map((g) => `<fieldset class="field picks"><legend>${g.label}</legend>${g.items.map((x) => `<label><input type="checkbox" value="${ui.esc(x.id)}" checked><i aria-hidden="true">${ui.ic('check')}</i><span class="t"><b>${ui.esc(x.name)}</b><span>${x.sub}</span></span></label>`).join('')}</fieldset>`).join('')}
      <p class="err" role="alert" id="bErr"></p>${btn('p', 'data-ok', '')}` : ui.empty('check', 'Nothing to restore')}`;
  };
  // Keeps the button's count and Select All in step; onYes gets the chosen ids
  V.bindBackupList = (body, onYes) => {
    const boxes = [...body.querySelectorAll('.picks input')], ok = body.querySelector('[data-ok]'), all = body.querySelector('[data-all]');
    if (!ok) return;
    const on = () => boxes.filter((b) => b.checked);
    const show = () => { const n = on().length; ok.textContent = n ? `Restore ${n}` : 'Restore'; ok.disabled = !n; if (all) all.textContent = n === boxes.length ? 'Clear All' : 'Select All'; };
    boxes.forEach((b) => b.addEventListener('change', show));
    all?.addEventListener('click', () => { const to = on().length !== boxes.length; boxes.forEach((b) => { b.checked = to; }); show(); });
    ok.addEventListener('click', () => onYes(new Set(on().map((b) => b.value))));
    show();
  };
  V.changePin = () => `<label class="field"><span>Current PIN</span><input id="pinOld" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>
    <label class="field"><span>New PIN</span><input id="pinNew" type="password" inputmode="numeric" maxlength="6" autocomplete="off"></label>
    <p class="err" role="alert" id="pinErr"></p>${btn('p', 'data-ok', 'Save')}`;
  V.addPhoneWait = (until) => `${V.qr('https://' + V.SITE, 'Address for the new phone')}
    <div class="site">${V.SITE}</div>
    <dl class="kv flat"><div><dt>On the new phone</dt><dd>Join the family</dd></div><div><dt>Open until</dt><dd>${until}</dd></div></dl>
    ${waiting('Waiting for the new phone')}<p class="err center" role="alert" id="phErr"></p>`;
  V.addPhoneApprove = (digits, people) => `<div class="card vcode"><span class="muted">Verification code</span><b>${digits}</b></div>
    <fieldset class="field whose"><legend>Whose phone</legend>${people.map((p) => `<label><input type="radio" name="whose" value="${p.id}">${ui.av(p)}${ui.esc(p.name)}</label>`).join('')}</fieldset>
    <label class="field"><span>Phone name</span><input id="phName" autocomplete="off" maxlength="40"></label>
    <p class="err" role="alert" id="phErr"></p>
    <div class="btns"><button class="btn s tap" type="button" data-no>Decline</button><button class="btn p tap" type="button" data-yes>Approve</button></div>`;
  // Picking a person names the phone after them until a name is typed; onYes gets both once they're filled in
  V.bindApprove = (body, people, onYes) => {
    const name = body.querySelector('#phName'), err = body.querySelector('#phErr');
    let own = false;
    name.addEventListener('input', () => { own = !!name.value; });
    body.querySelectorAll('[name=whose]').forEach((r) => r.addEventListener('change', () => { if (!own) name.value = `${people.find((p) => p.id === r.value).name}'s phone`; err.textContent = ''; }));
    body.querySelector('[data-yes]').addEventListener('click', () => {
      const who = people.find((p) => p.id === body.querySelector('[name=whose]:checked')?.value);
      if (!who || !name.value.trim()) { err.textContent = who ? 'Phone name is required' : 'Select whose phone it is'; return; }
      onYes(who, name.value.trim());
    });
  };
  V.removePhone = (p) => `<div class="dhead">${ui.av(p.person)}<span class="t"><b>${ui.esc(p.name)}</b><span class="muted">${p.role}</span></span></div>
    <dl class="kv"><div><dt>Added</dt><dd>${ui.dateY(p.added)}</dd></div><div><dt>Last sync</dt><dd>${p.synced}</dd></div></dl>
    <p class="err" role="alert" id="rmErr"></p>
    <div class="btns"><button class="btn s tap" type="button" data-cancel>Cancel</button><button class="btn p tap" type="button" data-ok>Remove</button></div>`;
  V.newCode = (groups, date) => `<div class="card codecard">${V.codeCard(groups)}<span class="muted">Made ${ui.dateY(date)}</span></div>
    <p class="err" role="alert" id="cErr"></p>${btn('s', 'data-print', 'Print')}${btn('p', 'data-done', 'Done')}`;
  // Phones the other adult added or removed: [{ text, by, date }]
  V.phoneNews = (news) => `<div class="rows">${news.map((n) => ui.row({ icon: 'phone', title: ui.esc(n.text), sub: `${ui.esc(n.by)} · ${ui.date(n.date)}` })).join('')}</div>${btn('p', 'data-ok', 'Done')}`;
  V.appearance = (theme) => `${ui.sec('Appearance')}${ui.tabs('theme', [['dark', 'Dark'], ['light', 'Light']], theme)}`;
  V.install = () => btn('s', 'data-install', 'Install app');
})();
