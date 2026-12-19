# Phone features, providers and the waste view

Three native features feed the waste view: call logging, geofences and usage time. Each needs a permission someone grants by hand in Android Settings; Claude can't tap those, so each goes in `docs/setup.md` when built.

## Providers

Insurance, utilities, doctors and loan companies. The general part (kind, name, phone, address, portal link) is under the family key; policy and account numbers, who's covered, renewals, bills and card photos are under the money key (`02-data-model.md`).

## Call logging

- **Recommendation:** read the call log each time the app opens, covering everything since the last check (outgoing, incoming, missed). No background service, no battery cost; the "recently contacted" list updates on open, not at hang-up.
- Numbers are matched on the phone against providers and contacts. Matches become encrypted call records; every other call is ignored and never stored or sent.
- Each provider card shows recent calls with a note and follow-up date ("Called auto loan, payoff quote sent, check Friday").
- Calls placed from a provider card's call button are logged at tap time too.

## Geofences

- Saved places are specific locations (the Sam's and Taco Bell you use), not whole chains; Android allows 100 per app per phone.
- Needs location set to "Allow all the time".
- **Recommendation:** trigger after staying a few minutes, not on arrival, so driving past doesn't count. Arrival alerts can lag a minute or two.
- An arrival prompts "At Sam's. Log it?" and saves only the event (place, time, who), never a location trail.
- Since both adults see everything, each sees the other's arrivals. Alternative: keep arrivals on the person's own phone until turned into a quick log.
- Geofences run on the adults' phones only, never on kids' phones (Jen, Dec 18).

## App usage time

- Needs "Usage access" granted per phone. Android keeps daily detail for about a week, then weekly and monthly totals.
- **Recommendation:** read usage each time the app opens, covering the days since the last read, the same way the call log is read. No background job. A phone that doesn't open the app for over a week keeps only weekly totals for the gap. Alternative: a daily background job.
- Kids' usage is saved under the family key: every kid sees their own and their siblings' screen time, with full history (Jen, Dec 18). Adults set the categories and limits; kids can't change them (write rules, `01-architecture.md`).
- Adults' screen time is tracked too, all apps, and both adults see each other's. It is saved under the money key, so kids never see it (Jen, Dec 19).
- A kid can turn off Usage access in Settings. The app can't prevent that, but it notices and tells the adults.
- Limits or blocking: Google's Family Link already does this. **Recommendation:** use Family Link for limits and keep this app to reporting.
- **Recommendation:** start collecting usage early in the build, even before the waste screen exists, so months of history are there when it does.

## Waste view

The waste view reports numbers against limits the adults set; it doesn't decide what counts as waste.

Money side:

- Subscriptions by cost and use, price increases flagged.
- Eating-out and convenience runs: count and monthly total per place ("Taco Bell: 9 times, $142 this month").
- Fees and interest: late fees, card interest, overdraft fees.
- Trials that turned into paid subscriptions without a decision.

Time side:

- Screen time by person and category, as weekly trends ("up 40% from last month"), not daily scores.
- Family activities alongside, as the counterweight.

Two known traps, with the recommended handling:

- **"Unused" is often wrong.** Phone minutes miss TV, tablets, computers and consoles; Netflix watched on the TV shows 0 phone minutes. Only phone-only subscriptions get flagged as possibly unused. Everything else goes to a monthly "still worth it?" review. Alternative: auto-flag every zero, which is simpler but cries wolf.
- **Not all screen time is waste.** The kids are homeschooled, so some screen time is school. Adults put each app in a category (school, games, video, social, tools, communication), and only chosen categories count. Apps not yet sorted show as "unsorted", never as waste.

Limits are set per person and per category (for example a monthly eating-out amount, or weekly game hours per kid), and only items over a limit are highlighted. Trends need a few months of data before they mean much.
