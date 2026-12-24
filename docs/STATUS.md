# Status

## Built

People can set up the family, add phones, keep the people list, connect the banks, see accounts and transactions, plan dinners, log activities, keep profiles and play the guessing game; the rest is prototype. The design system is approved (`docs/design/README.md`).

- **Prototype, part 1** (S02): shell, Home and the money screens in adult and kid views, both themes (`public/prototype/`, `docs/log/S02.md`).
- **Prototype, part 2** (S03, merged into S04's branch): Family tab, calendar with tentative plans, activity log, dinner planner, chores and allowance, Kids' Corner, profiles, gift lookup and the guessing game (`docs/log/S03.md`).
- **Prototype, part 3** (S04, merged, carries S03): More tab, Waste View, Screen Time, Places and quick logs, Providers and calls, Settings; plus balances with pending, retirement accounts, Accounts by kind with loans, card and loan bills that find their payments, days overdue and bills paid in parts, and a plain Transactions list (`docs/log/S04.md`).
- **Pay estimates for several jobs** (S05b, merged): Jobs & Pay lists each person's upcoming checks across their jobs with month totals; each job has a pay schedule set from a sample check and a pay stub; a Shift Log to confirm, change and add shifts and look back at past ones; the family calendar shows logged shifts (`docs/log/S05b.md`).
- **Pay deposits and person filter** (S05c, merged): each job's pay split across the accounts it's deposited in by amount, percent or remainder; All and each adult as filter chips on Jobs & Pay (`docs/log/S05c.md`).
- **Jobs & Pay and Shift Log split to fit; sites and special assignments** (S05d part 1, merged): Upcoming Checks folds, each job has its own page with Next Pay and Details; Shift Log tabs with the past eight days of worked shifts; each shift names its site and can carry a special-assignment differential (`docs/log/S05d.md`).
- **Transactions, profile pages, Waste View and Providers split to fit** (S05d part 2, merged): Transactions shows the newest 10 with Show More; profile topics fold with counts; Waste View's Details sections fold with counts and amounts; Providers has a tile per kind, each opening its own page (`docs/log/S05d-2.md`).
- **The last screens split to fit; online or in store** (S05d part 3, merged): every screen now under 1250px. Bills folds Suggestions and paid bills; Accounts folds Cards, Loans and Retirement with totals; Places' To Review has its own page; Screen Time has By Category and Apps tabs; Bank Promotions folds paid and missed; Shopping for folds its topics; charges are marked online or in store by their charge descriptors (`docs/log/S05d-3.md`).
- **Hosting, database and `/ops`** (S06a, live at `chaos.immotus.app`): `docs/log/S06a.md`.
- **Keys, phones, sync and write rules, without screens** (S06b, merged): `docs/log/S06b.md`.
- **Setup, joining, lock, phones and people on screen** (S06b-2, merged): the app opens on a phone, with Home's header, More and Settings; installs in Chrome and opens with no signal (`docs/log/S06b-2.md`).
- **Edit, archive and delete on the money screens** (S06b-3 part 1, prototype, merged): with a Used By step, Undo, and Archived & Deleted under Settings (`docs/log/S06b-3.md`).
- **Edit, archive and delete on the family screens, providers, places and people** (S06b-3 part 2, prototype, merged): `docs/log/S06b-3-2.md`.
- **Backup, restore and changing a role** (S06c, app and prototype, merged): `docs/log/S06c.md`.
- **Bank connection, new accounts and balances** (S07a, app and prototype, merged): `docs/log/S07a.md`.
- **Bank Connection says what went wrong; accounts are never dropped** (S07a-2, app and prototype, merged): `docs/log/S07a-2.md`.
- **Accounts by hand; archive, delete and restore for accounts and people; Existing account** (S07b, app and prototype, merged): `docs/log/S07b.md`.
- **Moving an account between an adult and a kid, with its history; roles of people who own accounts** (S07b-2, app and prototype, merged): `docs/log/S07b-2.md`.
- **Transactions: categories, transfers, and ones typed in** (S07c, app and prototype, merged): `docs/log/S07c.md`.
- **Home: Household Balance, a kid's own card, the Accounts tile; the category list** (S07c-2, app and prototype, merged): `docs/log/S07c-2.md`.
- **Balance includes pending charges, a setting on each bank account; the date and time of each balance** (S07c-3, app and prototype, merged): `docs/log/S07c-3.md`.
- **Family tab and dinner planner, eating out included** (S08a, app and prototype, merged): `docs/log/S08a.md`.
- **Activity log: entries, trends, the list of activities and Schoolwork's subjects** (S08b, app and prototype, merged): `docs/log/S08b.md`.
- **Profiles: answers, the quiz and its questions, suggested answers, gift lookup and gift notes** (S08c, app and prototype, merged): `docs/log/S08c.md`.
- **Guessing game on everyone's own phone, with past games** (S08d, app and prototype, merged): `docs/log/S08d.md`.
- **Businesses and locations: one list of each in the prototype; in the app, businesses, linked charges and Eating Out** (S07d, on a branch, not merged): `docs/log/S07d.md`.
- **Purchases logged before the bank sends them, paired with the bank's charge or flagged** (S07d-2, app and prototype, same branch as S07d, not merged): `docs/log/S07d-2.md`.

## Decided

- Architecture questions all answered: decisions 14–23 in `docs/plan/decisions.md` (change history, kids' money and screen time, geofences, younger kids' logins).
- Plan review answers: decisions 27–40 (kids' phones under Family Link, history on every money record, adults' screen time, no domain, trials typed in, one SimpleFIN connection, arrivals, tentative-plan reminders, Family Link limits, light theme, recovery code, no Lifehack import, Android app built late).
- Key design answers: decisions 43–47 (the Worker sees who, not what; either adult adds or removes phones; history shows who and when; kids add their own cash entries; a new recovery code any time).
- Prototype answers: decisions 48–54 (own marks, Household Balance, kids' Home, names and colors, pay types, rewards tab, kids don't see who pays).
- Family prototype answers: decisions 55–58 (no points in Kids' Corner, Bible study as a duration, the five starting activities, a guessing game counts as board games).
- Waste view and Settings answers: decisions 59–65 (Possibly Unused, Convenience Runs, over-limit card, starting limits, Data & Sync kept, Waste View under More, flagged subscriptions in Still worth it?); decision 66, balances include pending deposits and charges; decisions 67–69, retirement accounts.
- Money answers from S04: decision 70 (Accounts by kind, not person), 71–72 and 75 (loan and card bills linked to their accounts, payments recorded by themselves), 73 (days overdue), 74 (bills paid in parts, statement name per account).
- Pay estimate answers (S05b): decisions 76–81 (shifts logged and confirmed, planned shifts counted and marked, overtime per job, pay periods from a sample check, take-home from a pay stub, upcoming checks listed together); decisions 82–83 (pay deposit accounts, Jobs & Pay filter by adult); decision 84 (no screen longer than 1250px); decisions 85–90 (Jobs & Pay and Shift Log splits, job sites, special-assignment differentials, worked shifts by the past eight days, the day follows the phone); decisions 103–106 (Transactions newest 10, profile topics fold, Waste View folds, Providers tiles); decisions 107–116 (Bills, Accounts, Screen Time, Bank Promotions and Shopping for splits, Places' To Review page, arrival times, online or in store, charge descriptor labels).
- Data model review (S05f): decisions 117–130 (one people list, bills and subscriptions one table, bill payments and paychecks as records, merchants and places, categories, providers on bills, reminders, suggestions and attachments shared, room for assets, a kid becoming an adult, backup and restore); data model rewritten, conventions in `docs/plan/12-records-and-conventions.md`. Decision 131: Schoolwork logged by subject (prototype too). Decision 132: cash envelopes as Cash accounts; decision 133: Kids folds on an adult's All (prototype too); decision 134: Alexa voice logging as a later module.
- Extended family and friends, a later module (S05e): decisions 91–101 (the whole family sees it, no gift prices, questionnaire links that stay on and show earlier answers, answers marked New, starter-set questions by topic, relatives join games through their link, profile-style pages, birthdays and visits on the calendar); decisions 96–97 (the guessing game on everyone's phone, younger kids on teams); decision 102 (prototype changes come with the builds).
- Key design review: decisions 139–142, 144 (a new phone gets its keys right away; what kids' phones may change; kids add calendar items and dinners directly; removing a phone; the S06b-2 screens).
- Editing, archiving and deleting: decisions 147–154 (the pencil; linked items get a replacement; money deleted only when nothing is linked; Recently Deleted for 30 days; people; a kid's earned allowance stays; quick logs).
- Restoring a backup: decision 155 (chosen from a list).
- New bank accounts: decisions 156–158 (at the top of Accounts; never dropped; matched to an existing account); decision 159, adding a kid to an adult's account asks first; decision 160, categories recognized and remembered; decisions 161–162, money between an adult and a kid.
- Days, weeks and dinners: decisions 167–170 (Sabbath; weeks Sunday to Sabbath; arrows to other weeks; Eating Out with its place).
- Activity log: decisions 171–173 (the list kept from the Activity Log; shared time set per activity; compared with the same days before).
- Profiles: decisions 174–176 (the questions list; adults settle suggestions for a kid without a phone; favorite dinners on a meal's form).
- Guessing game: decisions 179–182 (the starter picks and players join; it reveals itself, the starter taps Next; a younger kid's teammate still guesses; Past Games).
- Businesses and locations: decisions 186–193 (one list used everywhere; Home a location; how charges show, where the list opens, how businesses are added); replace the separate merchants and providers of 121 and 123.
- Logged purchases: decisions 183 and 195–199 (late charges, tips and gas holds, pairing by itself, To Review, kids' purchases).
- Hosting answers: decisions 135–138 (the address is `chaos.immotus.app`; the $5 a month Workers Paid plan; the prototype online with the app).

## Next

- Bills and subscriptions, then retailer totals, trials and bank promotions (step 7 of `docs/plan/07-build-order.md`); no session file yet.

## Waiting on Jen

- S07d and S07d-2: the new wording in S07d-2 (`docs/log/S07d-2.md`), then the final match check and one pull request for both when she asks.
- SimpleFIN: all 14 accounts first updated on Dec 23, after Jen adjusted one on SimpleFIN's site. Whether they update without that is what Balance Dates shows next (`docs/log/S07c-3.md`).
- Where food rules are entered, and photos for the family's own meals (`docs/plan/08-open-questions.md`).
- A message with Undo stays up on the next screen in the app and goes in the prototype: which is right (`docs/log/S07b-2.md`).
- The claude.ai prototype needs republishing from the claude.ai account that owns it; it doesn't have the S06b-3, S06c, S07a, S07b, S07c, S08a, S07d, S07d-2, S08b, S08c or S08d screens (`docs/log/S06b-3-2.md`).
- Add each phone, if not done (`docs/setup.md`, Set up the family).
- Prototype-stage questions and concept-image mismatches: `docs/plan/08-open-questions.md`.
- Still to ask from S05f: whether spoken Alexa entries need an adult's yes (`docs/log/S05f.md`).
