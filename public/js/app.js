// The app's shell: routes (#name, #name-sub), the top bar and bottom navigation, what every screen is given,
// locking and unlocking, and when it syncs. Screens are in js/pages/; what they look like is js/shared/.
// Plan: docs/plan/09-keys-and-phones.md, docs/design/README.md
import { openDb } from './core/idb.js';
import { createPhone } from './core/phone.js';
import { createStore } from './core/store.js';
import { createApi, createFamily } from './core/family.js';
import { createPeople, localDay } from './core/people.js';
import { createBackup } from './core/backup.js';
import { createMoney } from './core/money.js';
import { createTransactions } from './core/transactions.js';
import { createBusinesses } from './core/businesses.js';
import { createBank } from './core/bank.js';
import { createDinner } from './core/dinner.js';
import { createActivities } from './core/activities.js';
import { createProfiles } from './core/profiles.js';
import { createGame } from './core/game.js';
import { createKeep } from './core/keep.js';
import { start } from './pages/start.js';
import { home } from './pages/home.js';
import { money as moneyPage } from './pages/money.js';
import { accounts } from './pages/accounts.js';
import { transactions } from './pages/transactions.js';
import { businesses as businessPage } from './pages/businesses.js';
import { categories } from './pages/categories.js';
import { family as familyPage } from './pages/family.js';
import { dinner as dinnerPage } from './pages/dinner.js';
import { activities as activityPage, activitylist } from './pages/activities.js';
import { gifts, profile, profiles as profilesPage } from './pages/profiles.js';
import { questions } from './pages/questions.js';
import { game } from './pages/game.js';
import { more } from './pages/more.js';
import { settings } from './pages/settings.js';

const { ui, views: V } = globalThis.CC;
const pages = { start, home, money: moneyPage, accounts, transactions, businesses: businessPage, categories, family: familyPage, dinner: dinnerPage, activities: activityPage, activitylist, profiles: profilesPage, profile, gifts, questions, game, more, settings };
const NAV = [['home', 'home', 'Home'], ['money', 'coin', 'Money'], ['family', 'family', 'Family'], ['more', 'more', 'More']];
const SYNC_EVERY = 60000, INVITED_EVERY = 15000; // on the screens a game's invitation shows on
const root = document.getElementById('app');

const db = await openDb();
const phone = createPhone({ db });
const api = createApi({ fetch: (...a) => fetch(...a), token: () => phone.me?.token, onRemoved: erase });
const family = createFamily({ db, phone, api });
const store = createStore({ db, phone, api, family });
const people = createPeople({ store, family });
const money = createMoney({ store, family });
const txs = createTransactions({ store, phone, family });
const bank = createBank({ db, phone, api, family, store, money, settle: () => txs.settle() });
const dinner = createDinner({ store, phone, family });
const businesses = createBusinesses({ store, after: async () => await txs.settle() + await dinner.link() });
const activities = createActivities({ store, phone });
const profiles = createProfiles({ store, phone });
const games = createGame({ store, phone, family, activities });
const keep = createKeep({ store, family, phone, money });
const backup = createBackup({ db, phone, family, store, people });
const { sheet, closeSheet, toast } = globalThis.CC.sheets(root);

