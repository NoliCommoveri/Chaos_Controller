// The family's roster and keys: setup, members, adding and removing phones, and the recovery code. The
// server only stores keys that phones locked; it can open none of them.
// Plan: docs/plan/09-keys-and-phones.md
import { MIN, HOUR, timingSafeEqual } from './lib/util.js';
import { KINDS } from './rules.js';
import { fail, json, lockedKeys, overLimit, phoneOf, publicKey, randomId, readBody, sha256, text } from './lib/api.js';
import { bankAgain } from './bank.js';

export const KEYS_FOR = { adult: ['family', 'kidsMoney', 'money'], kid: ['family', 'kidsMoney'] };
export const ADD_WINDOW = 10 * MIN;
export const MAX_WAITING = 5;
const CODE_LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const familyRow = (env) => env.DB.prepare('SELECT * FROM family').first();
export const epochOf = async (env) => (await env.DB.prepare('SELECT MAX(n) AS n FROM roster_log').first()).n ?? 0;
export const isSetUp = async (env) => Boolean(await env.DB.prepare('SELECT one FROM family').first());

// Runs a change to who holds keys. `epoch` is the count the phone worked from: if anything changed since,
// or changes at the same moment, nothing is saved and the phone looks again.
export const rosterEntry = (env, epoch, { what, member = null, phone = null, by = null }) => env.DB.prepare('INSERT INTO roster_log (n, what, member, phone, by_member, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(epoch + 1, what, member, phone, by, Date.now());
async function changeRoster(env, epoch, entry, stmts) {
  if (epoch !== await epochOf(env)) fail(409, 'look_again');
  try {
    await env.DB.batch([rosterEntry(env, epoch, entry), ...stmts]);
  } catch (err) {
    if (epoch !== await epochOf(env)) fail(409, 'look_again');
    throw err;
  }
}
const saveWraps = (env, holder, wraps) => Object.entries(wraps).map(([name, data]) => env.DB.prepare(
  'INSERT INTO key_wraps (name, holder, data) VALUES (?1, ?2, ?3) ON CONFLICT (name, holder) DO UPDATE SET data = excluded.data').bind(name, holder, data));

// ---------- setup ----------
// Only whoever holds the /ops password can set up the family: /ops shows this code, good for an hour.
const cleanCode = (v) => String(v ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
export async function newSetupCode(env) {
  if (await isSetUp(env)) return null;
  const code = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => CODE_LETTERS[b % 32]).join('');
  await env.DB.prepare('INSERT INTO setup_code (one, hash, expires_at) VALUES (1, ?1, ?2) ON CONFLICT (one) DO UPDATE SET hash = excluded.hash, expires_at = excluded.expires_at').bind(await sha256(code), Date.now() + HOUR).run();
  return `${code.slice(0, 4)} ${code.slice(4)}`;
}

export async function setUp(request, env) {
  const b = await readBody(request);
  if (await overLimit(request, env, 'setup', 10)) fail(429, 'too_many_tries');
  if (await isSetUp(env)) fail(409, 'already_set_up');
  const row = await env.DB.prepare('SELECT hash, expires_at FROM setup_code').first();
  if (!row || row.expires_at < Date.now() || !timingSafeEqual(row.hash, await sha256(cleanCode(b.code)))) fail(403, 'wrong_code');
  const wraps = lockedKeys(b.wraps, KEYS_FOR.adult), recovery = lockedKeys(b.recovery, KEYS_FOR.adult);
  const member = randomId(9), phone = randomId(12), token = randomId(32), now = Date.now();
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  await changeRoster(env, 0, { what: 'setup', member, phone, by: member }, [
    q('INSERT INTO family (one, id, lookup_hash, lock, drop_public, drop_private, created_at) VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6)',
      text(b.familyId, 32), await sha256(text(b.lookup, 64)), text(b.lock, 300), publicKey(b.drop?.public), text(b.drop?.private, 600), now),
    q("INSERT INTO members (id, role, created_at) VALUES (?1, 'adult', ?2)", member, now),
    q('INSERT INTO phones (id, token_hash, public_key, member, created_at, approved_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)', phone, await sha256(token), publicKey(b.publicKey), member, now),
    ...KEYS_FOR.adult.map((n) => q('INSERT INTO key_versions (name, version) VALUES (?1, 1)', n)),
    ...saveWraps(env, phone, wraps), ...saveWraps(env, 'recovery', recovery),
    env.DB.prepare('DELETE FROM setup_code'),
  ]);
  return json({ member, phone, token });
}

// ---------- what a phone needs to know ----------
async function keyState(env, names) {
  const versions = {}, chain = Object.fromEntries(names.map((n) => [n, {}]));
  for (const r of (await env.DB.prepare('SELECT name, version FROM key_versions').all()).results) if (names.includes(r.name)) versions[r.name] = r.version;
  for (const r of (await env.DB.prepare('SELECT name, version, data FROM key_chain').all()).results) if (names.includes(r.name)) chain[r.name][r.version] = r.data;
  return { versions, chain };
}
async function wrapsOf(env, holder, names) {
  const { results } = await env.DB.prepare('SELECT name, data FROM key_wraps WHERE holder = ?1').bind(holder).all();
  return Object.fromEntries(results.filter((r) => names.includes(r.name)).map((r) => [r.name, JSON.parse(r.data)]));
}
const membersOf = async (env) => (await env.DB.prepare('SELECT m.id, m.role, EXISTS (SELECT 1 FROM phones p WHERE p.member = m.id AND p.approved_at IS NOT NULL AND p.removed_at IS NULL) AS has FROM members m ORDER BY m.created_at, m.id').all()).results.map((m) => ({ id: m.id, role: m.role, hasPhone: Boolean(m.has) }));

export async function getFamily(request, env) {
  const me = await phoneOf(request, env, { waiting: true });
  const f = await familyRow(env);
  if (!me.approved_at) return json({ waiting: true, familyId: f.id });
  const epoch = await epochOf(env); // read first: anything that changes while the rest is read makes it old
  const names = KEYS_FOR[me.role];
  const out = { familyId: f.id, epoch, me: { phone: me.id, member: me.member, role: me.role }, members: await membersOf(env), ...(await keyState(env, names)), wraps: await wrapsOf(env, me.id, names) };
  if (me.role !== 'adult') return json(out);
  const { results } = await env.DB.prepare('SELECT p.id, p.member, m.role, p.public_key, p.approved_at, p.last_sync_at FROM phones p JOIN members m ON m.id = p.member WHERE p.approved_at IS NOT NULL AND p.removed_at IS NULL ORDER BY p.approved_at, p.id').all();
  const log = (await env.DB.prepare('SELECT n, what, member, phone, by_member, at FROM roster_log ORDER BY n DESC LIMIT 50').all()).results;
  const codeAt = (await env.DB.prepare("SELECT MAX(at) AS at FROM roster_log WHERE what IN ('setup', 'code')").first()).at;
  return json({ ...out, codeAt, recovery: await wrapsOf(env, 'recovery', names), lock: f.lock, drop: { public: f.drop_public, private: f.drop_private },
    phones: results.map((p) => ({ id: p.id, member: p.member, role: p.role, publicKey: p.public_key, addedAt: p.approved_at, lastSyncAt: p.last_sync_at })),
    log: log.map((l) => ({ n: l.n, what: l.what, member: l.member, phone: l.phone, by: l.by_member, at: l.at })) });
}

export async function addMember(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request);
  if (!Object.hasOwn(KEYS_FOR, b.role)) fail(400, 'bad_request');
  const member = randomId(9);
  await changeRoster(env, b.epoch, { what: 'member', member, by: me.member }, [env.DB.prepare('INSERT INTO members (id, role, created_at) VALUES (?1, ?2, ?3)').bind(member, b.role, Date.now())]);
  return json({ member });
}

