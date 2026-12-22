// The family's three keys on one phone: making them at setup, locking them for another phone or the
// recovery code, new keys when a phone is removed, and locking records. Built on Lifehack's crypto.js
// and keyring.js; each key has its own chain, bound to the family and the key's name, so the server
// can't pass one key off as another. `rings` is { family, kidsMoney, money? }, one ring per key held.
// Plan: docs/plan/09-keys-and-phones.md
import * as c from './crypto.js';
import { addKey, asRing, openRing, ringKey } from './keyring.js';

export const KEYS_FOR = { adult: ['family', 'kidsMoney', 'money'], kid: ['family', 'kidsMoney'] };
const scope = (familyId, name) => `${familyId}:${name}`;
const mapNames = async (names, fn) => Object.fromEntries(await Promise.all(names.map(async (n) => [n, await fn(n)])));

// ---------- the drop box: a key pair whose private half travels with the money key ----------
const ECDH = { name: 'ECDH', namedCurve: 'P-256' };
async function newDropBox(familyId, moneyKey, version) {
  const pair = await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  return { public: await c.exportPublicKey(pair.publicKey), private: await c.encryptRecord(moneyKey, c.b64(pkcs8), `dropbox:${familyId}`, version) };
}
export async function openDropBox(familyId, moneyRing, sealed) {
  const pkcs8 = c.unb64(await c.decryptRecord(moneyRing.keys, sealed, `dropbox:${familyId}`));
  return crypto.subtle.importKey('pkcs8', pkcs8, ECDH, false, ['deriveBits']);
}

// ---------- the recovery code ----------
// The code's lock-only key locks each current key; adult phones keep its public half, sealed with the
// money key, so a later change of keys needs no paper.
const lockForCode = (rings, names, lockKey, familyId) =>
  mapNames(names, (n) => c.wrapForSheet(ringKey(rings[n]), lockKey, scope(familyId, n), rings[n].version));
const sealLock = (rings, lockKey, recovery) => c.sealSheetLock(ringKey(rings.money), lockKey, rings.money.version, recovery.money.data);
const openLock = (rings, family) => c.openSheetLock(ringKey(rings.money), family.lock, rings.money.version, family.recovery.money.data);

export async function newRecoveryCode(rings, familyId, bytes = c.newRecoveryKey()) {
  const lockKey = (await c.sheetLockKeys(bytes)).publicKey;
  const recovery = await lockForCode(rings, KEYS_FOR.adult, lockKey, familyId);
  return { text: c.formatRecoveryKey(bytes), send: { lookup: await c.recoveryAuth(bytes), recovery, lock: await sealLock(rings, lockKey, recovery) } };
}

// Every key, from the code alone. `found` is what the server returns for the code's lookup.
export async function ringsFromCode(text, found) {
  const { privateKey } = await c.sheetLockKeys(c.parseRecoveryKey(text));
  return mapNames(KEYS_FOR.adult, async (n) => {
    const s = scope(found.familyId, n), version = found.versions[n];
    return openRing({ key: await c.unwrapForSheet(found.recovery[n], privateKey, s, version), version, householdId: s, chain: found.chain[n] });
  });
}

// A phone must hold the newest keys (takeKeys) before it locks them for anyone else.
function newest(rings, family) {
  for (const n of KEYS_FOR.adult) if (rings[n]?.version !== family.versions[n]) throw new Error('OLD_KEYS');
}
// `written`: a code already shown and written down, sealed again because the keys changed meanwhile
export async function replaceRecoveryCode(rings, family, written) {
  newest(rings, family);
  const { text, send } = await newRecoveryCode(rings, family.familyId, written && c.parseRecoveryKey(written));
  return { text, send: { ...send, epoch: family.epoch } };
}

// ---------- setup ----------
// Everything is made in memory first; `send` goes to the server with the setup code.
export async function newFamily() {
  const familyId = c.b64(c.randomBytes(12));
  const rings = await mapNames(KEYS_FOR.adult, async () => asRing(await c.newHouseholdKey()));
  const deviceKeys = await c.newDeviceKeyPair();
  const publicKey = await c.exportPublicKey(deviceKeys.publicKey);
  const code = await newRecoveryCode(rings, familyId);
  return { familyId, rings, deviceKeys, recoveryText: code.text,
    send: { familyId, publicKey, wraps: await wrapsFor(rings, 'adult', publicKey, familyId), drop: await newDropBox(familyId, ringKey(rings.money), 1), ...code.send } };
}

// ---------- another phone ----------
export const joinDigits = (publicKey, familyId) => c.pairingCode(publicKey, familyId);

// Locks the keys a phone of this role should hold with that phone's public key.
export const wrapsFor = (rings, role, publicKey, familyId) =>
  mapNames(KEYS_FOR[role], (n) => c.wrapForDevice(ringKey(rings[n]), publicKey, scope(familyId, n), rings[n].version));

// An adult's Yes: whose phone it is, and the keys for that person's role.
export async function approval(rings, family, waiting, memberId) {
  newest(rings, family);
  const { role } = family.members.find((m) => m.id === memberId);
  return { phone: waiting.id, member: memberId, epoch: family.epoch, wraps: await wrapsFor(rings, role, waiting.publicKey, family.familyId) };
}

