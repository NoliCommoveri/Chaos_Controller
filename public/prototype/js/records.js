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

  // Each kind: its list, what it's called, its icon, whether it's a money record, and what it points at.
  // A ref: { to, id, active, what, options, none, too, set }. active: still in use, so it must be settled before its
  // target goes. options: other targets it can take. none: may be left empty. too: may be archived along with it.
  const field = (r, k) => (v) => { const was = r[k]; if (v == null) delete r[k]; else r[k] = v; return () => { r[k] = was; }; };
  const KINDS = {
    account: { label: 'Account', icon: 'bank', money: true, list: (d) => d.accounts },
    transaction: { label: 'Transaction', icon: 'transfer', money: true, list: (d) => d.transactions,
      refs: (d, t) => [{ to: 'account', id: t.account }] },
    bill: { label: 'Bill', icon: 'bill', money: true, list: (d) => d.bills,
      past: (b) => (b.history || []).length + (b.parts || []).length,
      refs: (d, b) => [
        { to: 'account', id: b.account, active: true, what: 'Paid from', too: true, options: accts(d, SPEND, [b.toAccount]), set: field(b, 'account') },
        ...(b.toAccount ? [{ to: 'account', id: b.toAccount, active: true, what: 'Card or loan account', none: true, too: true, options: accts(d, ['card', 'loan'], [b.account]), set: field(b, 'toAccount') }] : []),
        ...[...(b.history || []).map((h) => h[2]), ...(b.parts || []).map((p) => p.account)].map((id) => ({ to: 'account', id })),
        ...(b.usedTx || []).map((id) => ({ to: 'transaction', id })),
      ] },
    sub: { label: 'Subscription', icon: 'bill', money: true, list: (d) => d.subs,
      past: (s, d) => d.transactions.filter((t) => t.match === `Subscription: ${s.name}`).length + (s.canceled ? 1 : 0),
      refs: (d, s) => [{ to: 'account', id: s.account, active: !s.canceled, what: 'Card', too: true, options: accts(d, SPEND), set: field(s, 'account') }] },
    retailer: { label: 'Retailer', icon: 'cart', money: true, list: (d) => d.retailers, past: (r) => (r.totals.year ? 1 : 0) },
    promo: { label: 'Promotion', icon: 'gift', money: true, list: (d) => d.promos, name: (p) => p.title,
      past: (p) => (p.status === 'paid' || p.status === 'missed' || p.reqs.some((r) => r.done) ? 1 : 0),
      refs: (d, p) => [{ to: 'account', id: p.account, active: p.status === 'progress' || p.status === 'looksMet', what: 'Account', too: true, options: accts(d, SPEND), set: field(p, 'account') }] },
    reward: { label: 'Reward', icon: 'star', money: true, list: (d) => d.rewards, name: (r) => `${r.name} ${r.kind}`,
      refs: (d, r) => (r.account ? [{ to: 'account', id: r.account, active: true, what: 'Card', none: true, too: true, options: accts(d, ['card']), set: field(r, 'account') }] : []) },
    limit: { label: 'Limit', icon: 'chart', money: true, list: (d) => d.limits, name: (l) => l.what },
    job: { label: 'Job', icon: 'briefcase', money: true, list: (d) => d.jobs, past: (j) => j.paidChecks || 0,
      refs: (d, j) => (j.deposits || []).map((x) => ({ to: 'account', id: x.account, active: true, what: 'Deposits', none: true,
        options: d.accounts.filter((a) => (a.kind === 'checking' || a.kind === 'savings') && a.owners.includes(j.owner) && !j.deposits.some((y) => y.account === a.id)),
        set: (v) => { const was = j.deposits; j.deposits = redeposit(was, x.account, v); return () => { j.deposits = was; }; } })) },
    // A job's site is its name, kept on the shifts worked there
    site: { label: 'Site', icon: 'pin', money: true, list: (d, j) => j.sites, name: (s) => s, id: (s, j) => `${j.id}/${s}`, from: (d) => d.jobs },
    template: { label: 'Shift template', icon: 'clock', money: true, list: (d, j) => j.shifts, name: (t) => t[0], from: (d) => d.jobs,
      refs: (d, t, j) => (t[3] ? [siteRef(j, t[3], true, (v) => { const was = t[3]; t[3] = v == null ? undefined : v; return () => { t[3] = was; }; })] : []) },
    // Part of a check, so it follows the money rule
    shift: { label: 'Shift', icon: 'clock', money: true, list: (d) => d.shiftLog, name: (s, d) => `${CC.find(d, 'job', s.job).name}, ${CC.ui ? CC.ui.date(s.date) : s.date}`,
      // Worked and already paid: part of a past check
      past: (s, d) => (s.confirmed && s.date <= CC.find(d, 'job', s.job).sample.to ? 1 : 0),
      refs: (d, s) => { const j = CC.find(d, 'job', s.job); return [{ to: 'job', id: s.job, active: !s.confirmed, what: 'Job', too: true, options: [] },
        ...(s.site ? [siteRef(j, s.site, !s.confirmed, field(s, 'site'))] : [])]; } },
  };
  const siteRef = (j, name, active, set) => ({ to: 'site', id: `${j.id}/${name}`, active, what: 'Site', none: true, too: true, options: (j.sites || []).filter((n) => n !== name).map((n) => ({ id: n, name: n })), set });

  // The deposit lines without one account, or with another in its place. Whatever is left last gets the remainder.
  function redeposit(list, from, to) {
    if (to != null) return list.map((x) => (x.account === from ? { ...x, account: to } : x));
    const rest = list.filter((x) => x.account !== from);
    if (rest.length && !rest.some((x) => x.kind === 'rest')) rest[rest.length - 1] = { account: rest[rest.length - 1].account, kind: 'rest' };
    return rest;
  }

  const kindOf = (item) => KINDS[item.kind];
  const idOf = (item) => (kindOf(item).id ? kindOf(item).id(item.rec, item.parent) : item.rec.id);
  const nameOf = (d, item) => (kindOf(item).name ? kindOf(item).name(item.rec, d) : item.rec.name);
  const listOf = (d, item) => kindOf(item).list(d, item.parent);
  const refsOf = (d, item) => (kindOf(item).refs ? kindOf(item).refs(d, item.rec, item.parent) : []).map((r) => ({ ...r, by: item }));

  function live(d) {
    const out = [];
    for (const [kind, K] of Object.entries(KINDS)) {
      for (const parent of K.from ? K.from(d) : [null]) for (const rec of K.list(d, parent) || []) out.push({ kind, rec, ...(parent ? { parent } : {}) });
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
    return KINDS[r.to].list(d).some((x) => x.id === r.id);
  };
  // What a record being restored points at that is itself archived or deleted
  const missing = (d, item) => refsOf(d, item).filter((r) => (r.active || r.what === 'Job') && !isLive(d, r));
  const entryOf = (d, kind, id) => (d.removed || []).find((e) => e.kind === kind && idOf(e) === id);

  // Family records can always be deleted; past records keep their name. Money records only when nothing points at
  // them and they have no history (decision 150). Bank records are never typed, so never deleted.
  const canDelete = (d, item) => {
    if (!kindOf(item).money) return true;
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
  // Restores a record, with what was archived along with it. Returns the undo.
  function restore(d, e, choices = [], also = []) {
    const undo = [];
    settle(d, choices, undo);
    const back = [...also, e];
    for (const x of [...back]) back.push(...d.removed.filter((y) => y.root === x && !back.includes(y)));
    for (const x of back) { const at = d.removed.indexOf(x); put(d, x); undo.push(undoPut(d, x, at)); }
    return done(d, undo);
  }

  const daysLeft = (d, e) => KEEP_DAYS - days(e.at, d.today);
  // Deleted records past their 30 days are gone
  const expire = (d) => { d.removed = (d.removed || []).filter((e) => e.state !== 'deleted' || daysLeft(d, e) > 0); };

  CC.records = { KINDS, nameOf, uses, missing, entryOf, canDelete, remove, restore, daysLeft, expire, cash, same: (a, b) => a.kind === b.kind && a.rec === b.rec };
})();