// Kid to adult: their phones get the money key, locked by the adult's phone that sent this (decision 129).
// Adult to kid only once they have no phone, since removing it is what replaces the keys it held. Records locked
// by whether their owner is a kid (an account, say) move to the other key in the same step, or kids could read them:
// that goes through /api/move (move.js), and `records_first` sends the phone there.
export async function changeRole(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request), { entry, stmts } = await roleChange(env, me, b);
  const byOwner = Object.keys(KINDS).filter((k) => KINDS[k].kidOwned);
  if (await env.DB.prepare('SELECT 1 FROM records r, json_each(r.owners) o WHERE o.value = ?1 AND r.deleted = 0 AND r.kind IN (SELECT value FROM json_each(?2)) LIMIT 1').bind(entry.member, JSON.stringify(byOwner)).first()) fail(409, 'records_first');
  await changeRoster(env, b.epoch, entry, stmts);
  return json({ ok: true });
}
// What a role change saves, checked: the roster's entry, and the rest
export async function roleChange(env, me, b) {
  const id = text(b.member, 32);
  if (!Object.hasOwn(KEYS_FOR, b.role)) fail(400, 'bad_request');
  if (id === me.member) fail(400, 'yourself');
  const member = await env.DB.prepare('SELECT id, role FROM members WHERE id = ?1').bind(id).first();
  if (!member) fail(404, 'not_found');
  if (member.role === b.role) fail(409, 'look_again');
  const phones = (await env.DB.prepare('SELECT id FROM phones WHERE member = ?1 AND approved_at IS NOT NULL AND removed_at IS NULL').bind(id).all()).results.map((p) => p.id);
  if (b.role === 'kid' && phones.length) fail(409, 'has_phone');
  const wraps = b.wraps && typeof b.wraps === 'object' ? b.wraps : {};
  if (Object.keys(wraps).sort().join() !== [...phones].sort().join()) fail(409, 'look_again');
  return { entry: { what: b.role, member: id, by: me.member }, stmts: [
    env.DB.prepare('UPDATE members SET role = ?1 WHERE id = ?2').bind(b.role, id),
    ...phones.flatMap((p) => saveWraps(env, p, lockedKeys(wraps[p], ['money']))),
  ] };
}

