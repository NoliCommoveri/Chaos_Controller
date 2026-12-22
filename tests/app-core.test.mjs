// The app's own core against the real Worker: setup, joining, PIN and staying open, the people list, two phones
// changing the same record, a new key after a phone is removed, the recovery code, and a removed phone erasing
// itself. Plan: docs/plan/09-keys-and-phones.md, docs/plan/10-write-rules-and-history.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import worker from '../worker/src/index.js';
import { newSetupCode } from '../worker/src/family.js';
import { memoryDb } from '../public/js/core/idb.js';
import { createPhone, lockDue } from '../public/js/core/phone.js';
import { createStore } from '../public/js/core/store.js';
import { createApi, createFamily } from '../public/js/core/family.js';
import { createPeople } from '../public/js/core/people.js';

const newEnv = async () => { const env = { DB: fakeD1(), OPS_TOKEN: 'ops' }; await worker.fetch(new Request('https://x/api/health'), env); return env; };
const ME = { name: 'Jen', birthday: '1984-04-12', color: 'p6' };
function device(env, db = memoryDb()) {
  const d = { db, t: Date.now(), offline: false, drop: null, wiped: 0 };
  const now = () => d.t;
  d.phone = createPhone({ db, now, rounds: 1000 });
  d.api = createApi({ base: 'https://x', token: () => d.phone.me?.token,
    fetch: async (url, o) => { if (d.offline) throw new TypeError('no'); const r = await worker.fetch(new Request(url, o), env); if (d.drop === new URL(url).pathname) { d.drop = null; throw new TypeError('lost'); } return r; },
    onRemoved: async () => { d.wiped++; await d.phone.lock(); await db.wipe(); d.phone.me = null; } });
  d.family = createFamily({ db, phone: d.phone, api: d.api });
  d.store = createStore({ db, phone: d.phone, api: d.api, family: d.family, now });
  d.people = createPeople({ store: d.store, family: d.family });
  d.begin = async () => { await d.store.start(); await d.family.refresh(); await d.store.sync(); return d; };
  d.names = async () => (await d.people.list('2026-12-22')).map((p) => p.name);
  return d;
}
async function start() {
  const env = await newEnv(), jen = device(env), made = await jen.family.make();
  await jen.family.setUp('111111', made, await newSetupCode(env));
  await jen.begin();
  await jen.people.addMe(jen.phone.me.member, ME);
  await jen.store.sync();
  return { env, jen, made };
}
async function add(by, env, person) {
  const id = person.id ?? await by.people.add(person);
  const { member } = await by.store.get(id);
  await by.store.sync();
  const d = device(env);
  await by.family.openAdding();
  const shown = await d.family.ask(), w = await by.family.waiting();
  assert.equal(w.digits, shown);
  assert.equal(await d.family.approved(), null);
  await by.family.approve(w, member);
  await by.people.namePhone(member, w.id, `${person.name}'s phone`);
  await by.store.sync();
  await d.family.finishJoin('222222', await d.family.approved());
  assert.equal(await d.family.joining(), undefined);
  return d.begin();
}
const LYRA = { role: 'kid', name: 'Lyra', birthday: '2014-06-14', color: 'p4' }, RAY = { role: 'adult', name: 'Ray', birthday: '1982-09-03', color: 'p1' };
const is = (code) => (e) => e.code === code;

test('setup, people, and a kid and an adult joining', async () => {
  const { env, jen } = await start();
  const lyra = await add(jen, env, LYRA), ray = await add(jen, env, RAY);
  await jen.store.sync(); await lyra.store.sync();
  for (const d of [jen, lyra, ray]) assert.deepEqual(await d.names(), ['Jen', 'Ray', 'Lyra']);
  const [, , kid] = await jen.people.list('2026-12-22');
  assert.deepEqual([kid.adult, kid.age, kid.login, lyra.phone.me.role], [false, 12, true, 'kid']);
  assert.deepEqual(Object.keys(lyra.phone.rings).sort(), ['family', 'kidsMoney']);
  await lyra.family.refresh();
  assert.equal(lyra.family.look().phones, undefined);
});

