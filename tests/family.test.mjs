// The family on real encryption and the real Worker: setup, adding and removing phones, the recovery
// code, who may change what, merging and history. Each `phone` below is a phone: its own token and keys.
// Plan: docs/plan/09-keys-and-phones.md, docs/plan/10-write-rules-and-history.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import worker from '../worker/src/index.js';
import { newSetupCode } from '../worker/src/family.js';
import { KINDS } from '../worker/src/rules.js';
import { exportPublicKey, newDeviceKeyPair, openSheetLock, parseRecoveryKey, recoveryAuth } from '../public/js/core/crypto.js';
import { createClock } from '../public/js/core/hlc.js';
import * as k from '../public/js/core/family-keys.js';

async function call(env, path, body, token) {
  const res = await worker.fetch(new Request('https://chaos.example' + path, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {} }), env);
  return { status: res.status, ...(await res.json()) };
}
const good = (r) => { assert.equal(r.status, 200, JSON.stringify(r)); return r; };
const no = (r, status, error) => assert.deepEqual([r.status, r.error], [status, error]);

let n = 0;
function phone(env, { token, rings, deviceKeys, member, id }) {
  const clock = createClock(`p${++n}`);
  const p = { env, token, rings, deviceKeys, member, id, cursor: 0, seen: new Map(),
    call: (path, body) => call(env, path, body, token),
    look: async () => { const f = good(await p.call('/api/family')); await k.takeKeys(f, deviceKeys.privateKey, p.rings); return f; },
    rec: async (kind, key, body, { owners = [], id: rid = `rec-${++n}-xxxx`, base = '' } = {}) => ({ ...(await k.lockRecord(p.rings, { id: rid, kind, key, owners }, body)), hlc: clock.now(), base }),
    sync: async (...changes) => { const r = good(await p.call('/api/sync', { cursor: p.cursor, changes })); p.cursor = r.cursor; r.changes.forEach((c) => { p.seen.set(c.id, c); clock.receive(c.hlc); }); return r; },
    open: (rid) => k.openRecord(p.rings, p.seen.get(rid)),
    edit: async (rid, body, more = {}) => { const c = p.seen.get(rid); return p.rec(c.kind, c.key, body, { owners: c.owners, id: rid, base: c.hlc, ...more }); } };
  return p;
}
async function start() {
  const env = { DB: fakeD1(), OPS_TOKEN: 'ops' };
  await call(env, '/api/health');
  const made = await k.newFamily();
  const at = good(await call(env, '/api/setup', { ...made.send, code: await newSetupCode(env) }));
  return { env, made, jen: phone(env, { ...made, token: at.token, member: at.member, id: at.phone }) };
}
async function ask(env) {
  const deviceKeys = await newDeviceKeyPair(), publicKey = await exportPublicKey(deviceKeys.publicKey);
  return { deviceKeys, publicKey, ...(await call(env, '/api/phones/join', { publicKey })) };
}
async function add(by, role, member) {
  good(await by.call('/api/phones/open', {}));
  const asked = good(await ask(by.env));
  member ??= good(await by.call('/api/members', { role, epoch: (await by.look()).epoch })).member;
  const waiting = good(await by.call('/api/phones/waiting')).waiting.find((w) => w.id === asked.phone);
  assert.equal(await k.joinDigits(waiting.publicKey, (await by.look()).familyId), await k.joinDigits(asked.publicKey, asked.familyId));
  good(await by.call('/api/phones/approve', await k.approval(by.rings, await by.look(), waiting, member)));
  const p = phone(by.env, { ...asked, rings: {}, member, id: asked.phone });
  await p.look();
  return p;
}
const remove = async (by, gone) => { const { next, send } = await k.removalKeys(by.rings, await by.look(), gone.id); good(await by.call('/api/phones/remove', send)); by.rings = next; };

test('setup needs the code from /ops, once', async () => {
  const env = { DB: fakeD1(), OPS_TOKEN: 'ops' };
  await call(env, '/api/health');
  const { send } = await k.newFamily();
  no(await call(env, '/api/setup', { ...send, code: 'AAAA AAAA' }), 403, 'wrong_code');
  const code = await newSetupCode(env);
  no(await call(env, '/api/setup', { ...send, code: 'AAAA AAAA' }), 403, 'wrong_code');
  good(await call(env, '/api/setup', { ...send, code: code.toLowerCase() }));
  no(await call(env, '/api/setup', { ...send, code }), 409, 'already_set_up');
  assert.equal(await newSetupCode(env), null);
});