// ---------- adding a phone ----------
// An adult's Add a phone opens joining for ten minutes, so nobody can ask at any other time.
export async function openAdding(request, env) {
  await phoneOf(request, env, { adult: true });
  const until = Date.now() + ADD_WINDOW;
  await env.DB.prepare('UPDATE family SET adding_until = ?1').bind(until).run();
  return json({ until });
}
export async function join(request, env) {
  const b = await readBody(request);
  if (await overLimit(request, env, 'join', 400)) fail(429, 'too_many_tries'); // a new phone asks every 5 seconds until an adult opens it, and two may at once
  const f = await familyRow(env);
  if (!f) fail(409, 'not_set_up');
  const now = Date.now(), key = publicKey(b.publicKey);
  if (f.adding_until < now) fail(403, 'not_adding');
  await env.DB.prepare('DELETE FROM phones WHERE approved_at IS NULL AND created_at < ?1').bind(now - ADD_WINDOW).run();
  const id = randomId(12), token = randomId(32);
  const r = await env.DB.prepare('INSERT INTO phones (id, token_hash, public_key, created_at) SELECT ?1, ?2, ?3, ?4 WHERE (SELECT COUNT(*) FROM phones WHERE approved_at IS NULL) < ?5 RETURNING id').bind(id, await sha256(token), key, now, MAX_WAITING).all();
  if (!r.results.length) fail(429, 'too_many_tries');
  return json({ phone: id, token, familyId: f.id });
}
export async function waitingPhones(request, env) {
  await phoneOf(request, env, { adult: true });
  const { results } = await env.DB.prepare('SELECT id, public_key, created_at FROM phones WHERE approved_at IS NULL AND created_at >= ?1 ORDER BY created_at').bind(Date.now() - ADD_WINDOW).all();
  return json({ waiting: results.map((p) => ({ id: p.id, publicKey: p.public_key, askedAt: p.created_at })) });
}
// The adult checked the digits and said whose phone it is; their phone locked the keys for that role.
export async function approvePhone(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request), now = Date.now();
  const phone = await env.DB.prepare('SELECT id FROM phones WHERE id = ?1 AND approved_at IS NULL AND created_at >= ?2').bind(text(b.phone, 32), now - ADD_WINDOW).first();
  const member = await env.DB.prepare('SELECT id, role FROM members WHERE id = ?1').bind(text(b.member, 32)).first();
  if (!phone || !member) fail(404, 'not_found');
  await changeRoster(env, b.epoch, { what: 'added', member: member.id, phone: phone.id, by: me.member }, [
    env.DB.prepare('UPDATE phones SET member = ?1, approved_at = ?2 WHERE id = ?3').bind(member.id, now, phone.id),
    ...saveWraps(env, phone.id, lockedKeys(b.wraps, KEYS_FOR[member.role])),
    env.DB.prepare('UPDATE family SET adding_until = 0'),
  ]);
  return json({ ok: true });
}
export async function refusePhone(request, env) {
  await phoneOf(request, env, { adult: true });
  const b = await readBody(request);
  await env.DB.prepare('DELETE FROM phones WHERE id = ?1 AND approved_at IS NULL').bind(text(b.phone, 32)).run();
  return json({ ok: true });
}