test('nothing kept on the phone is readable: no names, birthdays or PIN (the lock screen\'s own name aside)', async () => {
  const { jen } = await start();
  // Locked text is left out: at random it can spell a short name
  const kept = JSON.stringify([await jen.db.all('records'), await jen.db.all('meta')]).replace(/[A-Za-z0-9+/_-]{24,}/g, '');
  for (const s of ['Jen', '1984', '111111']) assert.ok(!kept.includes(s), s);
});

test('PIN: wrong ones wait after five and stop after ten; the right one opens', async () => {
  const { jen } = await start(), p = jen.phone;
  await p.lock();
  for (let i = 1; i <= 4; i++) await assert.rejects(p.unlockPin('999999'), is('PIN_WRONG'));
  assert.equal(p.pinState().waitMs, 0);
  await assert.rejects(p.unlockPin('999999'), is('PIN_WRONG'));
  assert.equal(p.pinState().waitMs, 60000);
  await assert.rejects(p.unlockPin('111111'), is('PIN_WAIT'));
  jen.t += 61000;
  await p.unlockPin('111111');
  assert.ok(p.isOpen()); assert.equal(p.pinState().fails, 0);
  await assert.rejects(p.changePin('999999', '333333'), is('PIN_WRONG'));
  await p.changePin('111111', '333333');
  await p.lock();
  await assert.rejects(p.unlockPin('111111'), is('PIN_WRONG'));
  await p.unlockPin('333333');
  await p.lock();
  for (let i = 1; i <= 10; i++) { jen.t += 3600000; await assert.rejects(p.unlockPin('999999'), is('PIN_WRONG')); }
  jen.t += 36000000;
  await assert.rejects(p.unlockPin('333333'), is('PIN_WAIT'));
  assert.ok(p.pinState().blocked);
});

test('staying open: opens again without a PIN until the time is up; Lock Now ends it', async () => {
  const { env, jen } = await start();
  const reopen = async () => { const d = device(env, jen.db); d.t = jen.t; await d.phone.load(); return d; };
  await jen.phone.left();
  jen.t += 59 * 60000;
  let d = await reopen();
  assert.equal(await d.phone.back(), true);
  await d.family.load(); await d.store.start();
  assert.deepEqual(await d.names(), ['Jen']);
  await d.phone.left();
  jen.t += 61 * 60000; d = await reopen();
  assert.equal(await d.phone.back(), false); assert.ok(!d.phone.isOpen());
  await d.phone.unlockPin('111111'); await d.phone.lock();
  assert.equal(await (await reopen()).phone.back(), false);
  const at = (s) => new Date(s).getTime();
  assert.equal(lockDue({ after: 'day', leftAt: at('2026-12-22T09:00'), now: at('2026-12-22T23:59') }), false);
  assert.equal(lockDue({ after: 'day', leftAt: at('2026-12-22T23:59'), now: at('2026-12-23T00:01') }), true);
});

test('two phones change the same person offline: both changes are kept; colors swap', async () => {
  const { env, jen } = await start(), ray = await add(jen, env, RAY);
  await jen.store.sync();
  const id = (await jen.people.list()).find((p) => p.name === 'Jen').id;
  await jen.people.change(id, { name: 'Jennifer' });
  ray.offline = true;
  await ray.people.change(id, { birthday: '1984-04-13' });
  await assert.rejects(ray.store.sync(), is('offline'));
  assert.equal(await ray.store.waiting(), 1);
  await jen.store.sync(); ray.offline = false; await ray.store.sync(); await jen.store.sync();
  for (const d of [jen, ray]) { const p = await d.store.get(id); assert.deepEqual([p.name, p.birthday, await d.store.waiting()], ['Jennifer', '1984-04-13', 0]); }
  await jen.people.edit(id, { name: 'Jen', birthday: '1984-04-12', color: 'p1' });
  assert.deepEqual((await jen.people.list()).map((p) => [p.name, p.color]), [['Jen', 'p1'], ['Ray', 'p6']]);
});