const theme = () => { try { return localStorage.getItem('cc-theme') || 'dark'; } catch { return 'dark'; } };
export const app = {
  root, db, phone, api, family, store, people, money, txs, businesses, bank, dinner, activities, profiles, games, keep, backup, sheet, closeSheet, toast,
  // tx: every transaction, sorted; cats: categories in use; places: every account a transaction may name, archived too
  // biz: the businesses in use that this person may see
  // acts: the activities in use with their entries; reading: Reading Time's id
  // meals: those in use; nights: every night with something on it, by date
  // questions: those in use; answers: every one; suggested: waiting; notes: gift notes this person may see; quiz: this visit's cards, quizKept: what this phone skipped
  // game: the guessing game going on for this person, and the finished ones
  game: { live: null, past: [] },
  // review: logged purchases with a possible match or none, for adults
  review: { possible: [], unmatched: [] },
  questions: [], answers: [], suggested: [], notes: [], quiz: {}, quizKept: {},
  list: [], accounts: [], tx: [], cats: [], biz: [], places: [], meals: [], nights: {}, acts: [], reading: null, kept: [], everyone: [], me: null, today: localDay, counted: () => money.counted(app.accounts), lastSync: 0, lastBackup: 0, installer: null, theme,
  render, refresh, go: (to) => { if (location.hash === '#' + to) render(); else location.hash = to; },
  setTheme(t) { try { localStorage.setItem('cc-theme', t); } catch { /* this visit only */ } root.classList.toggle('light', t === 'light'); refresh(); },
  // What went wrong, in the app's words
  says: (e) => ({ offline: 'No connection', maintenance: 'Temporarily unavailable', too_many_tries: 'Too many attempts. Try again later.' }[e?.code] ?? 'Request failed. Try again.'),
  opened, syncNow, quick, lockNow, load,
};

// ---------- screens ----------
let current = null;
const states = {};
function route() {
  const h = location.hash.slice(1) || 'home', i = h.indexOf('-');
  const name = pages[h] ? h : i > 0 && pages[h.slice(0, i)] ? h.slice(0, i) : 'home';
  return { name, arg: name === h ? '' : h.slice(i + 1) };
}
// Where this phone may be: before it's set up, the start screens; locked, the lock screen and the recovery code
function allowed({ name, arg }) {
  if (phone.isOpen()) return name !== 'start' || ['finger', 'code', 'family'].includes(arg) ? null : 'home';
  if (phone.me) return name === 'start' && (arg === 'lock' || (phone.me.role === 'adult' && ['recover', 'pin'].includes(arg))) ? null : 'start-lock';
  return name === 'start' && !['lock', 'finger', 'code', 'family'].includes(arg) ? null : 'start';
}
const val = (x, c) => (typeof x === 'function' ? x(c) : x);
const ctx = (r) => ({ app, arg: r.arg, st: (states[r.name + '/' + r.arg] ??= {}), adult: phone.me?.role === 'adult' });
function parts(page, c) {
  const back = val(page.back, c), title = val(page.title, c) || '';
  return { title, bar: `<header class="bar">${back ? `<a class="ib tap" href="#${back}" aria-label="Back">${ui.ic('back')}</a>` : page.left?.(c) || '<span></span>'}<h1${title ? '' : ' aria-hidden="true"'}>${title}</h1>${page.right?.(c) || '<span></span>'}</header>` };
}
function render() {
  const r = route(), to = allowed(r);
  if (to) return location.replace('#' + to); // draws when the address changes
  const page = pages[r.name], c = ctx(r), key = r.name + '/' + r.arg;
  if (key !== current) { pages[current?.split('/')[0]]?.leave?.(); page.enter?.(c); }
  current = key;
  const { bar } = parts(page, c), body = page.render(c), said = root.querySelector('.toast');
  root.className = 'cc app' + (theme() === 'light' ? ' light' : '');
  root.innerHTML = `${page.overlay ? '' : bar}<main class="scr${page.overlay ? ' overlay' : ''}" id="main">${page.overlay ? bar : ''}${body}</main>
    ${page.bare ? '' : `<nav class="nav" aria-label="Main">${NAV.map(([n, i, l]) => `<a class="tap" href="#${n}"${n === page.tab ? ' aria-current="page"' : ''}>${ui.ic(i)}${l}</a>`).join('')}</nav>`}`;
  if (said) root.append(said); // a message said on the way here stays up
  page.bind?.(root.querySelector('main'), c);
}
// Draws the same screen again in place: same scroll, same focus, an open sheet left alone
function refresh() {
  const m = root.querySelector('main'), r = route();
  if (!m || r.name + '/' + r.arg !== current) return render();
  const page = pages[r.name], c = ctx(r), top = m.scrollTop, a = document.activeElement;
  const focus = m.contains(a) ? (a.id ? '#' + a.id : a.dataset.chip ? `[data-chip="${a.dataset.chip}"][data-v="${a.dataset.v}"]` : null) : null;
  const { bar, title } = parts(page, c), h1 = root.querySelector('.bar h1');
  m.innerHTML = (page.overlay ? bar : '') + page.render(c);
  if (!page.overlay && h1.innerHTML !== title) h1.innerHTML = title;
  m.scrollTop = top;
  if (focus) m.querySelector(focus)?.focus({ preventScroll: true });
  page.bind?.(m, c);
}