// A kid who becomes an adult: the money key, for each phone they have. Going the other way needs none.
export async function roleChange(rings, family, memberId, role) {
  newest(rings, family);
  const theirs = role === 'adult' ? family.phones.filter((p) => p.member === memberId) : [];
  const wraps = Object.fromEntries(await Promise.all(theirs.map(async (p) => [p.id, { money: (await wrapsFor(rings, 'adult', p.publicKey, family.familyId)).money }])));
  return { member: memberId, role, epoch: family.epoch, wraps };
}

// Opens this phone's copies, on its first day or when newer keys have come. `rings` is changed in place.
// A key that doesn't lead back to the one this phone already has is refused (KEY_MISMATCH).
export async function takeKeys(family, privateKey, rings = {}) {
  for (const n of Object.keys(family.wraps)) {
    const version = family.versions[n], s = scope(family.familyId, n);
    if (rings[n]?.version >= version) continue;
    const key = await c.unwrapForDevice(family.wraps[n], privateKey, s, version);
    if (rings[n]) await addKey(rings[n], key, version, { householdId: s, chain: family.chain[n] });
    else rings[n] = await openRing({ key, version, householdId: s, chain: family.chain[n] });
  }
  return rings;
}

// Removing a phone: a new key in place of each one it held, locked for every phone that stays and for the
// recovery code. `family` is this phone's fresh look at the server; `next` becomes this phone's rings once
// the server has accepted `send`.
export async function removalKeys(rings, family, phoneId) {
  newest(rings, family);
  const gone = family.phones.find((p) => p.id === phoneId);
  const names = KEYS_FOR[gone.role], { familyId } = family, next = { ...rings }, chain = {};
  const lockKey = await openLock(rings, family);
  for (const n of names) {
    const key = await c.newHouseholdKey(), version = rings[n].version + 1;
    chain[n] = await c.wrapPreviousKey(key, ringKey(rings[n]), scope(familyId, n), version);
    next[n] = { version, keys: new Map([...rings[n].keys, [version, key]]) };
  }
  const wraps = {};
  for (const p of family.phones.filter((x) => x.id !== phoneId)) {
    const all = await wrapsFor(next, p.role, p.publicKey, familyId);
    wraps[p.id] = Object.fromEntries(names.filter((n) => all[n]).map((n) => [n, all[n]]));
  }
  const recovery = await lockForCode(next, names, lockKey, familyId);
  const money = names.includes('money') ? { lock: await sealLock(next, lockKey, recovery), drop: await newDropBox(familyId, ringKey(next.money), next.money.version) } : {};
  return { next, send: { phone: phoneId, epoch: family.epoch, chain, wraps, recovery, ...money } };
}

// ---------- backups ----------
// A backup has its own key, locked twice: for the recovery code, so it opens on any phone with the code, and with
// the money key, so this family's adult phones open it without the paper, even after a new code replaced the one
// it was made with. When it was made, and which code, are sealed into the lock.
const FORMAT = 1;
const backupLabel = (f) => `backup:${f.familyId}:${f.at}:${f.codeAt}`;
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
export async function sealBackup(rings, family, body, at) {
  newest(rings, family);
  const f = { app: 'chaos-backup', format: FORMAT, familyId: family.familyId, at, codeAt: family.codeAt ?? 0 }, label = backupLabel(f);
  const key = await c.newHouseholdKey(), { version } = rings.money;
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(body)), new CompressionStream('gzip'));
  return { ...f, code: await c.wrapForSheet(key, await openLock(rings, family), label, FORMAT),
    money: { version, data: await c.wrapPreviousKey(ringKey(rings.money), key, label, version) }, data: c.b64(await c.encryptBytes(key, bytes, label)) };
}
// Throws NEED_CODE when only the recovery code it was made with can open it
export async function openBackup(rings, f, codeText) {
  const label = backupLabel(f), mine = rings.money?.keys.get(f.money.version);
  let key = null;
  if (codeText) key = await c.unwrapForSheet(f.code, (await c.sheetLockKeys(c.parseRecoveryKey(codeText))).privateKey, label, FORMAT);
  else if (mine) key = await c.unwrapPreviousKey(mine, f.money.data, label, f.money.version).catch(() => null);
  if (!key) throw new Error('NEED_CODE');
  const bytes = await c.decryptBytes(new Map([[1, key]]), c.unb64(f.data), label);
  return JSON.parse(new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip'))));
}

// ---------- records ----------
// The id, kind, owners and key are sealed into the lock: a record moved to another of any of them won't open.
const label = (r) => [r.id, r.kind, [...(r.owners || [])].sort().join(','), r.key].join('|');
export async function lockRecord(rings, r, body) {
  const ring = rings[r.key];
  if (!ring) throw new Error('NO_KEY');
  return { ...r, version: ring.version, ct: await c.encryptRecord(ringKey(ring), body, label(r), ring.version) };
}
export async function openRecord(rings, r) {
  if (!rings[r.key]) throw new Error('NO_KEY');
  return c.decryptRecord(rings[r.key].keys, r.ct, label(r));
}
