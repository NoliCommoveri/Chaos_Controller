// Businesses on this phone: the one list charges and Eating Out nights point at by id, never by a copied name. A
// business: { name, phone, web, category (a category's id), words (in-store charge descriptors), online }. Kids can see
// is which key it's locked with: on, the kids' money key; off, the money key, so turning it on or off moves it with its
// history and needs a connection (decision 189). `after` links charges and nights again once the list changes.
// Which charge belongs to which: js/shared/charge-match.js. Plan: docs/plan/13-businesses-and-locations.md
import { sha256b64 } from './crypto.js';

const V = 1, M = () => globalThis.CC.charges;
const FIELDS = ['name', 'phone', 'web', 'category', 'words', 'online'];
const pick = (v) => Object.fromEntries(FIELDS.map((k) => [k, v[k]]));
const keyFor = (kids) => (kids ? 'kidsMoney' : 'money');
// Its id comes from its name, so two phones adding the same one save one
export const idFor = async (name) => (await sha256b64('business|' + (M().squash(name) || name.toLowerCase()))).slice(0, 32);
const deleted = (r) => r.body.gone?.state === 'deleted';
export const inUse = (r) => r.body.active !== false;

// Which business each charge is with: those in use first, then archived ones, which keep the charges they had
export const matcher = (rows) => {
  const l = rows.filter((r) => !deleted(r)).map((r) => ({ id: r.id, words: r.body.words, online: r.body.online, used: inUse(r) })), used = l.filter((b) => b.used), kept = l.filter((b) => !b.used);
  return (lines) => (M().match(used, lines) ?? M().match(kept, lines))?.id;
};

export function createBusinesses({ store, after = () => 0 }) {
  const row = async (id) => (await store.rows('business')).find((r) => r.id === id);
  const shown = (r) => ({ id: r.id, ...pick(r.body), words: r.body.words ?? [], online: r.body.online ?? [], kids: r.key === 'kidsMoney' });
  async function write(id, v) {
    const r = await row(id), key = keyFor(v.kids);
    if (r.key === key) await store.patch(id, (b) => ({ ...b, ...pick(v) }));
    else await store.move(async () => { const x = await row(id); return !x || x.key === key ? null : [{ id, key, owners: [], body: { ...x.body, ...pick(v) } }]; });
    await after();
  }
  const b = {
    // Those in use that this phone can open
    list: async () => (await store.rows('business')).filter(inUse).map(shown),
    // v: the fields and kids. Returns the undo
    async add(v) {
      const own = await idFor(v.name), had = (await store.known()).get(own);
      const id = await store.put('business', keyFor(v.kids), { v: V, active: true, ...pick(v) }, !had || had.deleted ? { id: own } : {});
      await after();
      return async () => { await store.remove(id); await after(); };
    },
    async change(id, v) {
      const was = shown(await row(id));
      await write(id, { ...was, ...v });
      return () => write(id, was);
    },
    // What names it, past ones too, a purchase and its charge once: [['Transactions', 16], ['Dinners', 1]]
    async links(id) {
      const n = async (kind) => (await store.rows(kind)).filter((r) => r.body.business === id && !r.body.charge && (kind === 'transaction' || r.body.active !== false)).length;
      return [['Transactions', await n('transaction')], ['Dinners', await n('dinner')]].filter(([, x]) => x);
    },
    // Another takes the place of one being deleted, with the charge descriptors it doesn't have yet, so charges follow.
    // They're noted on the one that goes, which takes them back if it's restored. Returns the undo.
    async merge(id, to) {
      const [a, t] = [await row(id), await row(to)], undo = [];
      const change = async (x, next, was) => { await store.patch(x, (o) => ({ ...o, ...next })); undo.push(() => store.patch(x, (o) => ({ ...o, ...was }))); };
      for (const kind of ['transaction', 'dinner']) for (const r of await store.rows(kind)) if (r.body.business === id) await change(r.id, { business: to }, { business: id });
      const joined = M().joined(t.body, a.body), had = (k) => new Set((t.body[k] ?? []).map(M().squash));
      await change(to, joined, { words: t.body.words, online: t.body.online });
      await change(id, { gave: { to, words: joined.words.filter((w) => !had('words').has(M().squash(w))), online: joined.online.filter((w) => !had('online').has(M().squash(w))) } }, { gave: undefined });
      return async () => { for (const f of undo.reverse()) await f(); };
    },
    after,
  };
  return b;
}
