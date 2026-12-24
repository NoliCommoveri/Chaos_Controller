// Keeps a copy of the app on the phone so it opens with no signal and installs in Chrome. The newest version is
// always tried first; the copy is used only when there's no answer within a few seconds. /api, /ops and the
// prototype never go through here, and no records are ever in the copy.
// tests/app-files.test.mjs fails if a file is missing from FILES. Plan: docs/plan/01-architecture.md
const FILES = [
  '/', '/manifest.webmanifest',
  '/css/activity.css', '/css/app.css', '/css/dinner.css', '/css/game.css', '/css/phone.css', '/css/profile.css', '/css/start.css', '/css/tokens.css', '/fonts/manrope.woff2', '/fonts/sora.woff2',
  '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png',
  '/js/app.js', '/js/core/activities.js', '/js/core/backup.js', '/js/core/bank.js', '/js/core/businesses.js', '/js/core/categorize.js', '/js/core/crypto.js', '/js/core/dates.js', '/js/core/dinner.js', '/js/core/family-keys.js', '/js/core/family.js', '/js/core/game.js', '/js/core/hlc.js', '/js/core/idb.js', '/js/core/keep.js',
  '/js/core/keyring.js', '/js/core/merge.js', '/js/core/money.js', '/js/core/moves.js', '/js/core/people.js', '/js/core/phone.js', '/js/core/profiles.js', '/js/core/purchases.js', '/js/core/store.js', '/js/core/transactions.js',
  '/js/pages/accounts.js', '/js/pages/activities.js', '/js/pages/backup.js', '/js/pages/bank.js', '/js/pages/businesses.js', '/js/pages/categories.js', '/js/pages/dinner.js', '/js/pages/family.js', '/js/pages/game.js', '/js/pages/home.js', '/js/pages/keep.js', '/js/pages/money.js', '/js/pages/more.js', '/js/pages/people-forms.js', '/js/pages/profiles.js', '/js/pages/questions.js', '/js/pages/scan.js', '/js/pages/settings.js', '/js/pages/start.js', '/js/pages/transactions.js',
  '/js/shared/activity-figures.js', '/js/shared/charge-match.js', '/js/shared/game-figures.js', '/js/shared/icons-phone.js', '/js/shared/icons.js', '/js/shared/profile-figures.js', '/js/shared/purchase-match.js', '/js/shared/questions.js', '/js/shared/sheets.js', '/js/shared/ui.js', '/js/shared/views-accounts.js', '/js/shared/views-activities.js', '/js/shared/views-businesses.js', '/js/shared/views-categories.js', '/js/shared/views-dinner.js', '/js/shared/views-game.js', '/js/shared/views-home.js', '/js/shared/views-keep.js', '/js/shared/views-profiles.js', '/js/shared/views-questions.js', '/js/shared/views-transactions.js', '/js/shared/views.js', '/vendor/qrcode.js',
];
const COPY = 'chaos-app', WAIT = 4000;

self.addEventListener('install', (e) => e.waitUntil((async () => {
  await (await caches.open(COPY)).addAll(FILES.map((u) => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !FILES.includes(u.pathname)) return;
  e.respondWith((async () => {
    const copy = await caches.open(COPY);
    const net = fetch(e.request).then((r) => { if (r.ok) e.waitUntil(copy.put(u.pathname, r.clone())); return r; });
    net.catch(() => {});
    const kept = await copy.match(u.pathname);
    if (!kept) return net;
    return Promise.race([net.catch(() => kept), new Promise((ok) => setTimeout(ok, WAIT, kept))]);
  })());
});
