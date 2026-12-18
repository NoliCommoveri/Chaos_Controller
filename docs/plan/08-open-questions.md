# Open questions

The first group shapes the architecture and is answered before the key design; the rest can wait for the prototype. Answers go in `decisions.md` and the plan file they belong to, and leave this list.

## Architecture

- [ ] Kids see bills: which ones stay adult-only, and does each bill get a "visible to kids" switch? (`01-architecture.md`)
- [ ] Kids and bills: see only, or can they act (mark paid, add a note, suggest a change)? (`01-architecture.md`)
- [ ] Do kids see subscriptions, paydays and family totals like "bills due this month"? (`04-family.md`)
- [ ] Should kids see their own screen time? (`04-family.md`)
- [ ] Geofences on the older kids' phones: yes or no? (`06-phone-and-waste.md`)
- [ ] Do the 4- and 5-year-olds get any device login (for example a shared tablet), or are they logged for by others?

## Concept image vs. plan

Where `docs/design/concept.png` shows something the plan doesn't, or the opposite:

- [ ] Home's single "Household Balance": which accounts it adds up, and whether card balances count. The plan says balances are labeled by kind and never mixed (`03-money.md`).
- [ ] Waste view's "Unused Subscriptions" and "Impulse Shopping": the plan flags only phone-only subscriptions as possibly unused and has no impulse category (`06-phone-and-waste.md`).
- [ ] Kids' Corner "250 pts" and "My Rewards": points aren't in the plan. Keep, and what earns them?
- [ ] Bible study shown as a count ("2 times"); the plan records it as a duration (`04-family.md`).
- [ ] The Waste view's "Tip:" card is advice on the page, which `CLAUDE.md` section 5 rules out unless Jen words it.
- [ ] Real brand logos on subscriptions (Netflix, Disney+, Adobe in the concept) or generic marks? **Recommendation:** generic marks with the service name, since the app would otherwise ship other companies' trademarks.

## Prototype stage

- [ ] Which pay types apply per job (hourly, salary, tips, overtime)?
- [ ] Which quick logs and activities come first?
- [ ] Starting limits for the waste view (eating out per month, game hours per kid per week)?
- [ ] Should the adults' own screen time be tracked?
- [ ] Gmail filter forwarding or Apps Script for trial emails?
- [ ] Web address for the app?
- [ ] Non-bank rewards (store or card points, cashback): same table as bank promotions or their own? (`03-money.md`)