test("removing a phone: it erases itself, the others get the new keys, and a change waiting under the old key still goes", async () => {
  const { env, jen } = await start(), lyra = await add(jen, env, LYRA), ray = await add(jen, env, RAY);
  await ray.store.put('event', 'family', { v: 1, title: 'Dentist' }, { id: 'event-one-x' });
  await jen.family.remove(lyra.phone.me.phone);
  assert.equal(jen.phone.rings.family.version, 2);
  await ray.store.sync();
  assert.equal(ray.phone.rings.family.version, 2);
  assert.equal(await ray.store.waiting(), 0);
  await jen.store.sync();
  assert.equal((await jen.store.get('event-one-x')).title, 'Dentist');
  await jen.phone.lock(); await jen.phone.unlockPin('111111');
  assert.equal(jen.phone.rings.family.version, 2);
  assert.deepEqual(await jen.names(), ['Jen', 'Ray', 'Lyra']);
  await assert.rejects(lyra.store.sync(), is('removed'));
  assert.deepEqual([lyra.wiped, await lyra.db.all('records'), await lyra.db.all('meta')], [1, [], []]);
  // Ray hears of what Jen did to Lyra's phone, and Jen doesn't hear of her own
  await ray.family.refresh(); await ray.store.sync();
  const seen = (d) => d.people.list().then((l) => d.people.news(l, d.phone.me, 0).map((n) => [n.text, n.by]));
  assert.deepEqual(await seen(ray), [["Lyra's phone removed", 'Jen'], ["Lyra's phone added", 'Jen']] /* newest first */);
  assert.deepEqual(await seen(jen), []);
});

test('declined: the new phone is told, and may ask again', async () => {
  const { env, jen } = await start(), d = device(env);
  await assert.rejects(d.family.ask(), is('not_adding'));
  await jen.family.openAdding(); await d.family.ask();
  await jen.family.decline(await jen.family.waiting());
  await assert.rejects(d.family.approved(), is('signed_out'));
  await d.family.cancelJoin();
  assert.match(await d.family.ask(), /^\d{3} \d{3}$/);
});

test('the recovery code: a new phone, a forgotten PIN, and a new code in place of the old', async () => {
  const { env, jen, made } = await start();
  assert.equal(await jen.phone.sheet(), made.recoveryText);
  const d = device(env);
  await assert.rejects(d.family.findCode('nonsense'), is('wrong_code'));
  const found = await d.family.findCode(made.recoveryText.toLowerCase());
  assert.deepEqual(found.people.map((p) => p.name), ['Jen']);
  await d.family.restore('444444', found, found.people[0].member);
  await d.begin();
  assert.deepEqual(await d.names(), ['Jen']);
  await jen.family.refresh();
  assert.equal(jen.people.news(await jen.people.list(), jen.phone.me, 0).length, 1); // her own number, but not her doing
  // Forgotten PIN on a phone that's already the family's
  await jen.phone.lock();
  await jen.phone.newPin('555555', (await jen.family.findCode(made.recoveryText)).rings);
  await jen.phone.lock(); await jen.phone.unlockPin('555555');
  assert.deepEqual(await jen.names(), ['Jen']);
  // The keys change while the new code is on screen: the code written down still works
  const text = jen.family.showCode();
  await d.people.add(LYRA);
  await jen.family.useCode(text);
  await assert.rejects(d.family.findCode(made.recoveryText), is('wrong_code'));
  assert.ok((await d.family.findCode(text)).rings.money);
});

test('setup saved but its answer lost: trying again opens the family that was made', async () => {
  const env = await newEnv(), jen = device(env), made = await jen.family.make(), code = await newSetupCode(env);
  await assert.rejects(jen.family.setUp('111111', made, 'AAAAAAAA'), is('wrong_code'));
  jen.drop = '/api/setup';
  await assert.rejects(jen.family.setUp('111111', made, code), is('offline'));
  await jen.family.setUp('111111', made, code, true);
  await jen.begin();
  assert.deepEqual([jen.phone.me.role, await jen.phone.sheet()], ['adult', made.recoveryText]);
});