test("a kid's phone gets the family and kids' money keys, never the money key or its records", async () => {
  const { jen } = await start(), lyra = await add(jen, 'kid');
  assert.deepEqual(Object.keys(lyra.rings).sort(), ['family', 'kidsMoney']);
  const f = await lyra.look();
  for (const hidden of ['recovery', 'lock', 'drop', 'phones', 'log']) assert.equal(f[hidden], undefined, hidden);
  assert.ok(!JSON.stringify(f).includes('"money"'));
  const job = await jen.rec('job', 'money', { rate: 4000 }), meal = await jen.rec('meal', 'family', { name: 'Tacos' });
  assert.deepEqual((await jen.sync(job, meal)).refused, []);
  const got = await lyra.sync();
  assert.deepEqual(got.changes.map((c) => c.id), [meal.id]);
  assert.deepEqual(await lyra.open(meal.id), { name: 'Tacos' });
  no(await lyra.call(`/api/history?id=${job.id}`), 404, 'not_found');
  for (const [path, body] of [['/api/members', { role: 'adult' }], ['/api/phones/open', {}], ['/api/phones/waiting'], ['/api/phones/approve', {}], ['/api/phones/remove', {}], ['/api/recovery', {}]]) no(await lyra.call(path, body), 403, 'not_allowed');
});

test('joining works only while an adult is adding, and a waiting phone sees nothing', async () => {
  const { env, jen } = await start();
  assert.equal((await ask(env)).error, 'not_adding');
  good(await jen.call('/api/phones/open', {}));
  const w = good(await ask(env));
  assert.deepEqual(good(await call(env, '/api/family', null, w.token)), { status: 200, waiting: true, familyId: w.familyId });
  no(await call(env, '/api/sync', { cursor: 0 }, w.token), 403, 'waiting');
  good(await jen.call('/api/phones/refuse', { phone: w.phone }));
  no(await call(env, '/api/family', null, w.token), 401, 'signed_out');
  no(await call(env, '/api/family'), 401, 'signed_out');
});

test("an adult's phone can't be given a kid's keys, or a kid's phone an adult's", async () => {
  const { env, jen } = await start();
  good(await jen.call('/api/phones/open', {}));
  const w = good(await ask(env));
  const kid = good(await jen.call('/api/members', { role: 'kid', epoch: (await jen.look()).epoch })).member;
  const f = await jen.look();
  const wraps = await k.wrapsFor(jen.rings, 'adult', w.publicKey, f.familyId);
  no(await jen.call('/api/phones/approve', { phone: w.phone, member: kid, epoch: f.epoch, wraps }), 400, 'wrong_keys');
});

test('removing a phone: signed out, told so, and new records are out of its reach; old ones still open', async () => {
  const { jen } = await start(), ray = await add(jen, 'adult'), lyra = await add(jen, 'kid');
  const old = await jen.rec('job', 'money', { title: 'before' });
  await jen.sync(old);
  await remove(jen, ray);
  no(await ray.call('/api/family'), 401, 'removed');
  const f = await jen.look();
  assert.deepEqual(f.versions, { family: 2, kidsMoney: 2, money: 2 });
  assert.equal(f.log[0].what, 'removed');
  const now = await jen.rec('meal', 'family', { name: 'after' });
  await jen.sync(now);
  assert.equal((await jen.open(old.id)).title, 'before');
  await assert.rejects(k.openRecord(ray.rings, jen.seen.get(now.id)));
  await lyra.sync();
  await assert.rejects(lyra.open(now.id), /NO_KEY/); // until it fetches its copy of the new key
  await lyra.look();
  assert.equal((await lyra.open(now.id)).name, 'after');
  const drop = await k.openDropBox(f.familyId, jen.rings.money, f.drop.private);
  assert.equal(drop.type, 'private');
  const late = await add(jen, 'adult');
  await late.sync();
  assert.equal((await late.open(old.id)).title, 'before');
});

test("removing a kid's phone leaves the money key as it was, and a phone can't remove itself", async () => {
  const { jen } = await start(), lyra = await add(jen, 'kid');
  await remove(jen, lyra);
  assert.deepEqual((await jen.look()).versions, { family: 2, kidsMoney: 2, money: 1 });
  no(await jen.call('/api/phones/remove', { phone: jen.id }), 400, 'this_phone');
});