// ---------- opening, locking, erasing ----------
let seen = '';
function load() { return store.glance(loadAll); }
async function loadAll() {
  if (!phone.isOpen()) return false;
  const now = () => JSON.stringify([app.list, family.look()?.epoch, app.lastSync, app.accounts, app.tx, app.review, app.cats, app.biz, app.places, app.kept, app.everyone, app.meals, app.nights, app.acts, app.questions, app.answers, app.suggested, app.notes, app.game, bank.state(), bank.waiting(), bank.hidden(), bank.fault(), bank.messages(), bank.attention()]);
  app.list = await people.list();
  app.me = app.list.find((p) => p.member === phone.me.member) ?? null;
  if (app.me) await phone.keepWho(app.me);
  app.accounts = await money.accounts();
  app.tx = V.transactions.sorted(await txs.list()); app.cats = await txs.categories(); app.places = await money.named(); app.biz = await businesses.list();
  await bank.load();
  await look();
  ({ meals: app.meals, nights: app.nights } = await dinner.load());
  ({ list: app.acts, reading: app.reading } = await activities.load());
  Object.assign(app, await profiles.load());
  app.game = await games.load();
  app.quizKept = (await db.get('meta', 'quiz')) ?? {};
  app.everyone = await keep.everyone();
  if (phone.me.role === 'adult') app.kept = await keep.list();
  app.lastSync = (await db.get('meta', 'lastSync')) ?? 0;
  app.lastBackup = await backup.last();
  // Against the last load, not the start of this one: what the banks sent is already in by now
  const was = seen; seen = now();
  return seen !== was;
}
// Which logged purchases want an adult's look, by the day each account's bank data is from
async function look() {
  const day = new Map(bank.dates().filter((x) => x.account && x.at).map((x) => [x.account, localDay(x.at)]));
  app.review = phone.me.role === 'adult' ? await txs.purchases.review((a) => day.get(a)) : { possible: [], unmatched: [] };
  const what = new Map([...app.review.possible.map((x) => [x.id, 'possible']), ...app.review.unmatched.map((id) => [id, 'unmatched'])]);
  app.tx = app.tx.map((t) => (what.has(t.id) ? { ...t, review: what.get(t.id) } : t));
}
// Just opened: what's on this phone shows at once, then the newest comes. A recovery code not yet written down
// comes back first.
async function opened(to) {
  await family.load();
  await store.start();
  if (!family.look()) await family.refresh().catch(() => {});
  if (!family.look() || !(await store.list('person')).length) await syncNow(); // a phone just added has nothing yet
  await load();
  app.go(to !== 'start-finger' && await phone.sheet() ? 'start-code' : to);
  syncNow();
}
let syncing = 0, strays = true; // whether any transaction may be out of step with its account
async function syncNow() {
  if (!phone.isOpen()) return false;
  syncing++;
  let fromHere = 0;
  try {
    const { changed } = await store.sync();
    const fromBanks = await bank.refresh().catch((e) => { if (!['offline', 'removed', 'maintenance'].includes(e.code)) console.error(e); return 0; });
    strays ||= changed + fromBanks > 0;
    if (strays && phone.me.role === 'adult') { try { fromHere += await money.tidy() + await businesses.after(); strays = false; } catch (e) { if (e.code !== 'offline') console.error(e); } } // tried again next time
    if (fromHere + fromBanks + await activities.begin() + await keep.expire()) await store.sync(); // what the banks sent, transactions that follow their account, and the starting activities, and deletions whose 30 days are over
    if (await load()) redraw();
    return true;
  } catch (e) { if (e.code !== 'offline' && e.code !== 'removed' && e.code !== 'LOCKED') console.error(e); return false; } finally { syncing--; }
}
// Only what other phones sent, without the banks: often enough for a game
let quickly = false, onceMore = false;
async function quick() {
  if (!phone.isOpen()) return;
  if (quickly) { onceMore = true; return; }
  quickly = true;
  try {
    do {
      onceMore = false;
      const { changed } = await store.sync();
      strays ||= changed > 0;
      if (changed && await load()) redraw();
    } while (onceMore);
  } catch (e) { if (!['offline', 'removed', 'maintenance', 'LOCKED'].includes(e.code)) console.error(e); } finally { quickly = false; }
}
// Never under someone's typing: a screen with a filled-in form isn't drawn again
const redraw = () => { if (!pages[route().name].bare && !root.querySelector('main').contains(document.activeElement?.closest?.('input,textarea,select'))) refresh(); };
async function lockNow() {
  closeSheet(true);
  await phone.lock();
  bank.forget();
  store.forget(); app.list = []; app.accounts = []; app.tx = []; app.review = { possible: [], unmatched: [] }; app.cats = []; app.places = []; app.meals = []; app.nights = {}; app.acts = []; app.biz = []; app.questions = []; app.answers = []; app.suggested = []; app.notes = []; app.game = { live: null, past: [] }; app.quiz = {}; app.quizKept = {}; app.kept = []; app.everyone = [];
  app.go('start-lock');
}
// An adult removed this phone: everything it stored goes (decision 142)
async function erase() {
  closeSheet(true);
  await phone.lock();
  await db.wipe();
  bank.forget();
  phone.me = null; store.forget(); app.list = []; app.accounts = []; app.tx = []; app.review = { possible: [], unmatched: [] }; app.cats = []; app.places = []; app.meals = []; app.nights = {}; app.acts = []; app.biz = []; app.questions = []; app.answers = []; app.suggested = []; app.notes = []; app.game = { live: null, past: [] }; app.quiz = {}; app.quizKept = {}; app.kept = []; app.everyone = []; app.me = null;
  app.go('start');
  toast('This phone was removed');
}

