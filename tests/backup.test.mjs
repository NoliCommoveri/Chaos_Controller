// Backup, restore and changing a role: the app's own core, on real encryption, against the real Worker.
// Plan: docs/plan/12-records-and-conventions.md (Backup and restore), docs/plan/09-keys-and-phones.md (Changing a role)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import worker from '../worker/src/index.js';
import { KINDS } from '../worker/src/rules.js';
import { newSetupCode } from '../worker/src/family.js';
import { memoryDb } from '../public/js/core/idb.js';
import { createPhone } from '../public/js/core/phone.js';
import { createStore } from '../public/js/core/store.js';
import { createApi, createFamily } from '../public/js/core/family.js';
import { createPeople } from '../public/js/core/people.js';
import { createBackup } from '../public/js/core/backup.js';

const is = (code) => (e) => e.code === code;
const KID = { role: 'kid', name: 'Lyra', birthday: '2014-06-14', color: 'p4' }, RAY = { role: 'adult', name: 'Ray', birthday: '1982-09-03', color: 'p1' };
function device(env, db = memoryDb()) {
  const d = { db, env };
  d.phone = createPhone({ db, rounds: 1000 });
  d.api = createApi({ base: 'https://x', token: () => d.phone.me?.token, fetch: (url, o) => worker.fetch(new Request(url, o), env) });
  d.family = createFamily({ db, phone: d.phone, api: d.api });
  d.store = createStore({ db, phone: d.phone, api: d.api, family: d.family });
  d.people = createPeople({ store: d.store, family: d.family });
  d.backup = createBackup({ db, phone: d.phone, family: d.family, store: d.store, people: d.people });
  d.begin = async () => { await d.store.start(); await d.family.refresh(); await d.store.sync(); return d; };
  d.names = async () => (await d.people.list('2026-12-22')).map((p) => p.name);
  d.member = async (name) => (await d.people.list()).find((p) => p.name === name)?.member;
  return d;
}
async function start() {
  const env = { DB: fakeD1(), OPS_TOKEN: 'ops' };
  await worker.fetch(new Request('https://x/api/health'), env);
  const jen = device(env), made = await jen.family.make();
  await jen.family.setUp('111111', made, await newSetupCode(env));
  await jen.begin();
  await jen.people.addMe(jen.phone.me.member, { name: 'Jen', birthday: '1984-04-12', color: 'p6' });
  await jen.store.sync();
  return { env, jen, made };
}
async function joins(by, member) {
  const d = device(by.env);
  await by.family.openAdding(); await d.family.ask();
  await by.family.approve(await by.family.waiting(), member);
  await d.family.finishJoin('222222', await d.family.approved());
  return d.begin();
}
async function add(by, person) { await by.people.add(person); await by.store.sync(); return joins(by, await by.member(person.name)); }
// Deletes as the server's delete does: the contents are gone, the row stays
async function erase(d, id) {
  const r = await d.db.get('records', id), hlc = `${Date.now() + 5}-00000-test`;
  const out = await d.api('/api/sync', { cursor: 0, changes: [{ id, kind: r.kind, key: r.key, owners: r.owners, hlc, base: r.hlc, deleted: true }] });
  assert.deepEqual([out.refused, out.rejected], [[], []]);
  await d.store.sync();
  assert.equal(await d.store.get(id), null);
}
const read = async (d, text, code) => d.backup.open(d.backup.parse(text), code);
const all = (got) => new Set(got.items.map((r) => r.id));

