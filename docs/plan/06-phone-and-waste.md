# Phone features, providers and the waste view

Three native features feed the waste view: call logging, geofences and usage time. Each needs a permission someone grants by hand in Android Settings; Claude can't tap those, so each goes in `docs/setup.md` when built.

## Providers

Insurance, utilities, doctors and loan companies. They are the businesses with a provider kind (`13-businesses-and-locations.md`): name, phone, address and website are for everyone; policy and account numbers, who's covered and renewals are under the money key (`02-data-model.md`). Bills and loan or card accounts name their provider, and a provider's page lists them from there; card photos are attachments (Jen, Dec 19).

The Providers screen shows search, Follow-ups, Recently Contacted folded with its count, then a tile for each kind (Insurance, Utilities, Doctors, Loans) with its count; each tile opens that kind's own page of providers with Call buttons. A search lists matches by kind in place of the tiles (Jen, Dec 19).

## Call logging

- **Recommendation:** read the call log each time the app opens, covering everything since the last check (outgoing, incoming, missed). No background service, no battery cost; the "recently contacted" list updates on open, not at hang-up.
- Numbers are matched on the phone against providers and contacts. Matches become encrypted call records; every other call is ignored and never stored or sent.
- Each provider card shows recent calls with a note and follow-up date ("Called auto loan, payoff quote sent, check Friday"). The follow-up date shows on the adults' calendar and gets a reminder (Jen, Dec 19).
- Calls placed from a provider card's call button are logged at tap time too.

## Geofences

- Saved places are specific locations (the Sam's and Taco Bell you use), not whole chains; Android allows 100 per app per phone. Each is a location, and may name a business, which holds the charge descriptors and quick log (Jen, Dec 19 and 23).
- Needs location set to "Allow all the time".
- **Recommendation:** trigger after staying a few minutes, not on arrival, so driving past doesn't count. Arrival alerts can lag a minute or two.
- An arrival prompts "At Sam's. Log it?" and saves only the visit (place, when they arrived and left, who), never a location trail (Jen, Dec 19).
- Both adults see every arrival, including ones dismissed or never logged (Jen, Dec 19).
- Leaving or arriving home with a logged trip that has no amount sends that adult a reminder (decision 185). Home is a location, set under Saved Places (decision 187).
- Geofences run on the adults' phones only, never on kids' phones (Jen, Dec 18).

## App usage time

- Needs "Usage access" granted per phone. Android keeps daily detail for about a week, then weekly and monthly totals.
- **Recommendation:** read usage each time the app opens, covering the days since the last read, the same way the call log is read. No background job. A phone that doesn't open the app for over a week keeps only weekly totals for the gap. Alternative: a daily background job.
- Kids' usage is saved under the family key: every kid sees their own and their siblings' screen time, with full history (Jen, Dec 18). Adults set the categories and limits; kids can't change them (write rules, `01-architecture.md`).
- Adults' screen time is tracked too, all apps, and both adults see each other's. It is saved under the money key, so kids never see it (Jen, Dec 19).
- **Screen Time is split to fit** (Jen, Dec 19). Under each person's week, **By Category** and **Apps** are tabs, Apps with its count of apps; the screen opens on By Category. The same for adults and kids.
- A kid can turn off Usage access in Settings. The app can't prevent that, but it notices and tells the adults.
- Blocking and time limits are done in Family Link; this app only reports, highlighting anything over the limits set here (Jen, Dec 19).
- Usage collection starts with the Android app (build step 10), so the waste view launches with only the history since then (Jen, Dec 19).

## Waste view

The waste view reports numbers against limits the adults set; it doesn't decide what counts as waste.

Money side, with the month's total as "Potential Waste" on top (rows as the concept, renamed by Jen, Dec 19):

- **Dining Out**: every charge in the Dining category (decision 189), count and monthly total per business ("Taco Bell: 4 times, $58.40").
- **Possibly Unused**: phone-only subscriptions with no phone use (Jen, Dec 19). Every subscription also shows by cost and use, price increases flagged.
- **Fees & Interest**: late fees, card interest, overdraft fees.
- **Convenience Runs**: quick-logged stops at places the adults pick, count and total per place (Jen, Dec 19). There is no impulse category. Which businesses count is set on each one (Jen, Dec 19).
- Trials that turned into paid subscriptions without a decision.

On the Details tab, Dining Out, Convenience Runs, Possibly Unused, Price Increases and Fees & Interest each fold into a heading with a count and the month's amount; Still worth it? stays open, and Trials Now Paid stays as it is. A row on Overview opens Details with its section open and in view. On Trends, Family Activities folds with its count (Jen, Dec 19).

Time side:

- Screen time by person and category, as weekly trends ("up 40% from last month"), not daily scores.
- Family activities alongside, as the counterweight.

Two known traps, with the recommended handling:

- **"Unused" is often wrong.** Phone minutes miss TV, tablets, computers and consoles; Netflix watched on the TV shows 0 phone minutes. Only phone-only subscriptions get flagged as possibly unused. Everything else goes to a monthly "still worth it?" review, along with any subscription someone marked as not used, listed first with who flagged it (Jen, Dec 19). Alternative: auto-flag every zero, which is simpler but cries wolf.
- **Not all screen time is waste.** The kids are homeschooled, so some screen time is school. Adults put each app in a category (school, games, video, social, tools, communication), and only chosen categories count. Apps not yet sorted show as "unsorted", never as waste.

Each item over a limit gets a factual card where the concept shows a tip ("Over limit: Games · Lyra, 12.5 hrs of 10 this week"); no advice on the page (Jen, Dec 19). Starting limits: Dining Out $150 a month for the family and Games 10 hours a week per kid; nothing else until an adult sets it (Jen, Dec 19).

Limits are set per person or for the family, each against a spending category, Convenience Runs or an app category (for example a monthly eating-out amount, or weekly game hours per kid), and only items over a limit are highlighted (Jen, Dec 19). Trends need a few months of data before they mean much.