test('two changes to who holds keys: the one that looked first and came second changes nothing', async () => {
  const { jen } = await start(), ray = await add(jen, 'adult'), lyra = await add(jen, 'kid');
  const stale = await k.removalKeys(ray.rings, await ray.look(), lyra.id);
  await add(jen, 'kid');
  no(await ray.call('/api/phones/remove', stale.send), 409, 'look_again');
  good(await lyra.call('/api/family'));
  await remove(jen, lyra);
  const f = good(await ray.call('/api/family')); // looked, but hasn't taken the new keys
  await assert.rejects(k.removalKeys(ray.rings, f, jen.id), /OLD_KEYS/);
});

test('a key swapped in by the server is refused', async () => {
  const { jen } = await start(), ray = await add(jen, 'adult');
  const f = await ray.look(), fake = await k.newFamily();
  f.versions.family = 2;
  const other = { family: { version: 2, keys: new Map([[2, fake.rings.family.keys.get(1)]]) }, kidsMoney: ray.rings.kidsMoney };
  f.wraps = await k.wrapsFor(other, 'kid', await exportPublicKey(ray.deviceKeys.publicKey), f.familyId);
  await assert.rejects(k.takeKeys(f, ray.deviceKeys.privateKey, ray.rings), /KEY_MISMATCH/);
  const money = await ray.look();
  money.wraps = { family: money.wraps.money };
  await assert.rejects(k.takeKeys(money, ray.deviceKeys.privateKey, {}));
});

test('the recovery code opens everything, before and after keys change, until a new code replaces it', async () => {
  const { env, made, jen } = await start(), ray = await add(jen, 'adult');
  const before = await jen.rec('account', 'money', { name: 'Checking' }, { owners: [jen.member] });
  const name = await jen.rec('person', 'family', { name: 'Jen', member: jen.member });
  await jen.sync(before, name);
  await remove(jen, ray);
  const lookup = await recoveryAuth(parseRecoveryKey(made.recoveryText));
  const found = good(await call(env, '/api/recover', { lookup }));
  const rings = await k.ringsFromCode(made.recoveryText, found);
  assert.equal((await k.openRecord(rings, found.people[0])).name, 'Jen');
  const deviceKeys = await newDeviceKeyPair(), publicKey = await exportPublicKey(deviceKeys.publicKey);
  const at = good(await call(env, '/api/recover/phone', { lookup, publicKey, member: jen.member, epoch: found.epoch, wraps: await k.wrapsFor(rings, 'adult', publicKey, found.familyId) }));
  const back = phone(env, { rings, deviceKeys, token: at.token, member: at.member, id: at.phone });
  await back.sync();
  assert.equal((await back.open(before.id)).name, 'Checking');
  await remove(back, jen);

  const fresh = await k.replaceRecoveryCode(back.rings, await back.look());
  good(await back.call('/api/recovery', fresh.send));
  no(await call(env, '/api/recover', { lookup }), 403, 'wrong_code');
  const again = good(await call(env, '/api/recover', { lookup: await recoveryAuth(parseRecoveryKey(fresh.text)) }));
  assert.equal((await k.openRecord(await k.ringsFromCode(fresh.text, again), back.seen.get(before.id))).name, 'Checking');
  await assert.rejects(k.ringsFromCode(made.recoveryText, again));
  const f = await back.look();
  assert.ok(await openSheetLock(back.rings.money.keys.get(f.versions.money), f.lock, f.versions.money, f.recovery.money.data));
});

test('guessing the recovery code is stopped', async () => {
  const { env } = await start();
  for (let i = 0; i < 20; i++) no(await call(env, '/api/recover', { lookup: 'x'.repeat(43) }), 403, 'wrong_code');
  no(await call(env, '/api/recover', { lookup: 'x'.repeat(43) }), 429, 'too_many_tries');
});

test('a record moved to another id, kind, owner or key does not open', async () => {
  const { jen } = await start();
  const r = await jen.rec('account', 'money', { name: 'x' }, { owners: [jen.member] });
  assert.deepEqual(await k.openRecord(jen.rings, r), { name: 'x' });
  for (const change of [{ id: 'other-id' }, { kind: 'job' }, { owners: [] }, { key: 'family' }]) await assert.rejects(k.openRecord(jen.rings, { ...r, ...change }));
});

