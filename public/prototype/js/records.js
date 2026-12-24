/* Archive, delete and restore for everything entered (decisions 148-152), without the screens (js/records-ui.js).
   Archived and deleted records leave their list for data.removed, so every list and total skips them, while
   CC.find (js/view.js) still answers for them: a past payment keeps the name of the account it was paid from.
   refs() lists what each record points at; from it come what uses a record, what a restored record is missing,
   and whether a money record may be deleted (only when nothing points at it, past or present).
   Tested in tests/prototype-records.test.js. Plan: docs/plan/10-write-rules-and-history.md ("Archiving and deleting") */
(() => {
  const CC = (globalThis.CC ||= {});
  const KEEP_DAYS = 30; // Recently Deleted (decision 151)
  const days = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  const adultsOwn = (d, a) => a.owners.every((o) => CC.find(d, 'person', o).adult);
  const accts = (d, kinds, not = []) => d.accounts.filter((a) => kinds.includes(a.kind) && adultsOwn(d, a) && !not.includes(a.id));
  const SPEND = ['checking', 'savings', 'card'];
  const people = (d, not = [], fits = () => true) => d.people.filter((p) => !not.includes(p.id) && fits(p));
  const isAdult = (p) => !!p.adult, isKid = (p) => !p.adult;
  // A link to one person kept in a field
  const oneOf = (d, r, k, what, active, fits, more) => ({ to: 'person', id: r[k], active, what, too: true, options: people(d, [r[k]], fits), set: field(r, k), ...more });
  // Links to each person in a list. None takes them off it, and is all there is to do while others remain;
  // the last one is replaced or the record goes too, unless it may be empty.
  const eachOf = (d, r, k, what, active, { mayEmpty, too = true, fits } = {}) => (r[k] || []).map((id) => ({ to: 'person', id, active, what, too: too && r[k].length === 1, none: mayEmpty || r[k].length > 1,
    options: people(d, r[k], fits),
    set: (v) => { const was = r[k]; r[k] = v == null ? was.filter((x) => x !== id) : was.map((x) => (x === id ? v : x)); return () => { r[k] = was; }; } }));
  // A chore given to another kid: the one before keeps what they did
  const given = (ch, who) => (ch.who === who ? { who } : { who, done: [], ...(ch.done.length ? { before: [...(ch.before || []), { who: ch.who, amount: ch.amount, done: ch.done }] } : {}) });
  const past = (to, ...ids) => ids.flat().filter(Boolean).map((id) => ({ to, id }));
  // The business a record names. A job's, a store reward's and a call's can't be left empty.
  const bizRef = (d, r, what, active = true, more) => (r.business ? [{ to: 'business', id: r.business, active, what, none: true, too: true, options: others(d, r.business), set: field(r, 'business'), ...more }] : []);
  const others = (d, id) => d.businesses.filter((b) => b.id !== id).sort((a, b) => a.name.localeCompare(b.name));

  // Each kind: its list, what it's called, its icon, whether it's a money record, and what it points at.
  // A ref: { to, id, active, what, options, none, too, set }. active: still in use, so it must be settled before its
  // target goes. options: other targets it can take. none: may be left empty. too: may be archived along with it.
  const field = (r, k) => (v) => { const was = r[k]; if (v == null) delete r[k]; else r[k] = v; return () => { r[k] = was; }; };
  const KINDS = {
    account: { label: 'Account', icon: 'bank', money: true, list: (d) => d.accounts,
      refs: (d, a) => [...eachOf(d, a, 'owners', 'Owner', true), ...bizRef(d, a, 'Bank or lender', true, { too: false })] },
    transaction: { label: 'Transaction', icon: 'transfer', money: true, list: (d) => d.transactions,
      refs: (d, t) => [{ to: 'account', id: t.account }, ...(t.line != null ? past('business', CC.businessOf(t, d)?.id) : bizRef(d, t, 'Business', false)), ...past('person', t.by)] },
    // One any transaction is in, archived ones too, is only archived (decision 166)
    category: { label: 'Category', icon: 'coin', money: true, list: (d) => d.categories || [],
      past: (x, d) => [...d.transactions, ...(d.removed || []).filter((e) => e.kind === 'transaction').map((e) => e.rec)].filter((t) => t.cat === x.name || CC.categoryOf(t, d) === x || t.parts?.some((p) => p.category === x.name)).length },
    bill: { label: 'Bill', icon: 'bill', money: true, list: (d) => d.bills,
      past: (b) => (b.history || []).length + (b.parts || []).length,
      refs: (d, b) => [
        { to: 'account', id: b.account, active: true, what: 'Paid from', too: true, options: accts(d, SPEND, [b.toAccount]), set: field(b, 'account') },
        ...(b.toAccount ? [{ to: 'account', id: b.toAccount, active: true, what: 'Card or loan account', none: true, too: true, options: accts(d, ['card', 'loan'], [b.account]), set: field(b, 'toAccount') }] : []),
        ...[...(b.history || []).map((h) => h[2]), ...(b.parts || []).map((p) => p.account)].map((id) => ({ to: 'account', id })),
        ...(b.usedTx || []).map((id) => ({ to: 'transaction', id })),
        ...bizRef(d, b, 'Business', true, { none: !!b.name }), oneOf(d, b, 'payer', 'Payer', true, isAdult),
      ] },
    sub: { label: 'Subscription', icon: 'bill', money: true, list: (d) => d.subs,
      past: (s, d) => d.transactions.filter((t) => t.match?.sub === s.id).length + (s.canceled ? 1 : 0),
      refs: (d, s) => [{ to: 'account', id: s.account, active: !s.canceled, what: 'Card', too: true, options: accts(d, SPEND), set: field(s, 'account') },
        ...bizRef(d, s, 'Business', !s.canceled, { none: !!s.name }), oneOf(d, s, 'payer', 'Payer', !s.canceled, isAdult), ...eachOf(d, s, 'users', 'User', !s.canceled)] },
    // Deleting one of these that anything names, past or present, asks for the one that takes its place (CC.records.merge),
    // so it may always be deleted
    business: { label: 'Business', icon: 'store', list: (d) => d.businesses,
      refs: (d, b) => [...(b.category && d.categories ? [{ to: 'category', id: b.category, active: true, what: 'Category', none: true, options: d.categories.filter((c) => c.id !== b.category), set: field(b, 'category') }] : []),
        ...(d.providerDetails?.[b.id] ? eachOf(d, d.providerDetails[b.id], 'covers', 'Covers', true, { mayEmpty: true, too: false }) : [])] },
    location: { label: 'Place', icon: 'pin', list: (d) => d.locations, name: (l, d) => CC.nameOf(l, d),
      refs: (d, l) => bizRef(d, l, 'Business', true, { none: !!l.name }) },
    promo: { label: 'Promotion', icon: 'gift', money: true, list: (d) => d.promos, name: (p) => p.title,
      past: (p) => (p.status === 'paid' || p.status === 'missed' || p.reqs.some((r) => r.done) ? 1 : 0),
      refs: (d, p) => [...(p.account ? [{ to: 'account', id: p.account, active: p.status === 'progress' || p.status === 'looksMet', what: 'Account', too: true, options: accts(d, SPEND), set: field(p, 'account') }] : []), ...bizRef(d, p, 'Bank', true, { none: false }),
        ...(p.owner ? [oneOf(d, p, 'owner', 'Owner', p.status === 'progress' || p.status === 'looksMet', isAdult)] : [])] },
    reward: { label: 'Reward', icon: 'star', money: true, list: (d) => d.rewards, name: (r, d) => `${CC.nameOf(r, d)} ${r.kind}`,
      refs: (d, r) => [...(r.account ? [{ to: 'account', id: r.account, active: true, what: 'Card', too: true, options: accts(d, ['card']), set: field(r, 'account') }] : []),
        ...bizRef(d, r, 'Store', true, { none: false }), ...(r.owner ? [oneOf(d, r, 'owner', 'Owner', true, isAdult)] : [])] },
    limit: { label: 'Limit', icon: 'chart', money: true, list: (d) => d.limits, name: (l) => l.what,
      // A limit for one person keeps their name
      refs: (d, l) => { const p = d.people.find((x) => x.name === l.who); return p ? [{ to: 'person', id: p.id, active: true, what: 'Who', too: true, options: people(d, [p.id]), set: (v) => field(l, 'who')(CC.find(d, 'person', v).name) }] : []; } },
    job: { label: 'Job', icon: 'briefcase', money: true, list: (d) => d.jobs, name: (j, d) => CC.nameOf(j, d), past: (j) => j.paidChecks || 0,
      refs: (d, j) => [...bizRef(d, j, 'Employer', true, { none: false }), ...past('location', j.sites), oneOf(d, j, 'owner', 'Person', true, () => false), ...(j.deposits || []).map((x) => ({ to: 'account', id: x.account, active: true, what: 'Deposits', none: true,
        options: d.accounts.filter((a) => (a.kind === 'checking' || a.kind === 'savings') && a.owners.includes(j.owner) && !j.deposits.some((y) => y.account === a.id)),
        set: (v) => { const was = j.deposits; j.deposits = redeposit(was, x.account, v); return () => { j.deposits = was; }; } }))] },
    // A job's site is a location's id, kept on the shifts worked there
    site: { label: 'Site', icon: 'pin', money: true, list: (d, j) => j.sites, name: (s, d) => siteName(d, s), id: (s, j) => `${j.id}/${s}`, from: (d) => d.jobs },
    template: { label: 'Shift template', icon: 'clock', money: true, list: (d, j) => j.shifts, name: (t) => t[0], from: (d) => d.jobs,
      refs: (d, t, j) => (t[3] ? [siteRef(d, j, t[3], true, (v) => { const was = t[3]; t[3] = v == null ? undefined : v; return () => { t[3] = was; }; })] : []) },
    // Part of a check, so it follows the money rule
    shift: { label: 'Shift', icon: 'clock', money: true, list: (d) => d.shiftLog, name: (s, d) => `${CC.nameOf(CC.find(d, 'job', s.job), d)}, ${CC.ui ? CC.ui.date(s.date) : s.date}`,
      // Worked and already paid: part of a past check
      past: (s, d) => (s.confirmed && s.date <= CC.find(d, 'job', s.job).sample.to ? 1 : 0),
      refs: (d, s) => { const j = CC.find(d, 'job', s.job); return [{ to: 'job', id: s.job, active: !s.confirmed, what: 'Job', too: true, options: [] },
        ...(s.site ? [siteRef(d, j, s.site, !s.confirmed, field(s, 'site'))] : [])]; } },
    call: { label: 'Call', icon: 'call', money: true, list: (d) => d.calls, name: (k, d) => `${CC.find(d, 'business', k.business).name}, ${CC.ui ? CC.ui.date(k.date) : k.date}`,
      refs: (d, k) => [...bizRef(d, k, 'Follow-up', !!k.follow && k.follow >= d.today, { none: false }), ...past('person', k.who)] },

    // Family records
    quicklog: { label: 'Quick log', icon: 'pin', list: (d) => d.quickLogs, name: (q, d) => `${CC.find(d, 'business', q.business).name}, ${CC.ui ? CC.ui.date(q.date) : q.date}`,
      refs: (d, q) => [...bizRef(d, q, 'Quick log', false), ...past('person', q.who)] },
    event: { label: 'Event', icon: 'calendar', list: (d) => d.events,
      refs: (d, e) => [...eachOf(d, e, 'who', 'Who', e.date >= d.today && e.status !== 'dropped'), ...past('person', e.addedBy)] },
    chore: { label: 'Chore', icon: 'chore', list: (d) => d.chores, refs: (d, ch) => [oneOf(d, ch, 'who', 'Who', true, isKid, { set: (v) => { const was = { ...ch }; Object.assign(ch, given(ch, v)); return () => { for (const k of Object.keys(ch)) delete ch[k]; Object.assign(ch, was); }; } })] },
    meal: { label: 'Meal', icon: 'fork', list: (d) => d.meals, refs: (d, m) => past('person', m.likes, m.addedBy) },
    // A night is a place in the week: it's cleared, never archived
    dinner: { label: 'Dinner', icon: 'chef', list: (d) => d.dinners, id: (n) => n.date, name: (n) => `Dinner, ${CC.ui ? CC.ui.date(n.date) : n.date}`,
      refs: (d, n) => { const on = n.date >= d.today, open = { mayEmpty: true, too: false };
        return [...(n.meal ? [{ to: 'meal', id: n.meal, active: on, what: 'Meal', none: true, options: d.meals.filter((m) => m.id !== n.meal).sort((a, b) => a.name.localeCompare(b.name)), set: field(n, 'meal') }] : []),
          ...bizRef(d, n, 'Eating Out', on, { too: false }), ...eachOf(d, n, 'cook', 'Cook', on, open), ...eachOf(d, n, 'helpers', 'Helper', on, open), ...past('person', n.addedBy)]; } },
    logType: { label: 'Activity Type', icon: 'chart', list: (d) => d.activities },
    log: { label: 'Activity', icon: 'chart', list: (d, a) => a.entries, from: (d) => d.activities, name: (l, d, a) => `${a.name}, ${CC.ui ? CC.ui.date(l.date) : l.date}`,
      refs: (d, l, a) => [...past('person', l.who, l.by), { to: 'logType', id: a.id, what: 'Activity', too: true, options: [] }] },
    gift: { label: 'Gift note', icon: 'gift', list: (d) => d.giftNotes, name: (g) => g.text, refs: (d, g) => past('person', g.about, g.by) },
    question: { label: 'Question', icon: 'quiz', list: (d) => d.questions, name: (q) => q.ask || q.q, refs: (d, q) => past('person', q.by) },
    answer: { label: 'Answer', icon: 'quiz', list: (d) => d.answers, name: (a) => a.q, refs: (d, a) => past('person', a.who, a.by) },
    gameRound: { label: 'Guessing Game', icon: 'trophy', list: (d) => d.gameRounds, name: (r) => `Guessing Game, ${CC.ui ? CC.ui.date(r.date) : r.date}`, refs: (d, r) => past('person', ...[r.subject].filter(Boolean), r.scores.flatMap((s) => [s.lead, ...s.with])) },
    // Deleted only with no records at all, archived only once their phone is removed (decision 152)
    person: { label: 'Person', icon: 'family', bare: true, list: (d) => d.people, past: (p, d) => named(d, p) },
  };
  // How many places in the data name a person, apart from the person's own record
  function named(d, p) {
    let n = 0;
    const look = (x) => {
      if (x === p || x === d.people) return;
      if (x === p.id) n++;
      else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) { if (k === p.id) n++; look(y); }
    };
    look(d);
    return n;
  }
  const siteName = (d, id) => CC.nameOf(CC.find(d, 'location', id), d);
  const siteRef = (d, j, name, active, set) => ({ to: 'site', id: `${j.id}/${name}`, active, what: 'Site', none: true, too: true, options: (j.sites || []).filter((n) => n !== name).map((n) => ({ id: n, name: siteName(d, n) })), set });

  // The deposit lines without one account, or with another in its place. Whatever is left last gets the remainder.
  function redeposit(list, from, to) {
    if (to != null) return list.map((x) => (x.account === from ? { ...x, account: to } : x));
    const rest = list.filter((x) => x.account !== from);
    if (rest.length && !rest.some((x) => x.kind === 'rest')) rest[rest.length - 1] = { account: rest[rest.length - 1].account, kind: 'rest' };
    return rest;
  }

  const kindOf = (item) => KINDS[item.kind];
  const idOf = (item) => (kindOf(item).id ? kindOf(item).id(item.rec, item.parent) : item.rec.id);
  const nameOf = (d, item) => (kindOf(item).name ? kindOf(item).name(item.rec, d, item.parent) : CC.nameOf(item.rec, d));
  const listOf = (d, item) => kindOf(item).list(d, item.parent);
  const refsOf = (d, item) => (kindOf(item).refs ? kindOf(item).refs(d, item.rec, item.parent) : []).map((r) => ({ ...r, by: item }));

  function live(d) {
    const out = [];
    for (const [kind, K] of Object.entries(KINDS)) {
      for (const parent of K.from ? K.from(d) || [] : [null]) for (const rec of K.list(d, parent) || []) out.push({ kind, rec, ...(parent ? { parent } : {}) });
    }
    return out;
  }

  // What points at a record: active ones to settle, and how many past ones. Archived records count as past.
  function uses(d, item) {
    const id = idOf(item), hit = (r) => r.to === item.kind && r.id === id;
    const active = [];
    let past = kindOf(item).past?.(item.rec, d) || 0;
    for (const r of live(d).flatMap((x) => refsOf(d, x)).filter(hit)) if (r.active) active.push(r); else past++;
    for (const e of d.removed || []) past += refsOf(d, e).filter(hit).length;
    return { active, past };
  }

  const isLive = (d, r) => {
    if (r.to === 'site') { const [j, name] = [r.id.slice(0, r.id.indexOf('/')), r.id.slice(r.id.indexOf('/') + 1)]; return (CC.find(d, 'job', j)?.sites || []).includes(name); }
    return (KINDS[r.to].list(d) || []).some((x) => x.id === r.id);
  };
  // What a record being restored points at that is itself archived or deleted
  const missing = (d, item) => refsOf(d, item).filter((r) => (r.active || r.what === 'Job' || r.what === 'Activity') && !isLive(d, r));
  const entryOf = (d, kind, id) => (d.removed || []).find((e) => e.kind === kind && idOf(e) === id);

  // Archived & Deleted as one person sees it: gift notes about them stay hidden (an honor system, Jen, Dec 18)
  const kept = (d, viewer) => (d.removed || []).filter((e) => (e.kind !== 'gift' || e.rec.about !== viewer) && !(e.kind === 'answer' && e.root)); // an answer's older ones go and come back with it

  // Nobody archives themselves, and a person's phone goes first (decision 152)
  const canArchive = (d, item, by) => item.kind !== 'person' || (item.rec.id !== by && !(d.phones || []).some((x) => x.who === item.rec.id));

  // Family records can always be deleted; past records keep their name. Money records only when nothing points at
  // them and they have no history (decision 150). Bank records are never typed, so never deleted.
  const canDelete = (d, item) => {
    if (!kindOf(item).money && !kindOf(item).bare) return true;
    if (item.kind === 'transaction' && !item.rec.typed) return false;
    const u = uses(d, item);
    return !u.active.length && !u.past;
  };

  // A typed transaction on a cash account moves its balance (decision 132)
  function cash(d, item, sign) {
    if (item.kind !== 'transaction') return;
    const a = CC.find(d, 'account', item.rec.account);
    if (a.kind === 'cash') a.bank = Math.round((a.bank + sign * item.rec.amount) * 100) / 100;
  }

  function take(d, item, state, by, root) {
    const list = listOf(d, item), index = list.indexOf(item.rec);
    const e = { kind: item.kind, rec: item.rec, ...(item.parent ? { parent: item.parent } : {}), index, state, at: d.today, by, ...(root ? { root } : {}) };
    list.splice(index, 1); cash(d, item, -1);
    (d.removed ||= []).unshift(e);
    return e;
  }
  function put(d, e) {
    const list = listOf(d, e);
    list.splice(Math.min(e.index, list.length), 0, e.rec); cash(d, e, 1);
    d.removed.splice(d.removed.indexOf(e), 1);
  }
  const undoTake = (d, e) => () => put(d, e);
  const undoPut = (d, e, at) => () => { const l = listOf(d, e); l.splice(l.indexOf(e.rec), 1); cash(d, e, -1); d.removed.splice(at, 0, e); };

  // choices: [{ ref, v }], v an option's id, 'none', or 'too' (archive what uses it, or restore what it points at)
  function settle(d, choices, undo) {
    for (const { ref, v } of choices) if (v !== 'too') undo.push(ref.set(v === 'none' ? null : v));
  }
  function done(d, undo) {
    CC.pay?.update(d);
    return () => { undo.reverse().forEach((f) => f()); CC.pay?.update(d); };
  }

  // Archives or deletes a record with what was chosen for everything using it. Returns the undo.
  function remove(d, item, state, by, choices = [], also = []) {
    const undo = [];
    settle(d, choices, undo);
    const root = take(d, item, state, by);
    undo.push(undoTake(d, root));
    for (const x of also) undo.push(undoTake(d, take(d, x, 'archived', by, root)));
    return done(d, undo);
  }
  // Everything that names a business, past records included, and how many of each: [['Transactions', 16], …]
  const PLURAL = { transaction: 'Transactions', account: 'Accounts', bill: 'Bills', sub: 'Subscriptions', promo: 'Promotions', reward: 'Rewards', job: 'Jobs', location: 'Places', call: 'Calls', quicklog: 'Quick Logs', dinner: 'Dinners' };
  const naming = (d, id) => [...live(d), ...(d.removed || [])].filter((x) => x.kind !== 'business').flatMap((x) => refsOf(d, x)).filter((r) => r.to === 'business' && r.id === id);
  const links = (d, id) => { if (CC.find(d, 'location', id)) return atLocation(d, id).map(([k, l]) => [k, l.length]).filter(([, n]) => n); const n = {}; for (const r of naming(d, id)) n[PLURAL[r.by.kind]] = (n[PLURAL[r.by.kind]] || 0) + 1; return Object.entries(n); };
  // The same for a location: [['Arrivals', the change each needs], …]
  const atLocation = (d, id) => {
    const all = (kind, list) => [...(list || []), ...(d.removed || []).filter((e) => e.kind === kind).map((e) => e.rec)], put = (x, k) => (to) => { x[k] = to; return () => { x[k] = id; }; };
    const jobs = all('job', d.jobs), list = (j) => (to) => { const was = j.sites; j.sites = [...new Set(was.map((s) => (s === id ? to : s)))]; return () => { j.sites = was; }; };
    return [['Arrivals', (d.arrivals || []).filter((x) => x.location === id).map((x) => put(x, 'location'))], ['Job Sites', jobs.filter((j) => j.sites?.includes(id)).map(list)],
      ['Shifts', [...all('shift', d.shiftLog).filter((s) => s.site === id).map((s) => put(s, 'site')), ...jobs.flatMap((j) => (j.shifts || []).filter((t) => t[3] === id).map((t) => put(t, 3)))]]];
  };
  // Puts another business in place of one being deleted, with its charge descriptors, so its charges follow. Returns the undo.
  function merge(d, from, to) {
    if (CC.find(d, 'location', from)) { const back = atLocation(d, from).flatMap(([, l]) => l).map((f) => f(to)); return () => back.reverse().forEach((f) => f()); }
    const undo = [], a = CC.find(d, 'business', from), b = CC.find(d, 'business', to), was = { words: b.words, online: b.online };
    for (const r of naming(d, from)) if (r.set) undo.push(r.set(to));
    const joined = CC.charges.joined(b, a), extra = (k) => joined[k].filter((w) => !(was[k] || []).includes(w));
    a.gave = { to, words: extra('words'), online: extra('online') }; // taken back if it's restored
    Object.assign(b, joined); undo.push(() => { Object.assign(b, was); delete a.gave; });
    for (const k of ['quickButtons', 'whereReview', 'unlogged']) if (d[k]) { const x = d[k]; d[k] = k === 'quickButtons' ? [...new Set(x.map((y) => (y === from ? to : y)))] : x.map((y) => (y.business === from ? { ...y, business: to } : y)); undo.push(() => { d[k] = x; }); }
    return () => undo.reverse().forEach((f) => f());
  }
  // Restores a record, with what was archived along with it. Returns the undo.
  function restore(d, e, choices = [], also = []) {
    const undo = [];
    settle(d, choices, undo);
    const back = [...also, e];
    for (const x of [...back]) back.push(...d.removed.filter((y) => y.root === x && !back.includes(y)));
    for (const x of back) { const at = d.removed.indexOf(x); put(d, x); undo.push(undoPut(d, x, at)); }
    for (const { rec } of back) if (rec.gave) {
      const { gave } = rec, to = CC.find(d, 'business', gave.to), was = { words: to.words, online: to.online };
      for (const k of ['words', 'online']) to[k] = (was[k] || []).filter((w) => !gave[k].includes(w));
      delete rec.gave; undo.push(() => { Object.assign(to, was); rec.gave = gave; });
    }
    return done(d, undo);
  }

  const daysLeft = (d, e) => KEEP_DAYS - days(e.at, d.today);
  // Deleted records past their 30 days are gone; only the name stays, for past records that show it (CC.find)
  const expire = (d) => {
    const over = (d.removed || []).filter((e) => e.state === 'deleted' && daysLeft(d, e) <= 0);
    for (const e of over) if (e.rec.id && nameOf(d, e)) (d.gone ||= []).push({ kind: e.kind, rec: { id: e.rec.id, name: nameOf(d, e) } });
    d.removed = (d.removed || []).filter((e) => !over.includes(e));
  };

  CC.records = { links, merge, given, kept, KINDS, nameOf, uses, missing, entryOf, canArchive, canDelete, remove, restore, daysLeft, expire, cash, same: (a, b) => a.kind === b.kind && a.rec === b.rec };
})();