test('a backup adds back what was deleted, only what was chosen, and leaves newer versions alone', async () => {
  const { jen } = await start(), ray = await add(jen, RAY);
  const meal = await jen.store.put('meal', 'family', { name: 'Tacos' }), job = await jen.store.put('job', 'money', { name: 'Clinic', rate: 4000 });
  const kept = await jen.store.put('meal', 'family', { name: 'Soup' });
  await jen.store.sync();
  const { text, count, unopened } = await jen.backup.make();
  assert.deepEqual([count, unopened], [5, 0]);
  for (const s of ['Tacos', 'Clinic', 'Jen', '4000']) assert.ok(!JSON.stringify({ ...JSON.parse(text), data: '' }).includes(s));
  await jen.store.put('meal', 'family', { name: 'Better soup' }, { id: kept });
  await jen.store.sync();
  assert.deepEqual((await read(jen, text)).items, []);
  await erase(jen, meal); await erase(jen, job);
  const got = await read(jen, text);
  assert.deepEqual([...all(got)].sort(), [meal, job].sort());
  assert.ok(got.items.every((r) => r.deletedAt));
  assert.equal(await jen.backup.restore(got, new Set([job])), 1);
  await jen.store.sync(); await ray.store.sync();
  assert.equal((await ray.store.get(job)).rate, 4000);
  assert.equal(await ray.store.get(meal), null);
  assert.equal((await ray.store.get(kept)).name, 'Better soup');
  // The other adult's phone opens the same file, with no code
  assert.deepEqual([...all(await read(ray, text))], [meal]);
});

test('a backup still opens after the keys and the recovery code change; a kid\'s phone cannot open it', async () => {
  const { jen, made } = await start(), lyra = await add(jen, KID), ray = await add(jen, RAY);
  const { text } = await jen.backup.make();
  await jen.family.remove(ray.phone.me.phone);
  const code = jen.family.showCode();
  await jen.family.useCode(code);
  assert.deepEqual((await read(jen, text)).items, []);
  await assert.rejects(read(lyra, text), is('need_code'));
  await assert.rejects(read(jen, text, code), is('wrong_code'));
  assert.deepEqual((await read(jen, text, made.recoveryText)).items, []);
  assert.throws(() => jen.backup.parse('{"a":1}'), is('not_a_backup'));
  assert.throws(() => jen.backup.parse('photo'), is('not_a_backup'));
  const f = JSON.parse(text);
  await assert.rejects(read(jen, JSON.stringify({ ...f, at: f.at + 1 }), made.recoveryText), is('wrong_code'));
});

test('a family set up again from nothing gets everything back, matched by name', async () => {
  const old = await start(), jen = old.jen;
  await add(jen, KID);
  const lyra = await jen.member('Lyra'), jenRec = (await jen.people.list()).find((p) => p.name === 'Jen');
  const event = await jen.store.put('event', 'family', { name: 'Dentist', people: [jenRec.id] });
  const chore = await jen.store.put('chore', 'family', { name: 'Dishes' }, { owners: [lyra] });
  const acct = await jen.store.put('account', 'kidsMoney', { name: 'Savings' }, { owners: [lyra] });
  const { text } = await jen.backup.make();
  const fresh = await start();
  await assert.rejects(read(fresh.jen, text), is('need_code'));
  const got = await read(fresh.jen, text, old.made.recoveryText);
  assert.equal(got.items.length, 4); // Lyra and her three; Jen is here already
  assert.equal(await fresh.jen.backup.restore(got, all(got)), 4);
  await fresh.jen.store.sync();
  assert.equal(await fresh.jen.store.waiting(), 0);
  assert.deepEqual(await fresh.jen.names(), ['Jen', 'Lyra']);
  const now = await fresh.jen.member('Lyra');
  assert.notEqual(now, lyra);
  for (const id of [chore, acct]) assert.deepEqual((await fresh.jen.db.get('records', id)).owners, [now]);
  assert.deepEqual((await fresh.jen.store.get(event)).people, [(await fresh.jen.people.list()).find((p) => p.name === 'Jen').id]);
  assert.deepEqual((await read(fresh.jen, text, old.made.recoveryText)).items, []);
});

