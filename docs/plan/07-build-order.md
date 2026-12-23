# Build order

**Recommendation:** keys and write rules first, money next, and an early family feature so the kids have something of their own. Each step is one or a few sessions; `docs/sessions/README.md` turns them into sessions.

1. **Answer the architecture questions** in `08-open-questions.md`.
2. **Design system, then prototype.** The design system from `docs/design/README.md`, reviewed by Jen; then a clickable plan of every screen, with the side-by-side check.
3. **Key and role design.** Members, roles, family key, kids' money key, money key, drop box, recovery code, Worker write rules (including how the Worker knows a record's owner), change history for money records. Written down before sync code.
4. **Foundation.** Copy hosting, migrations, `/ops`, storage, sync, unlock, install; every record's common fields and versions, the people list, backup and restore, and changing a member's role (`12-records-and-conventions.md`, decisions 117, 129, 130). Everyone uses the web app in Chrome, added to the home screen, until step 10.
5. **Accounts, owners and SimpleFIN.** The family's one connection, bank linking with owners, transactions table, balance screen grouped by owner.
6. **Dinner planner, activity log and profiles.** Family-key only, low risk, and things the kids asked for. The activity log builds the shared one-tap log (log types and logs) that quick logs reuse in step 11.
7. **Businesses and logged purchases first** (decisions 183–189, Jen, Dec 23): the list of businesses with charge descriptors, bank charges linked to it, and purchases logged before the bank sends them. Then **bills, subscriptions, retailer totals, trials and bank promotions.** Every later step names businesses and locations from the same lists.
8. **Jobs and pay.**
9. **Family calendar with tentative plans.**
10. **Android app and screen time** (Jen, Dec 19). The Android shell, the GitHub build and the signing key; reminders move to phone-scheduled notifications; usage collection starts. Each phone moves from Chrome to the installed app once.
11. **Quick logs, matching and geofences.** Locations, Home first (decision 187). Adds spending logs and their money-key amounts to the log built in step 6, each amount a logged purchase from step 7, and the reminder for a trip with no amount (decision 185).
12. **Providers and call logging.** Providers' screens over the list of businesses.
13. **Waste view.** Transactions go back months by now; screen time only to step 10, so wait before building it if screen-time trends matter.
14. **Chores and allowance.**

What would justify reordering: if the kids lose interest waiting, move step 6 earlier, even before money. If money tracking is urgent (for example during the house purchase), skip step 6 until after step 7. Profiles can split from step 6 into their own step if it grows too big for its sessions.

## Deferred modules

Designed for but not built in the first pass. The tables and key rules leave room for them.

- Reading trial and renewal emails (Jen, Dec 19).
- Shopping lists beyond the dinner-generated grocery list.
- Budgets by category and savings goals (optional, never required to use the money side).
- Cash-flow forecast beyond "what's coming this month".
- Home maintenance and appliances, and vehicles: one assets module; bills and provider details already have room to name an asset (Jen, Dec 19).
- Household documents beyond provider card photos.
- General tasks and projects beyond chores.
- Extended family and friends: birthdays, contacts, visits, gifts and questionnaire links (`11-extended-family.md`, Jen, Dec 19).
- Alexa voice logging, after the Android app (step 10): spoken activity, schoolwork and quick logs, nothing read back (`01-architecture.md`, Jen, Dec 20).
