// Sync: a phone sends its changes and gets everything after its cursor that its keys can open. Each change
// is checked against the write rules, stamped with who sent it, and saved only if the phone started from
// the version saved now; otherwise the saved version goes back for the phone to merge. Money records keep
// every version they replace. Plan: docs/plan/10-write-rules-and-history.md
import { fail, json, phoneOf, readBody } from './lib/api.js';
import { DAY } from './lib/util.js';
import { epochOf } from './family.js';
import { keyFor, refusal } from './rules.js';

export const MAX_CHANGES = 200;
export const MAX_CT = 64 * 1024;
export const PAGE = 500;
export const PAGE_BYTES = 1.5 * 1024 * 1024;
export const ID = /^[\w-]{8,64}$/;
export const STAMP = /^\d{13}-\d{5}-[\w-]{1,40}$/;

export const CT = /^(v1|k[1-9]\d{0,8})\.[\w-]+$/;
export const versionOf = (ct) => (ct.startsWith('v1.') ? 1 : Number(ct.slice(1, ct.indexOf('.'))));

const shown = (r) => ({ id: r.id, seq: r.seq, kind: r.kind, key: r.key_name, version: r.key_version, owners: JSON.parse(r.owners), addedBy: r.added_by, changedBy: r.changed_by, hlc: r.hlc, deleted: Boolean(r.deleted), ct: r.ct });

// What a kid's phone is told of a record that moved to the money key: it's gone, and nothing else about it
const left = (r) => ({ id: r.id, seq: r.at, kind: r.kind, key: 'kidsMoney', owners: [], hlc: '0000000000000-00000-gone', deleted: true, ct: null, gone: true });

// A change in the shape every record has, or null.
function parse(c, members, now) {
  const owners = Array.isArray(c?.owners) ? c.owners : [];
  const ok = c && ID.test(c.id) && typeof c.kind === 'string' && typeof c.key === 'string' && STAMP.test(c.hlc) && (c.base === '' || STAMP.test(c.base))
    && Number(c.hlc.slice(0, 13)) < now + DAY // a phone whose clock is far ahead would outrank every later edit
    && owners.every((o) => members.has(o)) && new Set(owners).size === owners.length
    && (c.deleted ? true : typeof c.ct === 'string' && c.ct.length <= MAX_CT && CT.test(c.ct));
  if (!ok) return null;
  const version = c.deleted ? null : versionOf(c.ct);
  return { id: c.id, kind: c.kind, key: c.key, owners: [...owners].sort(), hlc: c.hlc, base: c.base, deleted: Boolean(c.deleted), ct: c.deleted ? null : c.ct, version };
}

