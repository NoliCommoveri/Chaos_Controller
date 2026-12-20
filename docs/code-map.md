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
| `tests/prototype-family.test.js` | Who sees what on the family screens: paydays without amounts for kids, own chores, gift notes hidden from their subject, no points |
| `tests/prototype.test.js` | Who sees what in the prototype: kids never get adult accounts, pay, promotions or who pays a bill |
| `tools/stage-prototype.cjs` | Copies the prototype with tokens and fonts into one folder for the claude.ai artifact |
| `public/prototype/js/*-phone.js`, `css/phone.css` | The More tab's sample data, who sees what, charts, icons and styles (S04) |
| `tests/prototype-phone.test.js` | Who sees what on the More tab: kids never get adults' screen time, the waste view, places, amounts, policy details or calls |
| `tools/lengths.cjs` | Every prototype screen and tab measured at each phone width; lists those over 1250px (decision 84) |
| `tools/side-by-side.cjs` | Concept screens next to the prototype screens they map to, one picture each |
| `wrangler.jsonc` | The one Cloudflare Worker, `chaos-controller`: serves `public/`, `/api/` and `/ops` at chaos.immotus.app |
| `worker/src/index.js` | The Worker's front door: `/ops`, `/api/health`, the 503 answers, the address opening the prototype until S06b |
| `worker/src/gate.js`, `migrate.js` | Database updates that apply themselves on the first request after a deploy; the runner `/ops` drives (from Lifehack) |
| `worker/src/ops.js` | `/ops`: database updates with Apply pending, health, free-plan use, row counts |
| `worker/src/migrations/` | Numbered database updates and their list (`index.js`) |
| `worker/src/lib/` | `sql.js` splits a migration into statements; `util.js` time spans and secret comparison (from Lifehack) |
| `tools/copies.json`, `tests/copies.test.mjs` | Every piece of code copied from Lifehack with its hash; the test fails when either copy drifts |
| `tests/fake-d1.mjs` | D1 on Node's built-in SQLite, so the Worker's real SQL runs in tests (from Lifehack) |
| `tests/*.test.mjs` | Worker tests: front door, database updates, `/ops` |