test("what a kid's phone may do, kind by kind", async () => {
  const { jen } = await start(), lyra = await add(jen, 'kid'), talia = await add(jen, 'kid');
  const me = [lyra.member], sib = [talia.member], mom = [jen.member];
  const tries = async (by, list) => { for (const [ok, ...a] of list) { const r = await by.rec(a[0], a[1], {}, { owners: a[2] }); assert.deepEqual((await by.sync(r)).refused.map((x) => x.why), ok === true ? [] : [ok || 'not_allowed'], a.join()); } };
  await tries(lyra, [
    [true, 'event', 'family'], [true, 'log', 'family'], [true, 'meal', 'family'], [true, 'dinner', 'family'], [true, 'profileQuestion', 'family'], [true, 'gameRound', 'family'], [true, 'gameGuess', 'family'],
    [true, 'choreCompletion', 'family', me], [false, 'choreCompletion', 'family', sib],
    [true, 'profileAnswer', 'family', me], [false, 'profileAnswer', 'family', sib],
    [true, 'giftNote', 'family', mom], [false, 'giftNote', 'family', me],
    [true, 'suggestion', 'kidsMoney', me], [true, 'suggestion', 'family', me], [false, 'suggestion', 'family', sib],
    [true, 'appUsage', 'family', me], [false, 'appUsage', 'family', sib],
    [true, 'transaction', 'kidsMoney', me], [false, 'transaction', 'kidsMoney', sib],
    [false, 'reminder', 'family', me],
  ]);
  // Every kind not named above is refused, whatever its key
  const allowed = new Set(['event', 'log', 'meal', 'dinner', 'profileQuestion', 'gameRound', 'gameGuess', 'choreCompletion', 'profileAnswer', 'giftNote', 'suggestion', 'appUsage', 'transaction']);
  for (const [kind, rule] of Object.entries(KINDS)) if (!allowed.has(kind)) for (const key of rule.keys.filter((x) => x !== 'money')) await tries(lyra, [[false, kind, key, rule.owners ? me : []]]);
  await tries(jen, [[true, 'person', 'family'], [false, 'person', 'money'], [false, 'nonsense', 'family'], [false, 'person', 'family', mom], ['wrong_key', 'account', 'money', me], [true, 'account', 'kidsMoney', me], ['wrong_key', 'account', 'kidsMoney', mom], [false, 'account', 'money', []], [false, 'appUsage', 'money', me], [true, 'appUsage', 'money', mom]]);
});

test('kids change what they added, not what others did, and never delete', async () => {
  const { jen } = await start(), lyra = await add(jen, 'kid'), talia = await add(jen, 'kid');
  const why = async (by, r) => (await by.sync(r)).refused.map((x) => x.why);
  const mine = await lyra.rec('event', 'family', { t: 'a' }), moms = await jen.rec('dinner', 'family', { t: 'b' });
  const bank = await jen.rec('transaction', 'kidsMoney', { from: 'bank' }, { owners: [lyra.member] }), typed = await lyra.rec('transaction', 'kidsMoney', { a: -500 }, { owners: [lyra.member] });
  const sug = await lyra.rec('suggestion', 'kidsMoney', { s: 'waiting' }, { owners: [lyra.member] }), rem = await jen.rec('reminder', 'family', {}, { owners: [lyra.member] });
  await lyra.sync(mine, typed, sug); await jen.sync(moms, bank, rem); await lyra.sync(); await talia.sync();
  assert.deepEqual(await why(lyra, await lyra.edit(mine.id, { t: 'a2' })), []);
  assert.deepEqual(await why(lyra, await lyra.edit(typed.id, { a: -600 })), []);
  assert.deepEqual(await why(lyra, await lyra.edit(rem.id, { done: true })), []);
  assert.deepEqual(await why(lyra, await lyra.edit(moms.id, {})), ['not_allowed']);
  assert.deepEqual(await why(lyra, await lyra.edit(bank.id, {})), ['not_allowed']);
  await talia.sync();
  assert.deepEqual(await why(talia, await talia.edit(mine.id, {})), ['not_allowed']);
  assert.deepEqual(await why(talia, await talia.edit(rem.id, {})), ['not_allowed']);
  assert.deepEqual(await why(lyra, { ...(await lyra.edit(mine.id, {})), deleted: true }), ['not_allowed']);
  assert.deepEqual(await why(lyra, await lyra.edit(typed.id, {}, { owners: [talia.member] })), ['not_allowed']);
  // An adult answers the suggestion: it can't be taken back any more
  await jen.sync();
  assert.deepEqual(await why(jen, await jen.edit(sug.id, { s: 'confirmed' })), []);
  await lyra.sync();
  assert.deepEqual(await why(lyra, await lyra.edit(sug.id, {})), ['not_allowed']);
  assert.equal(lyra.seen.get(sug.id).changedBy, jen.member);
  // An adult deletes records of any key; a kid never does
  await jen.sync();
  assert.deepEqual(await why(jen, { ...(await jen.edit(bank.id, {})), deleted: true }), []); // an adult may delete a money record (decision 150)
  assert.deepEqual(await why(jen, { ...(await jen.edit(mine.id, {})), deleted: true }), []);
  await lyra.sync();
  assert.deepEqual([lyra.seen.get(mine.id).deleted, lyra.seen.get(mine.id).ct], [true, null]);
});

