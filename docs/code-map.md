# Code map

One line per folder or file that matters.

| Path | What it is |
| --- | --- |
| `public/css/tokens.css` | Design tokens: fonts, colors for both themes, person colors, spacing, corners, motion |
| `public/fonts/` | Sora and Manrope, served from the site |
| `public/design-system.html` | Design system review page, built from the tokens |
| `tests/tokens.test.js` | Contrast check on every text color and ground, both themes |
| `public/prototype/` | Clickable prototype (the plan): `index.html`, `css/proto.css`, `js/app.js` shell, `js/ui.js` shared pieces, `js/icons.js`, `js/data.js` sample data, `js/view.js` who sees what, `js/bill-pay.js` bill payments (days overdue, parts, finding payments), `js/pay.js` pay estimates (checks from confirmed and planned shifts, overtime per job, pay schedule from a sample, take-home from a stub, special-assignment differentials), `js/pages/` one file per screen |
| `public/prototype/` family screens (S03) | `js/family-data.js` sample data, `js/family-view.js` who sees what, `js/family-icons.js` extra glossy icons, `css/family.css`, `img/food/` food photos (CC0 or public domain, sources in `credits.md`), and `js/pages/` family, calendar, activities, dinner, chores, kids, profiles, gifts, game |
| `public/prototype/js/pages/start.js`, `css/start.css` | A phone before it's open: welcome, setup, joining, recovery code, PIN, fingerprint, lock screen; the people form and printed recovery code Settings shares |
| `public/vendor/qrcode.js` | Draws QR codes (MIT, the copy Lifehack carries) |
| `tests/prototype-family.test.js` | Who sees what on the family screens: paydays without amounts for kids, own chores, gift notes hidden from their subject, no points |
| `tests/prototype.test.js` | Who sees what in the prototype: kids never get adult accounts, pay, promotions or who pays a bill |
| `tools/stage-prototype.cjs` | Copies the prototype with tokens and fonts into one folder for the claude.ai artifact |
| `public/prototype/js/*-phone.js`, `css/phone.css` | The More tab's sample data, who sees what, charts, icons and styles (S04) |
| `tests/prototype-phone.test.js` | Who sees what on the More tab: kids never get adults' screen time, the waste view, places, amounts, policy details or calls |
| `tools/lengths.cjs` | Every prototype screen and tab measured at each phone width; lists those over 1250px (decision 84) |
| `tools/side-by-side.cjs` | Concept screens next to the prototype screens they map to, one picture each |
| `wrangler.jsonc` | Cloudflare settings: the Worker's name, what it serves, its database |
| `worker/src/index.js` | The Worker: the app, `/api/` and `/ops` |
| `worker/src/ops.js` | `/ops`: sign-in, migrations with Apply pending, health |
| `worker/src/gate.js`, `migrate.js`, `lib/sql.js` | Migrations that apply themselves, copied from Lifehack |
| `worker/src/migrations/` | Numbered migrations and their list, `index.js` |
| `public/index.html`, `public/_headers` | The front page (the app's name only so far); security headers for the site |
| `tests/worker.test.mjs`, `tests/copied.test.mjs`, `tests/fake-d1.mjs` | Worker and `/ops` tests; the check that copied files still match Lifehack's; the test database |
| `tools/dev-server.mjs` | Runs the app and Worker in a session, with a throwaway database |
| `.github/workflows/test.yml` | Runs the tests on GitHub for pull requests and `main` |
| `public/js/core/crypto.js`, `keyring.js`, `hlc.js` | Encryption, numbered keys and edit stamps, copied from Lifehack |
| `public/js/core/family-keys.js` | The three keys on a phone: setup, locking them for another phone or the recovery code, new keys on removal, locking records |
| `worker/src/family.js` | Setup, members, adding and removing phones, the recovery code |
| `worker/src/sync.js` | Sync, merging handed back to phones, change history |
| `worker/src/rules.js` | Who may change what: one line per kind of record |
| `worker/src/lib/api.js`, `lib/meter.js` | What API routes share: answers, checks, sign-in, limits on guessing; database use counted for `/ops` |
| `tests/family.test.mjs` | Phones on real encryption against the real Worker |
