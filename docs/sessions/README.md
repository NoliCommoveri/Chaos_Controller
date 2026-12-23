# Sessions

One line per session, in order. Each has its own file once it's next up; later lines are the planned order from `docs/plan/07-build-order.md` and may be split or regrouped.

| Session | Delivers | File |
| --- | --- | --- |
| S00 | Rules, start page, the plan split into topic files, architecture questions answered | `docs/log/S00.md` |
| S00b | Plan review: decisions 27–39 and plan fixes | `docs/log/S00b.md` |
| S01 | Design system proposed and reviewed | `S01-design-system.md` |
| S02 | Prototype, part 1: Home and money screens, adult and kid views | `S02-prototype-money.md` |
| S03 | Prototype, part 2: family, calendar, chores, profiles and Kids' Corner, adult and kid views | `S03-prototype-family.md` |
| S04 | Prototype, part 3: providers, phone features, the waste view and settings; side-by-side check of the whole prototype | `S04-prototype-phone-waste.md` |
| S05 | Key and role design written down for review | `S05-key-design.md` |
| S05c | Pay deposits by amount, percent or remainder; Jobs & Pay filter by adult; the 1250px screen rule | `docs/log/S05c.md` |
| S05d | Every prototype screen under 1250px. Done in three parts: Jobs & Pay, Shift Log, job sites and special assignments, Transactions, profiles, Waste View, Providers, Bills, Accounts, Places, Screen Time, Bank Promotions, Shopping for; online or in store | `S05d-screen-lengths.md`, `docs/log/S05d.md`, `docs/log/S05d-2.md`, `docs/log/S05d-3.md` |
| S05e | Plan for extended family and friends (later module); guessing game on everyone's phone: decisions 91–102 | `docs/log/S05e.md` |
| S05f | Plan and data model review; data model fixes: decisions 117–130 | `docs/log/S05f.md` |
| S06a | Foundation, part 1: hosting at `chaos.immotus.app`, the database, migrations that apply themselves, `/ops` | `S06-foundation.md`, `docs/log/S06a.md` |
| S06b | Foundation, part 2: the keys, adding and removing phones, the recovery code, sync, write rules and change history, without screens | `S06-foundation.md`, `docs/log/S06b.md` |
| S06b-2 | Foundation, part 3: unlock, phones and the people list on screen (prototype first); the web app in Chrome | `S06-foundation.md`, `docs/log/S06b-2.md` |
| S06b-3 | Edit, archive and delete on everything the family enters (prototype), in two parts | `S06b-3-edit-archive-delete.md`, `docs/log/S06b-3.md`, `docs/log/S06b-3-2.md` |
| S06c | Foundation, part 4: backup and restore, changing a member's role (prototype too) | `S06-foundation.md`, `docs/log/S06c.md` |
| S07a | The bank connection; new accounts added with their owners and kind; balances; transactions saved from the banks | `docs/log/S07a.md` |
| S07a-2 | Bank Connection says why a check failed; accounts are never dropped | `docs/log/S07a-2.md` |
| S07b | Accounts added by hand; archive, delete and restore for accounts and people; Archived & Deleted | `docs/log/S07b.md` |
| S07b-2 | Moving an account between an adult and a kid with its history, also when its owner's role changes | `docs/log/S07b-2.md` |
| S07c | Transactions on screen, with categories; transactions typed in by adults and kids | `S07c-transactions.md`, `docs/log/S07c.md` |
| S07c-2 | Household Balance and a kid's card on Home; the category list | `S07c-2-household-balance.md`, `docs/log/S07c-2.md` |
| S07c-3 | A setting on each bank account: its balance already includes pending charges; the date and time of each balance | `docs/log/S07c-3.md` |
| S07d | One list of businesses and one of locations behind every screen, Home included (prototype) | `S07d-businesses.md` |
| S07d-2 | The list of businesses in the app, bank charges linked to it, and Eating Out | `S07d-2-businesses-app.md` |
| S07d-3 | Purchases logged before the bank sends them, paired with the bank's charge or flagged | `S07d-3-logged-purchases.md` |
| S08a | The Family tab and the dinner planner: meals, a week of nights with cook and helpers, other weeks, eating out | `S08a-dinner.md`, `docs/log/S08a.md` |
| S08b | Activity log: wake-up time, reading, Bible study, schoolwork by subject, board games and park trips, with trends | `S08b-activity-log.md`, `docs/log/S08b.md` |
| S08c | Profiles: quiz prompts, the questions list, suggested answers, gift lookup and gift notes | `S08c-profiles.md`, `docs/log/S08c.md` |
| S08d | The guessing game on everyone's own phone, with past games | `S08d-guessing-game.md`, `docs/log/S08d.md` |
| Later | Bills, subscriptions, retailer totals and promotions; jobs and pay; calendar; Android app and screen time; quick logs and geofences; providers and calls; waste view; chores; extended family and friends with questionnaire links (after profiles) | not yet written |

## Side by side

Jen runs sessions in parallel and merges their branches. Sessions that can run at the same time:

- S02 first, since it builds the prototype's shell; then S03 and S04 together. S05 (key design) alongside any of them.
- After S07: the family track (dinner planner, activity log, profiles, then calendar, then chores) alongside the money track (bills and promotions, then jobs and pay).
- Android app and screen time alongside providers, once quick logs have started.

To keep parallel branches from colliding:

- Each session file names the migration number it may use, so two branches never add the same number.
- Shared files (the migration list, navigation, the prototype's shared styles) get small, separate edits; a session that merges second resolves any conflict in its own branch before asking for a merge.