export async function sync(request, env) {
  const me = await phoneOf(request, env);
  const b = await readBody(request), now = Date.now();
  const cursor = Number.isInteger(b.cursor) && b.cursor >= 0 ? b.cursor : 0;
  const changes = Array.isArray(b.changes) ? b.changes : [];
  if (changes.length > MAX_CHANGES) fail(413, 'too_many_changes');
  const members = new Map((await env.DB.prepare('SELECT id, role FROM members').all()).results.map((m) => [m.id, m.role]));
  const versions = new Map((await env.DB.prepare('SELECT name, version FROM key_versions').all()).results.map((k) => [k.name, k.version]));
  const rowsById = async (ids) => new Map(ids.length ? (await env.DB.prepare('SELECT * FROM records WHERE id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all()).results.map((r) => [r.id, r]) : []);

  const isKid = (m) => members.get(m) === 'kid';
  const refused = [], rejected = [], tried = new Map(), stmts = [];
  const saved = await rowsById(changes.map((c) => c?.id).filter((id) => typeof id === 'string'));
  for (const c of changes) {
    const rec = parse(c, members, now);
    const no = (why) => refused.push({ id: String(c?.id ?? '').slice(0, 64), why });
    if (!rec || tried.has(rec.id)) { no('bad_record'); continue; }
    const row = saved.get(rec.id), cur = row && { ...row, owners: JSON.parse(row.owners) };
    const why = refusal({ me: me.member, role: me.role, rec, cur, isKid });
    // It moved to the other key: the phone gets it back, and puts its change onto it
    if (why === 'other_key') { rejected.push(shown(row)); continue; }
    if (why === 'wrong_key') { refused.push({ id: rec.id, why, key: keyFor(rec, isKid) }); continue; }
    if (why) { no(why); continue; }
    if (cur && cur.hlc === rec.hlc && cur.changed_by === me.member) continue; // saved already; the answer was lost on the way
    if ((cur?.hlc ?? '') !== rec.base) { if (cur) rejected.push(shown(row)); else no('gone'); continue; }
    if (cur && rec.hlc <= cur.hlc) { no('old_stamp'); continue; }
    if (!rec.deleted && rec.version !== versions.get(rec.key)) { no('old_key'); continue; }
    tried.set(rec.id, rec);
    const q = (sql, ...a) => stmts.push(env.DB.prepare(sql).bind(...a));
    const owners = JSON.stringify(rec.owners), version = rec.version ?? cur.key_version;
    // Each step holds only while the saved version is the one the rules were checked against.
    if (cur) {
      if (rec.key !== 'family') q('INSERT INTO history (record, hlc, key_name, key_version, owners, changed_by, ct, saved_at) SELECT id, hlc, key_name, key_version, owners, changed_by, ct, updated_at FROM records WHERE id = ?1 AND hlc = ?2 AND ct IS NOT NULL', rec.id, cur.hlc); // a deleted one has nothing to keep
      q('UPDATE records SET seq = (SELECT seq FROM family) + 1, key_version = ?3, owners = ?4, changed_by = ?5, hlc = ?6, deleted = ?7, ct = ?8, updated_at = ?9, key_name = ?10 WHERE id = ?1 AND hlc = ?2',
        rec.id, cur.hlc, version, owners, me.member, rec.hlc, rec.deleted ? 1 : 0, rec.ct, now, rec.key);
    } else {
      q('INSERT INTO records (id, seq, kind, key_name, key_version, owners, added_by, changed_by, hlc, ct, updated_at) VALUES (?1, (SELECT seq FROM family) + 1, ?2, ?3, ?4, ?5, ?6, ?6, ?7, ?8, ?9) ON CONFLICT (id) DO NOTHING',
        rec.id, rec.kind, rec.key, version, owners, me.member, rec.hlc, rec.ct, now);
    }
    q('UPDATE family SET seq = MAX(seq, (SELECT seq FROM records WHERE id = ?1))', rec.id);
  }
  stmts.push(env.DB.prepare('UPDATE phones SET last_sync_at = ?1 WHERE id = ?2').bind(now, me.id));
  await env.DB.batch(stmts);
  // Another phone may have saved one of these at the same moment: that one goes back to be merged.
  for (const [id, row] of await rowsById([...tried.keys()])) {
    if (row.hlc === tried.get(id).hlc && row.changed_by === me.member) continue;
    if (me.role === 'kid' && row.key_name === 'money') refused.push({ id, why: 'not_allowed' });
    else rejected.push(shown(row));
  }

  // A kid's phone is never sent a money-key record, not even locked; of one that was theirs to see, that it's gone.
  const epoch = await epochOf(env);
  const { results } = await env.DB.prepare(me.role === 'kid'
    ? "SELECT *, CASE WHEN key_name = 'money' THEN left_seq ELSE seq END AS at FROM records WHERE (seq > ?1 AND key_name != 'money') OR (left_seq > ?1 AND key_name = 'money') ORDER BY at LIMIT ?2"
    : 'SELECT *, seq AS at FROM records WHERE seq > ?1 ORDER BY seq LIMIT ?2').bind(cursor, PAGE + 1).all();
  const page = [];
  let bytes = 0;
  for (const r of results) {
    bytes += (r.ct?.length ?? 0) + 300;
    if (page.length === PAGE || (page.length && bytes > PAGE_BYTES)) break;
    page.push(me.role === 'kid' && r.key_name === 'money' ? left(r) : shown(r));
  }
  return json({ cursor: page.length ? page.at(-1).seq : cursor, more: page.length < results.length, changes: page, rejected, refused, epoch });
}

// Every earlier version of a money record, newest first. Whoever may see the record sees its history.
export async function history(request, env) {
  const me = await phoneOf(request, env);
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const row = await env.DB.prepare('SELECT * FROM records WHERE id = ?1').bind(id).first();
  if (!row || (me.role === 'kid' && row.key_name === 'money')) fail(404, 'not_found');
  const { results } = await env.DB.prepare('SELECT * FROM history WHERE record = ?1 ORDER BY hlc DESC').bind(id).all();
  return json({ versions: results.filter((h) => me.role === 'adult' || h.key_name !== 'money').map((h) => ({ id, kind: row.kind, key: h.key_name, version: h.key_version, owners: JSON.parse(h.owners), changedBy: h.changed_by, hlc: h.hlc, ct: h.ct })) });
}
