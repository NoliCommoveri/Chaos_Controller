// Moving records to the other key, with their history: an account, its transactions, and whatever else is locked by
// whether an owner is a kid; and a business or location, by whether kids can see it. An adult's phone sends every version locked again, in parts no phone sees; finishing
// swaps them all, with a role change if there is one, or nothing. If anything changed meanwhile the phone starts
// again. Plan: docs/plan/09-keys-and-phones.md (When a record changes keys)
import { fail, json, phoneOf, readBody, text } from './lib/api.js';
import { DAY } from './lib/util.js';
import { epochOf, roleChange, rosterEntry } from './family.js';
import { KINDS } from './rules.js';
import { CT, ID, MAX_CT, PAGE_BYTES, STAMP, versionOf } from './sync.js';

export const MAX_ITEMS = 1000;
const HISTORY_PAGE = 1000;
const KID_KEY = JSON.stringify(Object.fromEntries(Object.entries(KINDS).filter(([, k]) => k.kidOwned).map(([n, k]) => [n, k.kidOwned])));

// The earlier versions of many records, a page at a time
export async function moveHistory(request, env) {
  await phoneOf(request, env, { adult: true });
  const b = await readBody(request), ids = Array.isArray(b.ids) ? b.ids : [];
  if (ids.length > MAX_ITEMS || !ids.every((id) => ID.test(id))) fail(400, 'bad_request');
  const { results } = await env.DB.prepare('SELECT record, hlc, key_name, key_version, owners, ct FROM history WHERE record IN (SELECT value FROM json_each(?1)) AND (record, hlc) > (?2, ?3) ORDER BY record, hlc LIMIT ?4')
    .bind(JSON.stringify(ids), String(b.after?.id ?? ''), String(b.after?.hlc ?? ''), HISTORY_PAGE + 1).all();
  const page = [];
  let bytes = 0;
  for (const h of results) {
    bytes += h.ct.length + 200;
    if (page.length === HISTORY_PAGE || (page.length && bytes > PAGE_BYTES)) break;
    page.push({ id: h.record, hlc: h.hlc, key: h.key_name, version: h.key_version, owners: JSON.parse(h.owners), ct: h.ct });
  }
  return json({ versions: page, more: page.length < results.length });
}

export async function movePart(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request), move = `${me.id}:${text(b.move, 40)}`, now = Date.now();
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > MAX_ITEMS) fail(400, 'bad_request');
  const rows = b.items.map((i) => {
    const isNew = i?.base !== undefined;
    const ok = i && ID.test(i.id) && STAMP.test(i.hlc) && Number(i.hlc.slice(0, 13)) < now + DAY && typeof i.key === 'string' && typeof i.ct === 'string' && i.ct.length <= MAX_CT && CT.test(i.ct)
      && (!isNew || (STAMP.test(i.base) && i.hlc > i.base && Array.isArray(i.owners) && i.owners.every((o) => typeof o === 'string') && new Set(i.owners).size === i.owners.length));
    if (!ok) fail(400, 'bad_request');
    return [i.id, i.hlc, isNew ? 1 : 0, isNew ? i.base : null, i.key, versionOf(i.ct), isNew ? JSON.stringify([...i.owners].sort()) : null, i.ct];
  });
  await clearMoves(env, now);
  await env.DB.prepare(`INSERT INTO move_parts (move, record, hlc, is_new, base, key_name, key_version, owners, ct, created_at)
    SELECT ?1, ${rows[0].map((_, n) => `json_extract(value, '$[${n}]')`).join(', ')}, ?3 FROM json_each(?2) WHERE true
    ON CONFLICT (move, record, hlc) DO UPDATE SET is_new = excluded.is_new, base = excluded.base, key_name = excluded.key_name, key_version = excluded.key_version, owners = excluded.owners, ct = excluded.ct`)
    .bind(move, JSON.stringify(rows), now).run();
  return json({ ok: true });
}

// Parts never finished, and finished moves nobody will ask about again
export const clearMoves = (env, now = Date.now()) => env.DB.batch([
  env.DB.prepare('DELETE FROM move_parts WHERE created_at < ?1').bind(now - DAY),
  env.DB.prepare('DELETE FROM moves WHERE at < ?1').bind(now - DAY),
]);