test('two phones change the same money record: the second gets the first back, and history keeps each version', async () => {
  const { jen } = await start(), ray = await add(jen, 'adult'), lyra = await add(jen, 'kid');
  const bill = await jen.rec('bill', 'kidsMoney', { amount: 8900 });
  await jen.sync(bill); await ray.sync();
  const a = await jen.edit(bill.id, { amount: 10400 }), b = await ray.edit(bill.id, { amount: 8900, repeat: 'monthly' });
  await jen.sync(a);
  const r = await ray.sync(b);
  assert.deepEqual(r.rejected.map((x) => [x.id, x.hlc]), [[bill.id, a.hlc]]);
  assert.deepEqual((await jen.sync(a)).rejected, []); // sent twice, saved once
  await ray.sync(await ray.edit(bill.id, { amount: 10400, repeat: 'monthly' }));
  await lyra.sync();
  const { versions } = good(await lyra.call(`/api/history?id=${bill.id}`));
  assert.deepEqual(versions.map((v) => v.changedBy), [jen.member, jen.member]);
  assert.deepEqual(await Promise.all(versions.map((v) => k.openRecord(lyra.rings, v))), [{ amount: 10400 }, { amount: 8900 }]);
  const meal = await jen.rec('meal', 'family', {});
  await jen.sync(meal); await jen.sync(await jen.edit(meal.id, { name: 'x' }));
  assert.deepEqual(good(await jen.call(`/api/history?id=${meal.id}`)).versions, []);
});

test('malformed, future-dated, outdated-key and key-switching changes are refused; the rest still save', async () => {
  const { jen } = await start(), ray = await add(jen, 'adult'), lyra = await add(jen, 'kid');
  const ok = await jen.rec('meal', 'family', {});
  const far = { ...(await jen.rec('meal', 'family', {})), hlc: '9999999999999-00000-x' };
  const stranger = await jen.rec('chore', 'family', {}, { owners: ['nobody'] });
  const r = await jen.sync(ok, far, stranger, { id: 'short' }, null, await jen.rec('bill', 'money', {}, { id: 'bill-moves' }));
  assert.deepEqual(r.refused.map((x) => x.why), ['bad_record', 'bad_record', 'bad_record', 'bad_record']);
  assert.equal(r.changes.length, 2);
  const moved = await jen.rec('bill', 'kidsMoney', {}, { id: 'bill-moves', base: jen.seen.get('bill-moves').hlc });
  assert.deepEqual((await jen.sync(moved)).rejected.map((x) => [x.id, x.key]), [['bill-moves', 'money']]);
  const old = await ray.rec('meal', 'family', {});
  await remove(jen, lyra);
  assert.deepEqual((await ray.sync(old)).refused.map((x) => x.why), ['old_key']);
  await ray.look();
  assert.deepEqual((await ray.sync(await ray.rec('meal', 'family', {}, { id: old.id }))).refused, []);
});

test('a long catch-up comes in pages with nothing missed', async () => {
  const { jen } = await start(), ray = await add(jen, 'adult');
  const list = await Promise.all(Array.from({ length: 200 }, (_, i) => jen.rec('meal', 'family', { i, pad: 'x'.repeat(9000) })));
  await jen.sync(...list.slice(0, 100)); await jen.sync(...list.slice(100));
  let rounds = 0;
  for (let more = true; more; rounds++) more = (await ray.sync()).more;
  assert.ok(rounds > 1);
  assert.equal(ray.seen.size, 200);
});

test('the server stores no names, amounts or usable secrets', async () => {
  const { env, made, jen } = await start();
  await jen.sync(await jen.rec('account', 'money', { name: 'Secretname', balance: 123456 }, { owners: [jen.member] }));
  let all = '';
  for (const { name } of (await env.DB.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results) all += JSON.stringify((await env.DB.prepare(`SELECT * FROM ${name}`).all()).results);
  for (const secret of ['Secretname', '123456', jen.token, made.send.lookup, made.recoveryText.replaceAll(' ', '')]) assert.ok(!all.includes(secret), secret);
  assert.ok((await env.DB.prepare('SELECT requests FROM usage').first()).requests >= 2);
});
