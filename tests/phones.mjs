// For tests: a family on the real Worker with an in-memory database, and phones that join it, with everything the
// app gives a phone except its screens. Plan: docs/plan/09-keys-and-phones.md
import { fakeD1 } from './fake-d1.mjs';
import { fakeSimplefin } from '../tools/fake-simplefin.mjs';
import worker from '../worker/src/index.js';
import { newSetupCode } from '../worker/src/family.js';
import { memoryDb } from '../public/js/core/idb.js';
import { createPhone } from '../public/js/core/phone.js';
import { createStore } from '../public/js/core/store.js';
import { createApi, createFamily } from '../public/js/core/family.js';
import { createPeople, localDay } from '../public/js/core/people.js';
import { createMoney } from '../public/js/core/money.js';
import { createTransactions } from '../public/js/core/transactions.js';
import { createBusinesses } from '../public/js/core/businesses.js';
import { createBank } from '../public/js/core/bank.js';
import { createBackup } from '../public/js/core/backup.js';
import { createDinner } from '../public/js/core/dinner.js';
import { createActivities } from '../public/js/core/activities.js';
import { createProfiles } from '../public/js/core/profiles.js';
import { createGame } from '../public/js/core/game.js';
import { createKeep } from '../public/js/core/keep.js';
await import('../public/js/shared/charge-match.js'); await import('../public/js/shared/purchase-match.js'); await import('../public/js/shared/questions.js'); await import('../public/js/shared/profile-figures.js'); await import('../public/js/shared/game-figures.js');

export function device(env) {
  const db = memoryDb(), d = { db, net: { answer: (path, next) => next() } }; // a test may replace answer: fail a call, or do something first
  d.phone = createPhone({ db, rounds: 1000 });
  d.api = createApi({ base: 'https://x', token: () => d.phone.me?.token, fetch: async (url, o) => d.net.answer(new URL(url).pathname, () => worker.fetch(new Request(url, o), env)) });
  d.family = createFamily({ db, phone: d.phone, api: d.api });
  d.store = createStore({ db, phone: d.phone, api: d.api, family: d.family });
  d.people = createPeople({ store: d.store, family: d.family });
  d.money = createMoney({ store: d.store, family: d.family });
  d.tx = createTransactions({ store: d.store, phone: d.phone, family: d.family });
  d.bank = createBank({ db, phone: d.phone, api: d.api, family: d.family, store: d.store, money: d.money, settle: () => d.tx.settle() });
  d.dinner = createDinner({ store: d.store, phone: d.phone, family: d.family });
  d.businesses = createBusinesses({ store: d.store, after: async () => await d.tx.settle() + await d.dinner.link() });
  d.activities = createActivities({ store: d.store, phone: d.phone });
  d.profiles = createProfiles({ store: d.store, phone: d.phone, today: () => d.today ?? localDay() });
  d.games = createGame({ store: d.store, phone: d.phone, family: d.family, activities: d.activities, today: () => d.today ?? localDay(), now: () => d.clock ?? Date.now() });
  d.keep = createKeep({ store: d.store, family: d.family, phone: d.phone, money: d.money, today: () => d.today ?? localDay() });
  d.backup = createBackup({ db, phone: d.phone, family: d.family, store: d.store, people: d.people });
  d.sync = async () => { await d.store.sync(); if (await d.bank.refresh() + (d.phone.me.role === 'adult' ? await d.money.tidy() + await d.businesses.after() : 0)) await d.store.sync(); await d.bank.load(); return d; };
  d.begin = async () => { await d.store.start(); await d.family.refresh(); await d.store.sync(); return d; };
  d.named = async () => Object.fromEntries((await d.money.accounts()).map((a) => [a.name, a]));
  return d;
}
export async function start(more = {}) {
  const banks = fakeSimplefin(), env = { DB: fakeD1(), OPS_TOKEN: 'ops', BANK_KEY: 'k'.repeat(40), bankFetch: banks.fetch, ...more };
  await worker.fetch(new Request('https://x/api/health'), env);
  const jen = device(env);
  await jen.family.setUp('111111', await jen.family.make(), await newSetupCode(env));
  await jen.begin();
  await jen.people.addMe(jen.phone.me.member, { name: 'Jen', birthday: '1984-04-12', color: 'p6' });
  await jen.store.sync();
  return { env, jen, banks };
}
export async function add(by, env, role, name) {
  const id = await by.people.add({ role, name, birthday: '2014-06-14', color: 'p4' }), { member } = await by.store.get(id);
  await by.store.sync();
  const d = device(env);
  await by.family.openAdding(); await d.family.ask();
  await by.family.approve(await by.family.waiting(), member);
  await d.family.finishJoin('222222', await d.family.approved());
  return d.begin();
}