// `count` records become their new version; `role`, when there is one, is what /api/members/role takes.
export async function moveFinish(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request), move = `${me.id}:${text(b.move, 40)}`, now = Date.now();
  if (!Number.isInteger(b.count) || b.count < 0 || (!b.count && !b.role)) fail(400, 'bad_request');
  if (await env.DB.prepare('SELECT 1 FROM moves WHERE id = ?1').bind(move).first()) return json({ ok: true }); // the answer was lost on the way
  const { results } = await env.DB.prepare(`SELECT p.key_name, p.owners, r.kind, r.key_name AS was,
      EXISTS (SELECT 1 FROM move_parts o WHERE o.move = p.move AND o.record = p.record AND o.key_name != p.key_name) AS mixed
    FROM move_parts p JOIN records r ON r.id = p.record WHERE p.move = ?1 AND p.is_new = 1`).bind(move).all();
  if (results.length !== b.count) fail(409, 'look_again');
  const members = new Set((await env.DB.prepare('SELECT id FROM members').all()).results.map((m) => m.id));
  for (const p of results) {
    const rule = KINDS[p.kind], owners = JSON.parse(p.owners);
    if (!(rule?.kidOwned ? owners.length : rule?.moves && !owners.length && rule.keys.includes(p.key_name)) || p.mixed || !owners.every((o) => members.has(o))) fail(400, 'bad_request');
    if (p.key_name === p.was) fail(409, 'look_again');
  }
  const role = b.role ? await roleChange(env, me, b.role) : null;
  if (role && b.role.epoch !== await epochOf(env)) fail(409, 'look_again');

  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  // Locked by who owns it, after the swap: a record that isn't under the key its owners give it stops everything
  const wrong = `r.deleted = 0 AND json_extract(?2, '$.' || r.kind) IS NOT NULL AND r.key_name !=
    CASE WHEN EXISTS (SELECT 1 FROM json_each(r.owners) o JOIN members m ON m.id = o.value WHERE m.role = 'kid') THEN json_extract(?2, '$.' || r.kind) ELSE 'money' END`;
  try {
    await env.DB.batch([
      // Everything is still as the phone saw it: each record's version, all of its history, and the newest keys
      q(`INSERT INTO moves (id, ok, at) SELECT ?1, CASE WHEN
          NOT EXISTS (SELECT 1 FROM move_parts p LEFT JOIN records r ON r.id = p.record AND r.hlc = p.base AND r.deleted = 0 WHERE p.move = ?1 AND p.is_new = 1 AND r.id IS NULL)
          AND NOT EXISTS (SELECT 1 FROM move_parts p LEFT JOIN move_parts o ON o.move = p.move AND o.record = p.record AND o.hlc = p.base AND o.is_new = 0 WHERE p.move = ?1 AND p.is_new = 1 AND o.hlc IS NULL)
          AND NOT EXISTS (SELECT 1 FROM move_parts p JOIN history h ON h.record = p.record LEFT JOIN move_parts o ON o.move = p.move AND o.record = h.record AND o.hlc = h.hlc AND o.is_new = 0 WHERE p.move = ?1 AND p.is_new = 1 AND o.hlc IS NULL)
          AND NOT EXISTS (SELECT 1 FROM move_parts p LEFT JOIN key_versions k ON k.name = p.key_name AND k.version = p.key_version WHERE p.move = ?1 AND k.name IS NULL)
        THEN 1 ELSE 0 END, ?2`, move, now),
      ...(role ? [rosterEntry(env, b.role.epoch, role.entry), ...role.stmts] : []),
      q('UPDATE history SET key_name = p.key_name, key_version = p.key_version, ct = p.ct FROM move_parts p WHERE p.move = ?1 AND p.is_new = 0 AND history.record = p.record AND history.hlc = p.hlc', move),
      // The version each one had joins its history, as with any change; family-key records keep none
      q(`INSERT INTO history (record, hlc, key_name, key_version, owners, changed_by, ct, saved_at)
        SELECT r.id, r.hlc, o.key_name, o.key_version, r.owners, r.changed_by, o.ct, r.updated_at FROM move_parts p JOIN records r ON r.id = p.record JOIN move_parts o ON o.move = p.move AND o.record = p.record AND o.hlc = p.base
        WHERE p.move = ?1 AND p.is_new = 1 AND p.key_name != 'family'`, move),
      q(`UPDATE records SET seq = (SELECT seq FROM family) + p.n, key_name = p.key_name, key_version = p.key_version, owners = p.owners, changed_by = ?2, hlc = p.hlc, ct = p.ct, updated_at = ?3,
          left_seq = CASE WHEN p.key_name = 'money' THEN (SELECT seq FROM family) + p.n END
        FROM (SELECT *, ROW_NUMBER() OVER (ORDER BY record) AS n FROM move_parts WHERE move = ?1 AND is_new = 1) p WHERE records.id = p.record`, move, me.member, now),
      q('UPDATE family SET seq = seq + ?1', b.count),
      q(`UPDATE moves SET ok = 0 WHERE id = ?1 AND EXISTS (SELECT 1 FROM records r WHERE r.id IN (SELECT record FROM move_parts WHERE move = ?1 AND is_new = 1) AND ${wrong})`, move, KID_KEY),
      ...(role ? [q(`UPDATE moves SET ok = 0 WHERE id = ?1 AND EXISTS (SELECT 1 FROM records r, json_each(r.owners) w WHERE w.value = ?3 AND ${wrong})`, move, KID_KEY, role.entry.member)] : []),
      q('DELETE FROM move_parts WHERE move = ?1', move),
    ]);
  } catch (err) {
    if (await env.DB.prepare('SELECT 1 FROM moves WHERE id = ?1').bind(move).first()) return json({ ok: true });
    if (/constraint/i.test(String(err?.message))) fail(409, 'look_again');
    throw err;
  }
  return json({ ok: true });
}
