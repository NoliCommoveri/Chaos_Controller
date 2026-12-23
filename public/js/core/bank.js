// What the banks sent, on an adult's phone: opens the Worker's locked answer with the drop box, lists accounts nobody
// has added yet, and saves balances and transactions on the ones that were. Every adult's phone does the same work,
// so a bank transaction's record id is made from the bank's own id: two phones save one record, not two.
// Plan: docs/plan/03-money.md (SimpleFIN, New accounts), docs/plan/01-architecture.md (What the server sees)
import { openBankSnapshot, sealBankSnapshot, sha256b64, unb64 } from './crypto.js';
import { openDropBox } from './family-keys.js';
import { localDay } from './people.js';
import { V, cents } from './money.js';
import { POST_DAYS, became } from './categorize.js';
import { daysBetween } from './dates.js';

export const STALE_MS = 2 * 24 * 60 * 60 * 1000;
// Lifehack reads these the same way (worker/src/lib/simplefin.js, isSignIn)
const NEEDS_SIGN_IN = /sign ?in|log ?in|password|credential|answers? (?:provided )?(?:was|were) incorrect|security question|attention is needed|verify|re-?authori|reconnect/i;
const isSignIn = (e) => /auth/.test(e.code || '') || NEEDS_SIGN_IN.test(e.msg || '');

