# Code map

One line per folder or file that matters.

| Path | What it is |
| --- | --- |
| `public/css/tokens.css` | Design tokens: fonts, colors for both themes, person colors, spacing, corners, motion |
| `public/fonts/` | Sora and Manrope, served from the site |
| `public/design-system.html` | Design system review page, built from the tokens |
| `tests/tokens.test.js` | Contrast check on every text color and ground, both themes |
| `public/prototype/` | Clickable prototype (the plan): `index.html`, `css/proto.css` the controls and phone frame, `js/app.js` shell, `js/data.js` sample data, `js/data-businesses.js` the businesses and locations everything else names, `js/view.js` who sees what, `js/bill-pay.js` bill payments (days overdue, parts, finding payments), `js/pay.js` pay estimates (checks from confirmed and planned shifts, overtime per job, pay schedule from a sample, take-home from a stub, special-assignment differentials), `js/pages/` one file per screen |
| `public/prototype/` family screens (S03) | `js/family-data.js` sample data, `js/family-view.js` who sees what, `css/family.css`, `img/food/` food photos (CC0 or public domain, sources in `credits.md`), and `js/pages/` family, calendar, activities, dinner, chores, kids, profiles, questions, gifts, game |
| `public/prototype/js/pages/start.js` | A phone before it's open, on sample data; what it looks like is `public/js/shared/views.js` |
| `public/css/app.css`, `phone.css`, `start.css` | Styles used by both the app and the prototype |
| `public/js/shared/` | Scripts used by both the app and the prototype: `icons.js`, `icons-phone.js`, `ui.js` formats and pieces, `sheets.js` pop-ups and toasts, `views.js` the markup and words of the setup, lock, phones, people and Settings screens |
| `public/js/app.js` | The app's shell: which screen shows, locking and unlocking, when it syncs, erasing a removed phone |
| `public/js/pages/` | The app's screens: `start.js`, `home.js`, `more.js`, `settings.js`, `people-forms.js`, `scan.js` (QR codes) |
| `public/sw.js`, `manifest.webmanifest`, `icons/` | Install in Chrome and opening with no signal; a new app file goes in `sw.js`'s list |
| `public/vendor/qrcode.js` | Draws QR codes (MIT, the copy Lifehack carries) |
| `tests/prototype-family.test.js` | Who sees what on the family screens: paydays without amounts for kids, own chores, gift notes hidden from their subject, no points |
| `tests/prototype.test.js` | Who sees what in the prototype: kids never get adult accounts, pay, promotions or who pays a bill |
| `tools/stage-prototype.cjs` | Copies the prototype, with what it shares with the app, into one folder for the claude.ai artifact |
| `public/prototype/js/*-phone.js` | The More tab's sample data, who sees what and charts (S04) |
| `tests/prototype-phone.test.js` | Who sees what on the More tab: kids never get adults' screen time, the waste view, places, amounts, policy details or calls |
| `public/prototype/js/records.js`, `records-ui.js` | Archive, delete and restore in the prototype: the rules; what they do on screen (looks: `public/js/shared/views-keep.js`) |
| `tests/prototype-records.test.js` | Archive, delete and restore for every kind: past payments keep their account, what may be deleted, every step undoes |
| `tools/lengths.cjs` | Every prototype screen and tab measured at each phone width; lists those over 1250px (decision 84) |
| `tools/side-by-side.cjs` | Concept screens next to the prototype screens they map to, one picture each |
| `wrangler.jsonc` | Cloudflare settings: the Worker's name, what it serves, its database |
| `worker/src/index.js` | The Worker: the app, `/api/` and `/ops` |
| `worker/src/ops.js` | `/ops`: sign-in, migrations with Apply pending, health |
| `worker/src/gate.js`, `migrate.js`, `lib/sql.js` | Migrations that apply themselves, copied from Lifehack |
| `worker/src/migrations/` | Numbered migrations and their list, `index.js` |
| `public/index.html`, `public/_headers` | The app's page; security headers for the site |
| `tests/worker.test.mjs`, `tests/copied.test.mjs`, `tests/fake-d1.mjs` | Worker and `/ops` tests; the check that copied files still match Lifehack's; the test database |
| `tools/dev-server.mjs` | Runs the app and Worker in a session, with a throwaway database |
| `.github/workflows/test.yml` | Runs the tests on GitHub for pull requests and `main` |
| `public/js/core/crypto.js`, `keyring.js`, `hlc.js`, `merge.js` | Encryption, numbered keys, edit stamps and merging, copied from Lifehack |
| `public/js/core/family-keys.js` | The three keys on a phone: setup, locking them for another phone or the recovery code, new keys on removal, locking records |
| `public/js/core/idb.js`, `phone.js`, `store.js` | This phone's own database; its keys, PIN, fingerprint and staying open; locked records and sync |
| `public/js/core/backup.js`, `public/js/pages/backup.js` | Backup and restore: the file and what's missing from the app; Export, Restore and the list |
| `public/js/core/family.js`, `people.js` | Setup, joining, phones and the recovery code, talking to the Worker; the people list and phone notices |
| `worker/src/family.js` | Setup, members, adding and removing phones, the recovery code |
| `worker/src/sync.js` | Sync, merging handed back to phones, change history |
| `worker/src/bank.js`, `lib/simplefin.js` | The bank connection: connecting, checking on time, locking each answer; SimpleFIN itself, copied from Lifehack |
| `public/js/core/bank.js`, `money.js` | What the banks sent, onto accounts and transactions; accounts, their balances and pending |
| `public/js/pages/money.js`, `accounts.js`, `bank.js` | The Money tab, Accounts, and Settings › Bank Connection |
| `public/js/shared/views-accounts.js` | Markup of Accounts and Bank Connection, for the app and the prototype |
| `public/js/core/keep.js`, `public/js/pages/keep.js` | Archive, delete, restore and the 30 days, for everything the app has so far; the buttons, Used By and Archived & Deleted in the app |
| `public/js/core/transactions.js`, `public/js/pages/transactions.js` | Transactions: the list, typed ones, categories, transfers and money between an adult and a kid; the screen |
| `public/js/core/categorize.js` | How alike two charge lines are, the clear categories, and which posted charge a pending one became |
| `public/js/core/moves.js`, `dates.js` | Pairing transfers, and calendar days, copied from Lifehack |
| `public/js/shared/views-transactions.js` | Markup of Transactions, its form and an account's list, and the starting categories, for the app and the prototype |
| `tests/transactions.test.mjs` | Matching wordings, pending to posted, transfers, cash balances and what a kid may change, against the real Worker |
| `public/js/pages/categories.js`, `public/js/shared/views-categories.js` | Categories (adults): the list, its form and the icons to choose from |
| `public/js/shared/views-home.js` | Household Balance with its month's change and 30-day line, and a kid's own card, for the app and the prototype |
| `tests/home.test.mjs` | Which accounts Household Balance counts, and working back through the transactions |
| `public/js/core/businesses.js`, `public/js/pages/businesses.js` | The list of businesses: add, change, Kids can see, one taking another's place, and which charge is whose; its screen and form (adults) |
| `public/js/shared/charge-match.js` | Whether a charge descriptor fits a bank's wording, and what Add Business starts with, for the app and the prototype |
| `public/js/shared/views-businesses.js` | Markup of Businesses, its form, and the field other forms pick one with, for the app and the prototype |
| `public/js/shared/purchase-match.js`, `public/js/core/purchases.js`, `tests/purchases.test.mjs` | Purchases logged before the bank sends them: which charge each is, which may be, which have none, for the app and the prototype; saving pairs and an adult's answers; the tests, against the real Worker |
| `tests/businesses.test.mjs` | Charges linked and linked again, two phones adding one, Kids can see, replacements, restore, backup, Eating Out |
| `public/js/core/dinner.js`, `public/js/pages/dinner.js`, `family.js` | Meals and nights, and which record a night shows; the Dinner Planner and the Family tab |
| `public/js/shared/views-dinner.js`, `public/css/dinner.css` | Markup and styles of the dinner planner and tonight's dinner, avatar stacks and people as buttons, for the app and the prototype |
| `tests/dinner.test.mjs` | Who may set a night, two phones at once, meals and people that go, weeks, and Sabbath on every screen |
| `public/js/core/activities.js`, `public/js/pages/activities.js` | The Activity Log's activities and entries, and the starting ones; the log, its forms and Activities (adults) |
| `public/js/shared/activity-figures.js`, `views-activities.js`, `public/css/activity.css` | The log's totals, averages, changes and weekly bars; its markup and styles, for the app and the prototype |
| `public/js/core/profiles.js`, `public/js/pages/profiles.js`, `questions.js` | Profile answers, suggestions, gift notes and the quiz's questions; Profiles, a person's page, gift lookup, the quiz card and Questions |
| `public/js/shared/questions.js`, `profile-figures.js`, `views-profiles.js`, `views-questions.js`, `public/css/profile.css` | The starter questions and topics; newest answers and the next question; markup and styles, for the app and the prototype |
| `tests/profiles.test.mjs` | Who answers, suggests, writes and sees gift notes and changes questions; what goes, comes back or is restored from a backup |
| `public/js/core/game.js`, `public/js/pages/game.js` | The guessing game's records; the screen, asking for the others' moves while it's open, and its card on Home, Family and Profiles |
| `public/js/shared/game-figures.js`, `views-game.js`, `public/css/game.css` | The game's rules: teams, questions, where a game stands from everyone's moves; its markup and styles, for the app and the prototype |
| `tests/game.test.mjs` | The game's rules, and a game a kid starts on four phones against the real Worker |
| `tests/activities.test.mjs` | Same-day comparisons, shared time, who may change an entry, and activities that go, come back or are restored from a backup |
| `public/js/shared/views-keep.js` | Markup of the Archive and Delete buttons, Used By and Archived & Deleted, for the app and the prototype |
| `worker/src/move.js`, `tests/move.test.mjs` | Records moving between keys with their history, whole or not at all, also with a role change; the phone's side is `store.move` and `money.js` |
| `tests/keep.test.mjs`, `tests/phones.mjs` | Archiving, accounts by hand and Existing account against the real Worker; the family of phones those and the bank tests use |
| `tests/bank.test.mjs`, `tools/fake-simplefin.mjs` | The bank connection against the real Worker; a stand-in for SimpleFIN, which the dev server uses too |
| `worker/src/rules.js` | Who may change what: one line per kind of record |
| `worker/src/lib/api.js`, `lib/meter.js` | What API routes share: answers, checks, sign-in, limits on guessing; database use counted for `/ops` |
| `tests/app-core.test.mjs`, `tests/app-files.test.mjs` | The app's core against the real Worker; every app file is in the offline copy |
| `tests/backup.test.mjs` | Backup, restore into the same family and a new one, and role changes, against the real Worker |
| `tests/family.test.mjs` | Phones on real encryption against the real Worker |
