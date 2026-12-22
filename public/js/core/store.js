// Records on this phone, and sync. Every record stays locked as the server has it and is opened only to be
// shown. A change waits here until it's sent; if another phone changed the record first, the two are merged
// field by field and sent again. After Lifehack's store.js, for three keys.
// Plan: docs/plan/10-write-rules-and-history.md, docs/plan/12-records-and-conventions.md
import { b64, randomBytes } from './crypto.js';
import { createClock } from './hlc.js';
import { lockRecord, openRecord } from './family-keys.js';
import { merge3 } from './merge.js';

const BATCH = 200, BATCH_BYTES = 1.5 * 1024 * 1024, TRIES = 4, MOVE_BATCH = 1000;
const err = (code) => Object.assign(new Error(code), { code });
const keyNumber = (ct) => (ct.startsWith('v1.') ? 1 : Number(ct.slice(1, ct.indexOf('.'))));

// `family` gives epoch() (the count of key and phone changes this phone last saw) and refresh() (get the newest).
export function createStore({ db, phone, api, family, now = () => Date.now() }) {
  let clock = null, running = null, queued = null;
  // While a screen is being made ready, everything it asks for comes from one reading of the database, until
  // something is saved
  let glancing = 0, once = null;
  const rows = () => (glancing ? (once ??= db.all('records')) : db.all('records'));
  const putRow = async (r) => { once = null; await db.put('records', r.id, r); once = null; };
  const base = (r) => ({ id: r.id, kind: r.kind, key: r.key, owners: r.owners });
  const lock = async (r, body) => (await lockRecord(phone.rings, base(r), body)).ct;
  // Opened ones are kept in memory, so a screen doesn't open thousands again at every sync; gone when the phone locks
  let kept = new Map(), rings = null;
  const open = async (r, ct = r.ct) => {
    if (!phone.rings) throw err('LOCKED');
    if (rings !== phone.rings) { kept = new Map(); rings = phone.rings; }
    if (ct !== r.ct) return openRecord(phone.rings, { ...base(r), ct });
    const had = kept.get(r.id);
    if (had?.ct === ct && had.key === r.key && had.owners.join() === r.owners.join()) return { ...had.body };
    const into = kept, body = await openRecord(phone.rings, { ...base(r), ct });
    into.set(r.id, { ct, key: r.key, owners: r.owners, body });
    return { ...body };
  };
  const from = (was) => (!was ? { base: '', baseCt: null } : was.dirty ? { base: was.base, baseCt: was.baseCt, baseOwners: was.baseOwners } : { base: was.hlc, baseCt: was.ct, baseOwners: was.owners });
  const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
  const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

  const store = {
    async glance(fn) { if (!glancing++) once = null; try { return await fn(); } finally { if (!--glancing) once = null; } },
    forget() { kept = new Map(); rings = null; },
    // The clock starts after the newest edit already here, so a slow clock never stamps one older than it has seen
    async start() {
      clock = createClock(phone.me.deviceId, now);
      const top = (await rows()).reduce((t, r) => (r.hlc > t ? r.hlc : t), '');
      if (top) clock.receive(top);
    },
    async put(kind, key, body, { id = b64(randomBytes(12)), owners = [] } = {}) {
      const was = await db.get('records', id);
      if (was && !was.deleted && was.key !== key) ({ key, owners } = was); // it moved while this was made ready; only move() changes a key
      const r = { id, kind, key, owners, deleted: false, dirty: 1, addedBy: was?.addedBy ?? phone.me.member, changedBy: phone.me.member, ...from(was), hlc: clock.now() };
      r.ct = await lock(r, body);
      await putRow(r);
      return id;
    },
    // Changes what's inside one, from how it is now: fn gives the new insides, or null for no change. Says if it did.
    async patch(id, fn) {
      const r = await db.get('records', id);
      if (!r || r.deleted) return false;
      const body = fn(await open(r));
      if (!body) return false;
      await store.put(r.kind, r.key, body, { id, owners: r.owners });
      return true;
    },
    async get(id) { const r = await db.get('records', id); return r && !r.deleted ? { ...(await open(r)), id } : null; },
    // Every record of a kind that this phone can open; archived ones only when asked for
    async list(kind, { archived = false } = {}) {
      const out = [];
      for (const r of await rows()) {
        if (r.kind !== kind || r.deleted) continue;
        try { const body = await open(r); if (archived || body.active !== false) out.push({ ...body, id: r.id }); } catch { /* a key this phone doesn't have yet */ }
      }
      return out;
    },
    // The same, each with its key, owners and who added it beside what's inside, archived ones included
    async rows(kind) {
      const out = [];
      for (const r of await rows()) {
        if (r.kind !== kind || r.deleted) continue;
        try { out.push({ ...base(r), addedBy: r.addedBy, body: await open(r) }); } catch { /* a key this phone doesn't have yet */ }
      }
      return out;
    },
    // Adults' phones only: the server refuses it from a kid's
    async remove(id) {
      const was = await db.get('records', id);
      if (was && !was.deleted) await putRow({ ...base(was), deleted: true, ct: null, dirty: 1, addedBy: was.addedBy, changedBy: phone.me.member, ...from(was), hlc: clock.now() });
    },
    // Everything here, for a backup: each record opened, and how many wouldn't open
    async everything() {
      const records = [];
      let unopened = 0;
      for (const r of await rows()) {
        if (r.deleted) continue;
        try { records.push({ ...base(r), hlc: r.hlc, addedBy: r.addedBy, changedBy: r.changedBy, body: await open(r) }); } catch { unopened++; }
      }
      return { records, unopened };
    },
    // What this phone knows of each record without opening it, deleted ones included
    known: async () => new Map((await rows()).map((r) => [r.id, { kind: r.kind, key: r.key, owners: r.owners, addedBy: r.addedBy, changedBy: r.changedBy, hlc: r.hlc, deleted: Boolean(r.deleted) }])),
    waiting: async () => (await rows()).filter((r) => r.dirty).length,
    // One sync at a time; one asked for meanwhile runs right after
    sync() {
      if (!running) { running = run().finally(() => { running = null; }); return running; }
      queued ||= running.catch(() => {}).then(() => { queued = null; return store.sync(); });
      return queued;
    },
    idle: () => running?.catch(() => {}),
    // Records to the other key, each with its whole history, all of them at once or none; adults' phones only.
    // build() says what they become, [{ id, key, owners, body }], and is asked again if anything changed meanwhile;
    // null: nothing to do. role() gives a role change that happens in the same step. Returns how many moved.
    async move(build, role) {
      for (let n = 1; ; n++) {
        await store.sync();
        const items = await build();
        if (!items || (!items.length && !role)) return 0;
        try { await swap(items, role && await role()); } catch (e) {
          if (e.code !== 'look_again' || n === TRIES) throw e;
          continue;
        }
        await store.sync().catch((e) => { if (e.code !== 'offline') throw e; }); // it's done; the next sync brings it
        return items.length;
      }
    },
  };

  async function swap(items, role) {
    const move = b64(randomBytes(12)), rowsOf = new Map(), next = new Map(items.map((i) => [i.id, i])), out = [];
    for (const i of items) {
      const r = await db.get('records', i.id);
      if (!r || r.dirty || r.deleted) throw err('look_again');
      rowsOf.set(i.id, r);
    }
    // An earlier version keeps its own owners; only the key it's locked with changes
    const again = async (v) => { const { id, kind } = rowsOf.get(v.id), { key } = next.get(id); return { id, hlc: v.hlc, key, ct: (await lockRecord(phone.rings, { id, kind, key, owners: v.owners }, await openRecord(phone.rings, { ...v, kind }))).ct }; };
    let bytes = 0;
    const send = async () => { if (out.length) await api('/api/move/part', { move, items: out.splice(0) }); bytes = 0; };
    const add = async (x) => { if (out.length === MOVE_BATCH || bytes + x.ct.length + 300 > BATCH_BYTES) await send(); out.push(x); bytes += x.ct.length + 300; };
    for (const i of items) {
      const r = rowsOf.get(i.id);
      await add(await again(r));
      const key = { id: i.id, kind: r.kind, key: i.key, owners: i.owners };
      await add({ ...key, hlc: clock.now(), base: r.hlc, ct: (await lockRecord(phone.rings, key, i.body)).ct });
    }
    const ids = [...next.keys()];
    for (let at = 0; at < ids.length; at += MOVE_BATCH) {
      for (let after, more = true; more;) {
        const got = await api('/api/move/history', { ids: ids.slice(at, at + MOVE_BATCH), after });
        for (const v of got.versions) await add(await again(v));
        ({ more } = got); after = got.versions.at(-1);
      }
    }
    await send();
    const finish = () => api('/api/move/finish', { move, count: items.length, ...(role && { role }) });
    await finish().catch((e) => { if (e.code !== 'offline') throw e; return finish(); }); // the answer may be all that was lost
  }

  async function run() {
    // The cursor counts only for the role it was reached with: a kid who becomes an adult was never sent the
    // money records before it, so their phone starts over
    let { role } = phone.me;
    let cursor = (await db.get('meta', 'cursorRole')) === role ? (await db.get('meta', 'cursor')) ?? 0 : 0, more = true, changed = 0;
    const tries = new Map();
    const again = (id) => { const n = (tries.get(id) ?? 0) + 1; tries.set(id, n); return n < TRIES; };
    for (;;) {
      const batch = [];
      let bytes = 0;
      for (const r of (await rows()).filter((x) => x.dirty && x.refused !== x.hlc && (tries.get(x.id) ?? 0) < TRIES).sort((a, b) => (a.hlc < b.hlc ? -1 : 1))) {
        if (batch.length === BATCH || (batch.length && bytes + (r.ct?.length ?? 0) > BATCH_BYTES)) break;
        // Locked with a key that has been replaced since: locked again with the newest one, the same edit
        if (r.ct && keyNumber(r.ct) !== phone.rings[r.key]?.version) { r.ct = await lock(r, await open(r)); await putRow(r); }
        batch.push(r); bytes += r.ct?.length ?? 0;
      }
      if (!batch.length && !more) break;
      const out = await api('/api/sync', { cursor, changes: batch.map((r) => ({ ...base(r), hlc: r.hlc, base: r.base, deleted: r.deleted, ct: r.ct ?? undefined })) });
      if (!phone.rings) throw Object.assign(new Error('LOCKED'), { code: 'LOCKED' });
      if (out.epoch !== family.epoch()) await family.refresh();

      const rejected = new Map(out.rejected.map((x) => [x.id, x])), refused = new Map(out.refused.map((x) => [x.id, x]));
      for (const sent of batch) {
        const r = await db.get('records', sent.id), no = refused.get(sent.id), why = no?.why, theirs = rejected.get(sent.id);
        if (theirs) {
          clock.receive(theirs.hlc);
          if (again(r.id)) { await settle(r, theirs); changed++; }
        } else if (why === 'old_key') again(r.id); // the newest key has come: sent again next time round
        // Someone's role changed: the same change, under the key its owners give it now
        else if (why === 'wrong_key') { if (again(r.id)) await putRow({ ...r, key: no.key, ct: await lock({ ...r, key: no.key }, await open(r)), baseCt: null }); }
        else if (why === 'old_stamp') { if (again(r.id)) await putRow({ ...r, hlc: clock.now() }); }
        else if (why) { if (r.hlc === sent.hlc) await putRow({ ...r, refused: r.hlc }); }
        else if (r.hlc === sent.hlc) await putRow({ ...r, dirty: 0, base: undefined, baseCt: undefined, baseOwners: undefined });
        else await putRow({ ...r, base: sent.hlc, baseCt: sent.ct, baseOwners: sent.owners }); // changed again while it was on its way
      }
      for (const x of out.changes) {
        if (x.gone) { await db.del('records', x.id); once = null; changed++; continue; } // now adults only
        clock.receive(x.hlc);
        const mine = await db.get('records', x.id);
        if (mine?.dirty) continue; // this phone's change goes next, and is merged with this one
        if (!mine || mine.hlc !== x.hlc) changed++;
        await putRow(fresh(x));
      }
      cursor = out.cursor; more = out.more;
      if (phone.me.role !== role) { ({ role } = phone.me); cursor = 0; more = true; }
      await db.put('meta', 'cursor', cursor);
      await db.put('meta', 'cursorRole', role);
    }
    await db.put('meta', 'lastSync', now());
    return { changed };
  }

  const fresh = (x) => ({ ...base(x), hlc: x.hlc, deleted: x.deleted, ct: x.ct, addedBy: x.addedBy, changedBy: x.changedBy, dirty: 0 });
  // The server has another version of a record changed here. Both changed it: merged. One deleted it: the change is kept.
  async function settle(r, theirs) {
    if (r.deleted) return putRow(fresh(theirs));
    const ours = await open(r), was = r.baseOwners ?? r.owners;
    // Owners changed here stay changed, unless it has moved to the other key since: its owners go with its key
    const moved = !theirs.deleted && theirs.key !== r.key;
    const owners = moved || same([...was].sort(), [...r.owners].sort()) ? theirs.owners : r.owners;
    let body = ours;
    if (!theirs.deleted) {
      const before = r.baseCt ? await open({ ...r, owners: was }, r.baseCt).catch(() => undefined) : undefined, saved = await openRecord(phone.rings, theirs);
      body = merge3(before, ours, saved);
      // Nothing of ours is left to add, as when two phones save the same bank answer
      if (same(body, saved) && same([...owners].sort(), [...theirs.owners].sort())) return putRow(fresh(theirs));
    }
    const next = { ...fresh(theirs), key: theirs.deleted ? r.key : theirs.key, owners, deleted: false, dirty: 1, changedBy: phone.me.member, base: theirs.hlc, baseCt: theirs.ct, hlc: clock.now() };
    next.ct = await lock(next, body);
    return putRow(next);
  }
  return store;
}
