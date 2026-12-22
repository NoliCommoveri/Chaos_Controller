// What the banks sent, on an adult's phone: opens the Worker's locked answer with the drop box, lists accounts nobody
// has added yet, and saves balances and transactions on the ones that were. Every adult's phone does the same work,
// so a bank transaction's record id is made from the bank's own id: two phones save one record, not two.
// Plan: docs/plan/03-money.md (SimpleFIN, New accounts), docs/plan/01-architecture.md (What the server sees)
import { openBankSnapshot, sha256b64 } from './crypto.js';
import { openDropBox } from './family-keys.js';
import { localDay } from './people.js';
import { V, cents } from './money.js';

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

export function createBank({ db, phone, api, family, store, money, now = () => Date.now() }) {
  let state = null, snap = null, links = new Map(), taking = null;
  const idOf = async (what, ...parts) => (await sha256b64([what, ...parts].join('|'))).slice(0, 32);
  const loadLinks = async () => { links = new Map((await store.rows('bankLink')).map((l) => [l.body.acct, l.body])); };
  const link = async (acct, fields) => store.put('bankLink', 'money', { v: V, acct, account: null, hidden: false, active: true, ...links.get(acct), ...fields }, { id: await idOf('link', acct) });

  // The answer last sent to this phone, still locked where it's kept
  async function open(sealed) {
    if (!sealed) return null;
    try { return await openBankSnapshot(sealed, await openDropBox(phone.me.familyId, phone.rings.money, family.look().drop.private), phone.me.familyId); } catch { return null; } // locked for a drop box since replaced; the next check brings one that opens
  }
  async function keep(got) {
    const { snapshot, ...rest } = got;
    state = rest;
    await db.put('meta', 'bank', rest);
    if (!rest.connected) { snap = null; await db.del('meta', 'bankSnap'); return; }
    if (!snapshot) return;
    const opened = await open(snapshot);
    if (!opened) return;
    snap = opened;
    await db.put('meta', 'bankSnap', snapshot);
  }

  // Balances and transactions onto the accounts that were added. Returns how many records changed.
  async function take(all) {
    if (!snap || (!all && (await db.get('meta', 'bankDone')) === snap.fetchedAt)) return 0;
    const from = snap, accounts = new Map((await store.rows('account')).map((a) => [a.id, a])), txs = new Map((await store.rows('transaction')).map((t) => [t.id, t]));
    let n = 0;
    for (const b of from.accounts) {
      const a = accounts.get(links.get(b.id)?.account);
      if (!a || a.body.active === false) continue;
      const balance = cents(b.balance), asOf = localDay(b.balanceDate ?? from.fetchedAt);
      // The date alone is saved only where it shows, so an account's history holds changes and not every check
      if (a.body.balance !== balance || (a.body.kind === 'retirement' && a.body.asOf !== asOf)) { await store.put('account', a.key, { ...a.body, balance, asOf }, { id: a.id, owners: a.owners }); n++; }
      const seen = new Set();
      for (const t of b.tx) {
        const id = await idOf('tx', b.id, t.id || `${t.posted ?? t.at}|${t.amount}|${t.desc}`), was = txs.get(id);
        seen.add(id);
        const fields = { account: a.id, date: localDay(t.at || t.posted || from.fetchedAt), posted: t.pending || !t.posted ? null : localDay(t.posted), line: t.desc, amount: cents(t.amount), pending: t.pending };
        // A pending one with no date of its own keeps the day it was first seen
        if (was && !t.at && !t.posted) fields.date = was.body.date;
        if (was && Object.entries(fields).every(([k, v]) => was.body[k] === v)) continue;
        await store.put('transaction', a.key, { v: V, source: 'bank', active: true, ...was?.body, ...fields }, { id, owners: a.owners });
        n++;
      }
      // Banks drop a pending charge when it posts under another id, or when it's canceled
      for (const [id, t] of txs) if (t.body.account === a.id && t.body.source === 'bank' && t.body.pending && !seen.has(id)) { await store.remove(id); n++; }
    }
    await db.put('meta', 'bankDone', from.fetchedAt);
    return n;
  }
  // One at a time, so two never save over each other
  const taken = (all) => { const run = (taking ?? Promise.resolve()).catch(() => {}).then(() => take(all)); taking = run; return run; };

  const byName = (a, b) => a.org.localeCompare(b.org) || a.name.localeCompare(b.name);
  const shown = (a) => ({ id: a.id, name: a.name, org: a.org, bank: Math.abs(a.balance), kind: guessKind(a) });
  const stamp = { tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
  return {
    state: () => state,
    async load() {
      if (phone.me?.role !== 'adult' || !phone.isOpen()) { state = null; snap = null; links = new Map(); return; }
      state = (await db.get('meta', 'bank')) ?? null;
      if (!snap) snap = await open(await db.get('meta', 'bankSnap'));
      await loadLinks();
    },
    forget: () => { state = null; snap = null; links = new Map(); },
    // After a sync: what's new from the Worker, and onto the accounts
    async refresh() {
      if (phone.me.role !== 'adult') return 0;
      await keep(await api(`/api/bank?have=${snap?.fetchedAt ?? 0}`));
      await loadLinks();
      return taken();
    },
    async connect(token) { await keep(await api('/api/bank/connect', { token, ...stamp })); await loadLinks(); return taken(true); },
    async check() { await keep(await api('/api/bank/check', { have: snap?.fetchedAt ?? 0 })); return taken(); },
    disconnect: async () => keep(await api('/api/bank/disconnect', {})),

    // Accounts the banks sent that nobody has added or hidden
    waiting: () => (snap?.accounts ?? []).filter((a) => !links.get(a.id)?.account && !links.get(a.id)?.hidden).map(shown).sort(byName),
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
      await taken(true);
      return account;
    },
    async hide(acct, hidden = true) { await loadLinks(); await link(acct, { hidden }); await loadLinks(); },

    // Connections that want a sign-in, and added accounts the bank has stopped updating
    attention() {
      if (!snap) return [];
      const signIn = new Map();
      for (const e of snap.errors.filter(isSignIn)) {
        const at = snap.accounts.find((a) => a.id === e.acct || (e.conn && a.conn === e.conn)), name = at?.org || e.msg;
        signIn.set(name, { name, signIn: true });
      }
      const stale = snap.accounts.filter((a) => links.get(a.id)?.account && a.balanceDate && now() - a.balanceDate > STALE_MS && !signIn.has(a.org) && guessKind(a) !== 'retirement');
      return [...signIn.values(), ...stale.map((a) => ({ name: a.name, org: a.org, since: localDay(a.balanceDate) }))];
    },
  };
}