// ---------- removing a phone ----------
// Signs it out, drops its copies, and switches to a new key in place of each one it held, all or nothing.
export async function removePhone(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request), id = text(b.phone, 32);
  if (id === me.id) fail(400, 'this_phone');
  const { results: phones } = await env.DB.prepare('SELECT p.id, p.member, m.role FROM phones p JOIN members m ON m.id = p.member WHERE p.approved_at IS NOT NULL AND p.removed_at IS NULL').all();
  const gone = phones.find((p) => p.id === id);
  if (!gone) fail(404, 'not_found');
  const names = KEYS_FOR[gone.role], staying = phones.filter((p) => p.id !== id);
  if (!b.wraps || typeof b.wraps !== 'object' || Object.keys(b.wraps).sort().join() !== staying.map((p) => p.id).sort().join()) fail(409, 'look_again');
  if (!b.chain || Object.keys(b.chain).sort().join() !== [...names].sort().join()) fail(400, 'wrong_keys');
  const q = (sql, ...a) => env.DB.prepare(sql).bind(...a);
  const stmts = [
    q('UPDATE phones SET removed_at = ?1 WHERE id = ?2', Date.now(), id),
    q('DELETE FROM key_wraps WHERE holder = ?1', id),
    ...names.flatMap((n) => [
      q('UPDATE key_versions SET version = version + 1 WHERE name = ?1', n),
      q('INSERT INTO key_chain (name, version, data) SELECT ?1, version, ?2 FROM key_versions WHERE name = ?1', n, text(b.chain[n], 300))]),
    ...staying.flatMap((p) => saveWraps(env, p.id, lockedKeys(b.wraps[p.id], KEYS_FOR[p.role].filter((n) => names.includes(n))))),
    ...saveWraps(env, 'recovery', lockedKeys(b.recovery, names)),
  ];
  if (names.includes('money')) stmts.push(q('UPDATE family SET lock = ?1, drop_public = ?2, drop_private = ?3', text(b.lock, 300), publicKey(b.drop?.public), text(b.drop?.private, 600)),
    ...bankAgain(env)); // the last bank answer was locked for the old drop box
  await changeRoster(env, b.epoch, { what: 'removed', member: gone.member, phone: id, by: me.member }, stmts);
  return json({ ok: true });
}

// ---------- the recovery code ----------
export async function newCode(request, env) {
  const me = await phoneOf(request, env, { adult: true });
  const b = await readBody(request);
  await changeRoster(env, b.epoch, { what: 'code', by: me.member }, [
    ...saveWraps(env, 'recovery', lockedKeys(b.recovery, KEYS_FOR.adult)),
    env.DB.prepare('UPDATE family SET lookup_hash = ?1, lock = ?2').bind(await sha256(text(b.lookup, 64)), text(b.lock, 300)),
  ]);
  return json({ ok: true });
}
async function byCode(request, env, b) {
  if (await overLimit(request, env, 'recover', 20)) fail(429, 'too_many_tries');
  const f = await familyRow(env);
  if (!f || !timingSafeEqual(f.lookup_hash, await sha256(text(b.lookup, 64)))) fail(403, 'wrong_code');
  return f;
}
// What the code opens, and the people list (locked), so the phone can show the adults' names to pick from.
export async function recover(request, env) {
  const f = await byCode(request, env, await readBody(request));
  const epoch = await epochOf(env);
  const { results } = await env.DB.prepare("SELECT id, kind, key_name, key_version, owners, ct FROM records WHERE kind = 'person' AND deleted = 0").all();
  return json({ familyId: f.id, epoch, members: await membersOf(env), ...(await keyState(env, KEYS_FOR.adult)), recovery: await wrapsOf(env, 'recovery', KEYS_FOR.adult),
    people: results.map((r) => ({ id: r.id, kind: r.kind, key: r.key_name, version: r.key_version, owners: JSON.parse(r.owners), ct: r.ct })) });
}
export async function recoverPhone(request, env) {
  const b = await readBody(request);
  await byCode(request, env, b);
  const member = await env.DB.prepare("SELECT id FROM members WHERE id = ?1 AND role = 'adult'").bind(text(b.member, 32)).first();
  if (!member) fail(404, 'not_found');
  const phone = randomId(12), token = randomId(32);
  await changeRoster(env, b.epoch, { what: 'recovered', member: member.id, phone, by: member.id }, [
    env.DB.prepare('INSERT INTO phones (id, token_hash, public_key, member, created_at, approved_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)').bind(phone, await sha256(token), publicKey(b.publicKey), member.id, Date.now()),
    ...saveWraps(env, phone, lockedKeys(b.wraps, KEYS_FOR.adult)),
  ]);
  return json({ member: member.id, phone, token });
}