// ---------- the phone's own events ----------
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return closeSheet();
  if (root.querySelector('.sheet')) return;
  const k = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'del' : null;
  if (k) root.querySelector(`.keypad [data-k="${k}"]`)?.click();
});
window.addEventListener('hashchange', () => { closeSheet(true); render(); });
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) return phone.left();
  if (phone.isOpen()) { if (await phone.back()) syncNow(); else lockNow(); } else if (phone.me) checkIn();
});
window.addEventListener('online', () => syncNow());
setInterval(async () => { if (!document.hidden && phone.isOpen()) { await phone.left(); syncNow(); } }, SYNC_EVERY);
setInterval(() => { if (!document.hidden && pages[route().name].invites) quick(); }, INVITED_EVERY);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); app.installer = e; if (route().name === 'settings') redraw(); });
window.addEventListener('appinstalled', () => { app.installer = null; if (route().name === 'settings') redraw(); });
// A locked phone still asks whether it's been removed, so it erases itself without being opened
const checkIn = () => api('/api/family').catch(() => {});

root.classList.toggle('light', theme() === 'light');
await phone.load();
if (phone.me && await phone.back()) await opened(/^#start|^$/.test(location.hash) ? 'home' : location.hash.slice(1));
else { render(); if (phone.me) checkIn(); }
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
