# Sessions

One line per session, in order. Each has its own file once it's next up; later lines are the planned order from `docs/plan/07-build-order.md` and may be split or regrouped.

| Session | Delivers | File |
| --- | --- | --- |
| S00 | Rules, start page, the plan split into topic files, architecture questions answered | `docs/log/S00.md` |
| S00b | Plan review: decisions 27–39 and plan fixes | `docs/log/S00b.md` |
| S01 | Design system proposed and reviewed | `S01-design-system.md` |
| S02 | Prototype, part 1: Home and money screens, adult and kid views | not yet written |
| S03 | Prototype, part 2: family, calendar, chores and profiles, adult and kid views | not yet written |
| S04 | Prototype, part 3: providers, phone features and the waste view; side-by-side check of the whole prototype | not yet written |
| S05 | Key and role design written down for review | not yet written |
| S06 | Foundation: hosting, migrations, `/ops`, storage, sync, unlock; the web app in Chrome | not yet written |
| S07 | Accounts, owners, SimpleFIN and transactions | not yet written |
| S08 | Dinner planner, activity log and profiles | not yet written |
| Later | Bills, subscriptions, retailer totals and promotions; jobs and pay; calendar; Android app and screen time; quick logs and geofences; providers and calls; waste view; chores | not yet written |

## Side by side

Jen runs sessions in parallel and merges their branches. Sessions that can run at the same time:

- S02, S03 and S04 (prototype parts), alongside S05 (key design).
- After S07: the family track (dinner planner, activity log, profiles, then calendar, then chores) alongside the money track (bills and promotions, then jobs and pay).
- Android app and screen time alongside providers, once quick logs have started.

To keep parallel branches from colliding:

- Each session file names the migration number it may use, so two branches never add the same number.
- Shared files (the migration list, navigation, the prototype's shared styles) get small, separate edits; a session that merges second resolves any conflict in its own branch before asking for a merge.