test('left out: a record whose owner is not restored, and a gift note about the person restoring', async () => {
  const old = await start(), jen = old.jen;
  await add(jen, KID); await jen.people.add(RAY); await jen.store.sync();
  await jen.store.put('chore', 'family', { name: 'Dishes' }, { owners: [await jen.member('Lyra')] });
  await jen.store.put('giftNote', 'family', { text: 'Scarf' }, { owners: [jen.phone.me.member] });
  const { text } = await jen.backup.make(), fresh = await start(), got = await read(fresh.jen, text, old.made.recoveryText);
  assert.ok(!got.items.some((r) => r.kind === 'giftNote'));
  const lyra = got.items.find((r) => r.body.name === 'Lyra').id;
  assert.equal(await fresh.jen.backup.restore(got, new Set([...all(got)].filter((id) => id !== lyra))), 1);
  assert.deepEqual(await fresh.jen.names(), ['Jen', 'Ray']);
});

test('kid to adult: their phone gets the money key and every money record, earlier ones included', async () => {
  const { jen } = await start(), lyra = await add(jen, KID), member = lyra.phone.me.member;
  const job = await jen.store.put('job', 'money', { rate: 4000 });
  await jen.store.sync();
  await jen.store.put('meal', 'family', { name: 'Tacos' });
  await jen.store.sync(); await lyra.store.sync(); // past the job, which she was never sent
  assert.equal(await lyra.db.get('records', job), undefined);
  await jen.family.setRole(member, 'adult');
  await lyra.store.sync();
  assert.equal(lyra.phone.me.role, 'adult');
  assert.equal((await lyra.store.get(job)).rate, 4000);
  assert.ok(lyra.family.look().phones.length === 2);
  await lyra.phone.lock(); await lyra.phone.unlockPin('222222');
  assert.ok(lyra.phone.rings.money);
  await jen.family.setRole(member, 'adult'); // already done: nothing happens
});

test('the phone finds out while looking at the roster, not syncing: money records still all come', async () => {
  const { jen } = await start(), lyra = await add(jen, KID);
  const job = await jen.store.put('job', 'money', { rate: 4000 });
  await jen.store.put('meal', 'family', { name: 'Tacos' });
  await jen.store.sync(); await lyra.store.sync();
  await jen.family.setRole(lyra.phone.me.member, 'adult');
  await lyra.family.refresh();
  await lyra.store.sync();
  assert.equal((await lyra.store.get(job)).rate, 4000);
});

test('who may change a role, and when', async () => {
  const { jen } = await start(), lyra = await add(jen, KID), ray = await add(jen, RAY);
  await assert.rejects(lyra.api('/api/members/role', { member: lyra.phone.me.member, role: 'adult', epoch: lyra.family.epoch(), wraps: {} }), is('not_allowed'));
  await assert.rejects(jen.family.setRole(jen.phone.me.member, 'kid'), is('yourself'));
  await assert.rejects(jen.family.setRole(ray.phone.me.member, 'kid'), is('has_phone'));
  await jen.family.refresh();
  await assert.rejects(jen.api('/api/members/role', { member: lyra.phone.me.member, role: 'adult', epoch: jen.family.epoch(), wraps: {} }), is('look_again')); // a phone left without its key
  await jen.family.remove(ray.phone.me.phone);
  await jen.family.setRole(ray.phone.me.member, 'kid');
  const again = await joins(jen, ray.phone.me.member);
  assert.deepEqual(Object.keys(again.phone.rings).sort(), ['family', 'kidsMoney']);
  // Her account is locked so kids can read it: it moves to the money key before she can become an adult
  await jen.store.put('account', 'kidsMoney', { name: 'Savings' }, { owners: [lyra.phone.me.member] });
  await jen.store.sync();
  await assert.rejects(jen.family.setRole(lyra.phone.me.member, 'adult'), is('records_first'));
});

test('kinds locked by who owns them are the same on the phone and the server', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../public/js/core/backup.js', import.meta.url), 'utf8');
  const phone = Object.fromEntries([...src.match(/BY_OWNER = \{([^}]+)/)[1].matchAll(/(\w+): '(\w+)'/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(phone, Object.fromEntries(Object.entries(KINDS).filter(([, v]) => v.kidOwned).map(([n, v]) => [n, v.kidOwned])));
});
