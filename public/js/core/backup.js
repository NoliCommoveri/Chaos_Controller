// Backup and restore, on an adult's phone. A backup is one locked file holding every record this phone can open.
// Restoring lists what's in the file and no longer in the app, and adds back what was chosen (decision 155);
// anything still in the app is left as it is. A family set up again from nothing has new member numbers, so
// people are matched by name and every record is pointed at the new ones.
// Plan: docs/plan/12-records-and-conventions.md (Backup and restore)
import * as k from './family-keys.js';

const err = (code) => Object.assign(new Error(code), { code });
const changedAt = (hlc) => Number(hlc.slice(0, 13));
// Kinds locked by whether an owner is a kid, as worker/src/rules.js has them
export const BY_OWNER = { account: 'kidsMoney', transaction: 'kidsMoney', appUsage: 'family' };
// Every id or member number in `ids` replaced, wherever it stands in a record
const repoint = (x, ids) => (typeof x === 'string' ? ids.get(x) ?? x : Array.isArray(x) ? x.map((y) => repoint(y, ids))
  : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([n, y]) => [n, repoint(y, ids)])) : x);

export function createBackup({ db, phone, family, store, people, now = () => Date.now() }) {
  return {
    last: async () => (await db.get('meta', 'lastBackup')) ?? 0,
    // The file, and how many records it holds. `made` is called once it has been handed to the person.
    async make() {
      const { records, unopened } = await store.everything(), at = now(), look = family.look();
      const file = await k.sealBackup(phone.rings, look, { members: look.members.map(({ id, role }) => ({ id, role })), records }, at);
      return { text: JSON.stringify(file), at, count: records.length, unopened };
    },
    made: (at) => db.put('meta', 'lastBackup', at),

    parse(text) {
      let f = null;
      try { f = JSON.parse(text); } catch { /* refused below */ }
      const whole = f?.app === 'chaos-backup' && typeof f.familyId === 'string' && f.code && f.money && typeof f.data === 'string';
      if (!whole) throw err('not_a_backup');
      if (f.format !== 1) throw err('newer_backup');
      return f;
    },
    // What's in the file and no longer in the app. The phone must have just synced, or something that only hasn't
    // arrived yet would look missing. Throws 'need_code' when this phone's keys don't open the file.
    async open(f, code) {
      let got;
      try { got = await k.openBackup(phone.rings, f, code); } catch (e) {
        if (e.message === 'NEED_CODE') throw err('need_code');
        throw err(code ? 'wrong_code' : 'not_a_backup');
      }
      const known = await store.known(), here = new Set(family.look().members.map((m) => m.id)), me = phone.me.member;
      const now = (await store.list('person', { archived: true })).filter((p) => p.household);
      // Starting activities nobody has changed give way to the ones in the file, their subjects included
      const fresh = new Set((await store.rows('logType')).filter((r) => r.body.start).map((r) => r.id));
      const ids = new Map();
      for (const { id, body } of got.records.filter((r) => r.kind === 'person' && r.body.household && !here.has(r.body.member))) {
        const same = now.find((p) => p.name.toLowerCase() === body.name.toLowerCase() && ![...ids.values()].includes(p.id));
        if (same) ids.set(id, same.id).set(body.member, same.member);
      }
      const absent = got.records.filter((r) => {
        const row = known.get(r.id), owners = r.owners.map((o) => ids.get(o) ?? o);
        if ((row && !row.deleted && !(fresh.has(r.id) && !r.body.start)) || ids.has(r.id)) return false;
        if (r.body.gone?.state === 'deleted') return false; // already deleted when the backup was made
        if (r.kind === 'gameGuess') return false; // the moves of a game; its scores are what's kept
        if (r.kind === 'dinner' && r.body.active === false) return false; // a night that was cleared
        if (r.kind === 'transaction' && r.body.source === 'bank' && row) return false; // a pending charge the bank has since replaced
        if (r.kind === 'giftNote' && owners.includes(me)) return false; // hidden from the person it's about (decision 11)
        if (r.kind === 'suggestion' && (r.body.active === false || got.records.some((x) => x.body.suggestion === r.id))) return false; // settled or taken back
        return r.kind !== 'appUsage' || owners[0] === me; // saved only by that person's own phone
      }).map((r) => ({ ...r, deletedAt: known.get(r.id)?.deleted ? changedAt(known.get(r.id).hlc) : null, changedAt: changedAt(r.hlc) }));
      // What comes back with its account, not listed by itself: its transactions, and which bank account it is. The
      // categories too, which transactions name, and the nights of the dinner planner. Activity
      // entries too, with their activity or in a family set up again; one deleted by itself is listed. Suggestions still waiting.
      const gone = new Set(absent.filter((r) => ['account', 'logType'].includes(r.kind)).map((r) => r.id));
      const isAlong = (r) => ['bankLink', 'category', 'dinner', 'suggestion'].includes(r.kind) || (r.kind === 'transaction' && gone.has(r.body.account)) || (r.kind === 'log' && (gone.has(r.body.type) || !known.has(r.id)));
      return { at: f.at, items: absent.filter((r) => !isAlong(r)), along: absent.filter(isAlong), ids, roles: new Map(got.members.map((m) => [m.id, m.role])) };
    },
    // Adds back the chosen ones; returns how many. One whose owner is neither here nor chosen is left out.
    async restore({ items, along, ids, roles }, chosen) {
      const known = await store.known(), has = (id) => chosen.has(id) || (known.has(id) && !known.get(id).deleted);
      const picked = [...items.filter((r) => chosen.has(r.id)), ...along.filter((r) => (r.body.account ? has(r.body.account) : r.kind === 'log' ? has(r.body.type) : true))];
      let n = 0;
      // People first: they get member numbers, which the rest name
      picked.sort((a, b) => (b.kind === 'person') - (a.kind === 'person'));
      for (const r of picked) {
        let { body } = r;
        if (r.kind === 'person' && body.household && !family.look().members.some((m) => m.id === body.member)) {
          ids.set(body.member, await people.newMember(roles.get(body.member) ?? 'kid'));
          body = { ...body, phones: {} };
        }
        const members = new Map(family.look().members.map((m) => [m.id, m.role])), owners = r.owners.map((o) => ids.get(o) ?? o);
        if (!owners.every((o) => members.has(o))) continue;
        // A deleted record comes back under the key it had last; a kid's account is locked by who is a kid today
        const byOwner = BY_OWNER[r.kind] && (owners.some((o) => members.get(o) === 'kid') ? BY_OWNER[r.kind] : 'money');
        await store.put(r.kind, known.get(r.id)?.key ?? byOwner ?? r.key, repoint(body, ids), { id: r.id, owners });
        if (chosen.has(r.id)) n++;
      }
      return n;
    },
  };
}