// The kind to offer first, from the bank's name for it; the person adding it has the last word
export function guessKind({ name = '', balance = 0 }) {
  const has = (re) => re.test(name);
  if (has(/401 ?\(?k|\bira\b|roth|retire|403 ?\(?b/i)) return 'retirement';
  if (has(/mortgage|loan|heloc/i)) return 'loan';
  if (has(/check|chk/i)) return 'checking';
  if (has(/savings?\b|\bsav\b|money market|\bcd\b/i)) return 'savings';
  if (has(/\bcard\b|visa|mastercard|amex|discover|credit(?! union)|quicksilver|venture|savor|platinum/i)) return 'card';
  return balance < 0 ? 'card' : 'checking';
}

const QUIET = ['offline', 'removed', 'maintenance', 'LOCKED'];

// Every wording a charge has had besides the one it has now
const wordings = (b, line) => [...new Set([b.line, ...(b.was ?? [])])].filter((x) => x !== line);

// Accounts an answer left out stay, as they last were, for as long as the connection lasts: SimpleFIN once sent none
// while the banks were fine. One that comes back is the new one. Lifehack does the same for two weeks (keepMissing).
export function keepMissing(fresh, prev) {
  const ids = new Set(fresh.accounts.map((a) => a.id));
  const kept = (prev?.accounts ?? []).filter((a) => !ids.has(a.id)).map((a) => ({ ...a, keptSince: a.keptSince ?? prev.fetchedAt }));
  return kept.length ? { ...fresh, accounts: [...fresh.accounts, ...kept] } : fresh;
}

// settle: what each new transaction is, once they're saved (transactions.js)
export function createBank({ db, phone, api, family, store, money, settle = async () => 0, now = () => Date.now() }) {
  let state = null, snap = null, links = new Map(), names = new Map(), fault = null, taking = null;
  // What went wrong on this phone, as a short code; no signal and a removed phone say so elsewhere
  const watch = async (fn) => {
    try { return await fn(); } catch (e) {
      if (!QUIET.includes(e.code)) fault = typeof e.code === 'string' ? e.code : e.name || 'error';
      throw e;
    }
  };
  const idOf = async (what, ...parts) => (await sha256b64([what, ...parts].join('|'))).slice(0, 32);
  const loadLinks = async () => {
    links = new Map((await store.rows('bankLink')).map((l) => [l.body.acct, l.body]));
    names = new Map((await store.rows('account')).filter((a) => a.body.active !== false).map((a) => [a.id, a.body.name]));
  };
  const link = async (acct, fields) => store.put('bankLink', 'money', { v: V, acct, account: null, hidden: false, active: true, ...links.get(acct), ...fields }, { id: await idOf('link', acct) });

  // The answer last sent to this phone, still locked where it's kept
  async function open(sealed) {
    if (!sealed) return null;
    try { return await openBankSnapshot(sealed, await openDropBox(phone.me.familyId, phone.rings.money, family.look().drop.private), phone.me.familyId); } catch { return null; } // locked for a drop box since replaced; the next check brings one that opens
  }
  const lock = async (what) => sealBankSnapshot(await crypto.subtle.importKey('raw', unb64(family.look().drop.public), { name: 'ECDH', namedCurve: 'P-256' }, false, []), phone.me.familyId, what);
  async function keep(got) {
    const { snapshot, ...rest } = got, was = state;
    state = rest;
    await db.put('meta', 'bank', rest);
    fault = null;
    if (!rest.connected) { snap = null; await db.del('meta', 'bankSnap'); return; }
    if (!snapshot) return;
    const opened = await open(snapshot);
    if (!opened) { fault = 'unopened'; return; }
    // A new connection may number the same accounts differently, so nothing of the one before is carried over
    const prev = was?.since && was.since !== rest.since ? null : snap ?? await open(await db.get('meta', 'bankSnap'));
    snap = keepMissing(opened, prev);
    await db.put('meta', 'bankSnap', snap === opened ? snapshot : await lock(snap));
  }

  // Balances and transactions onto the accounts that were added. Returns how many records changed.
  async function take(all, added) {
    if (!snap || (!all && (await db.get('meta', 'bankDone')) === snap.fetchedAt)) return 0;
    const from = snap, accounts = new Map((await store.rows('account')).map((a) => [a.id, a])), txs = new Map((await store.rows('transaction')).map((t) => [t.id, t]));
    let n = 0;
    for (const b of from.accounts) {
      if (b.keptSince && b.id !== added) continue; // nothing new for it, and another phone may have saved something newer
      const a = accounts.get(links.get(b.id)?.account);
      if (!a || a.body.active === false) continue;
      const balance = cents(b.balance), asOf = localDay(b.balanceDate ?? from.fetchedAt);
      // The date alone is saved only where it shows, so an account's history holds changes and not every check
      if (a.body.balance !== balance || (a.body.kind === 'retirement' && a.body.asOf !== asOf)) { await store.put('account', a.key, { ...a.body, balance, asOf }, { id: a.id, owners: a.owners }); n++; }
      const seen = new Set(), ids = new Map(), fresh = [];
      for (const t of b.tx) ids.set(t, await idOf('tx', b.id, t.id || `${t.posted ?? t.at}|${t.amount}|${t.desc}`));
      const sent = new Set(ids.values());
      for (const t of b.tx) {
        const own = ids.get(t), fields = { account: a.id, date: localDay(t.at || t.posted || from.fetchedAt), posted: t.pending || !t.posted ? null : localDay(t.posted), line: t.desc, amount: cents(t.amount), pending: t.pending };
        // Saved before under another number, as after a new connection: the same day, amount and charge line, and no
        // longer sent under its own. That record goes on, so it isn't saved twice.
        const twin = txs.has(own) ? null : [...txs.values()].find((x) => x.body.account === a.id && x.body.source === 'bank' && x.body.active !== false && !sent.has(x.id) && !seen.has(x.id) && ['date', 'line', 'amount', 'pending'].every((k) => x.body[k] === fields[k]));
        const id = twin?.id ?? own, was = txs.get(id);
        seen.add(id);
        // A pending one with no date of its own keeps the day it was first seen
        if (was && !t.at && !t.posted) fields.date = was.body.date;
        if (!was) { fresh.push({ id, fields }); continue; }
        if (was.body.active !== false && Object.entries(fields).every(([k, v]) => was.body[k] === v)) continue;
        // Reworded, as when it posts: the old wording is kept too, and the app's own guess is made again
        const reworded = was.body.line !== fields.line;
        await store.patch(id, ({ dropped, ...b }) => ({ ...b, ...fields, active: true, ...(reworded && { was: wordings(b, fields.line), category: undefined }) }));
        n++;
      }
      // Pending ones no longer sent: posted under another number, or canceled. What they were called, and an adult's
      // category, go on in the posted one. One with a category that nothing has replaced yet stays out of sight for a
      // week, in case the bank sends the posted one later.
      const gone = [...txs.values()].filter((x) => x.body.account === a.id && x.body.source === 'bank' && x.body.pending && !seen.has(x.id));
      const now_ = new Map((await store.rows('transaction')).map((x) => [x.id, x.body])), today = localDay(from.fetchedAt);
      const old = gone.filter((x) => now_.has(x.id)).map((x) => ({ ...now_.get(x.id), id: x.id })), next = became(old, fresh.map((f) => ({ ...f.fields, id: f.id })));
      for (const { id, fields } of fresh) {
        const p = next.get(id);
        await store.put('transaction', a.key, { v: V, source: 'bank', active: true, ...fields, ...(p && { from: p.id, was: wordings(p, fields.line), ...(p.pick && { pick: p.pick }) }) }, { id, owners: a.owners });
        n++;
      }
      const went = new Set([...next.values()].map((p) => p.id));
      for (const p of old) {
        // The other adult's phone may have saved the posted one already, before it heard of this category
        const [heir] = [...now_].find(([id, b]) => b.from === p.id && seen.has(id)) ?? [];
        if (heir && p.pick && await store.patch(heir, (b) => (b.pick ? null : { ...b, pick: p.pick }))) n++;
        if (p.pick && !heir && !went.has(p.id) && daysBetween(p.dropped ?? today, today) <= POST_DAYS) {
          if (!p.dropped && await store.patch(p.id, (b) => ({ ...b, active: false, dropped: today }))) n++;
        } else { await store.remove(p.id); n++; }
      }
    }
    await db.put('meta', 'bankDone', from.fetchedAt);
    return n;
  }
  // One at a time, so two never save over each other
  const taken = (all, added) => { const run = (taking ?? Promise.resolve()).catch(() => {}).then(() => take(all, added)).then(async (n) => (n ? n + await settle() : n)); taking = run; return run; };

  const byName = (a, b) => a.org.localeCompare(b.org) || a.name.localeCompare(b.name);
  const shown = (a) => ({ id: a.id, name: a.name, org: a.org, bank: Math.abs(a.balance), kind: guessKind(a) });
  const forget = () => { state = null; snap = null; links = new Map(); names = new Map(); fault = null; };
  const stamp = { tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
  return {
    state: () => state,
    async load() {
      if (phone.me?.role !== 'adult' || !phone.isOpen()) { forget(); return; }
      state = (await db.get('meta', 'bank')) ?? null;
      if (!snap) snap = await open(await db.get('meta', 'bankSnap'));
      await loadLinks();
    },
    forget,
    // What went wrong on this phone the last time it asked: 'unopened', or an error's code
    fault: () => fault,
    // After a sync: what's new from the Worker, and onto the accounts
    async refresh() {
      if (phone.me.role !== 'adult') return 0;
      return watch(async () => {
        await keep(await api(`/api/bank?have=${snap?.fetchedAt ?? 0}`));
        await loadLinks();
        return taken();
      });
    },
    async connect(token) { await keep(await api('/api/bank/connect', { token, ...stamp })); await loadLinks(); return taken(true); },
    async check() { await keep(await api('/api/bank/check', { have: snap?.fetchedAt ?? 0 })); return taken(); },
    disconnect: async () => keep(await api('/api/bank/disconnect', {})),

    // Accounts the banks sent that nobody has added or hidden
    waiting: () => (snap?.accounts ?? []).filter((a) => !links.get(a.id)?.account && !links.get(a.id)?.hidden && !(a.keptSince && links.get(a.id)?.replaced)).map(shown).sort(byName),
    hidden: () => (snap?.accounts ?? []).filter((a) => links.get(a.id)?.hidden).map(shown).sort(byName),
    // Whether the bank sends this account's balance
    feeds: (account) => [...links.values()].some((l) => l.account === account),
    async add(acct, { owners, ...fields }) {
      await loadLinks();
      const b = snap.accounts.find((a) => a.id === acct), had = links.get(acct)?.account;
      if (had) return had; // the other adult just added it
      const account = await money.add({ ...fields, balance: cents(b.balance), asOf: localDay(b.balanceDate ?? snap.fetchedAt) }, owners);
      await link(acct, { account, hidden: false });
      await loadLinks();
      await taken(true, acct);
      return account;
    },
    // When the bank data each account shows is from, by SimpleFIN's own date for the balance (decision 178): oldest first
    dates: () => (snap?.accounts ?? []).filter((a) => !links.get(a.id)?.hidden && !(a.keptSince && links.get(a.id)?.replaced))
      .map((a) => ({ account: links.get(a.id)?.account ?? null, name: a.name, org: a.org, at: a.balanceDate ?? null })).sort((x, y) => (x.at ?? 0) - (y.at ?? 0) || byName(x, y)),
    // Accounts here that a new one from the banks may be: typed ones, and those whose own number the banks no longer send
    open(accounts) {
      const sent = new Set((snap?.accounts ?? []).filter((a) => !a.keptSince).map((a) => links.get(a.id)?.account));
      return accounts.filter((a) => a.kind !== 'cash' && !sent.has(a.id));
    },
    // The bank's data goes on in an account already here, which keeps its name, owners and transactions (decision 158)
    async match(acct, account) {
      await loadLinks();
      if (links.get(acct)?.account) return; // the other adult just did
      const a = (await store.rows('account')).find((r) => r.id === account);
      if (a.body.typed) { const { typed, ...body } = a.body; await store.put('account', a.key, body, { id: a.id, owners: a.owners }); }
      for (const l of [...links.values()]) if (l.account === account) await link(l.acct, { account: null, replaced: true });
      await link(acct, { account, hidden: false, replaced: false });
      await loadLinks();
      await taken(true, acct);
    },
    again: () => taken(true),
    async hide(acct, hidden = true) { await loadLinks(); await link(acct, { hidden }); await loadLinks(); },

    // SimpleFIN's messages in its last answer, in its own words, each with the bank or account it's about
    messages: () => (snap?.errors ?? []).map((e) => {
      const at = snap.accounts.find((a) => a.id === e.acct) ?? snap.accounts.find((a) => e.conn && a.conn === e.conn);
      return { name: (e.acct && at?.id === e.acct && at.name) || at?.org || 'SimpleFIN', msg: e.msg, code: e.code };
    }),
    // Connections that want a sign-in, and added accounts the bank has stopped updating or SimpleFIN left out
    attention() {
      if (!snap) return [];
      const signIn = new Map();
      for (const e of snap.errors.filter(isSignIn)) {
        const at = snap.accounts.find((a) => a.id === e.acct || (e.conn && a.conn === e.conn)), name = at?.org || e.msg;
        signIn.set(name, { name, signIn: true });
      }
      const stale = snap.accounts.filter((a) => names.has(links.get(a.id)?.account) && !a.keptSince && a.balanceDate && now() - a.balanceDate > STALE_MS && !signIn.has(a.org) && guessKind(a) !== 'retirement');
      const sent = new Set(snap.accounts.filter((a) => !a.keptSince).map((a) => links.get(a.id)?.account));
      const missing = !sent.size ? [] : [...new Set([...links.values()].map((l) => l.account))].filter((id) => names.has(id) && !sent.has(id));
      return [...signIn.values(), ...missing.map((id) => ({ name: names.get(id), missing: true })), ...stale.map((a) => ({ name: a.name, org: a.org, since: localDay(a.balanceDate) }))];
    },
  };
}
