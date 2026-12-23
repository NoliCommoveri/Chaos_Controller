# Family features

Family features live under the family key, so the kids can see and add to them, within the write rules (`01-architecture.md`). Profiles are in `05-profiles.md`.

## Days and weeks

The seventh day is called Sabbath wherever the app names a day, and weeks run Sunday to Sabbath (Jen, Dec 23). A job's pay periods keep the days its sample check gives.

## Family calendar

Everyone's events, work shifts, paydays, bills due and renewals on one calendar, colored by person. Kids' phones get the same calendar, with paydays as dates only ("Payday: Dad", no amounts) and without bills and renewals that aren't visible to kids (Jen, Dec 18). A bill or subscription appears on the calendar from its own record, never as a second copy. Adults' calendars also show call follow-up dates from Providers (Jen, Dec 19).

Birthdays and visits from the extended family and friends list show too, and each of those birthdays gets a reminder a week ahead (`11-extended-family.md`, Jen, Dec 19).

## Tentative plans

Kids add events and tentative plans themselves, with no adult's yes, and change, confirm or drop the ones they added (Jen, Dec 22).

A tentative plan is a calendar item with status *tentative* and a rough date or week ("park on Sabbath?", "game night sometime this week").

- Two reminders ask "Still on?", a few days ahead and the day before, with Confirm, Move and Drop. After that the plan stays tentative on the calendar, with no more reminders (Jen, Dec 19).
- Confirmed plans become normal events; dropped ones stay in history, so the family can see how often plans fall through.

## Reminders

Every feature's reminders (tentative plans, trials, bills, promotion pace, birthdays, call follow-ups) go into one shared reminders list, each set by its feature's own rules. Phones schedule from that list: web push while everyone uses Chrome, Android notifications from build step 10. Dismissing or finishing one on any phone stops it on the others (Jen, Dec 19).

## Activity log

Activities reuse the quick-log mechanism: a one-tap button per activity, with who took part. Each activity type records one kind of value:

| Kind of value | Examples |
| --- | --- |
| Time of day | Wake-up time, per person |
| Duration | Reading, Bible study (Jen, Dec 19), schoolwork |
| Happened, with who | Family board games, park trips |

- Starting activities: Wake-up time, Family board games, Park trips, Reading time, Bible study; the family adds more later (Jen, Dec 19).
- **Activities**, beside the + (adults), is where the list is kept: activities are added, renamed, archived and deleted, and Schoolwork's form holds its subjects (Jen, Dec 23).
- **Shared time:** each timed activity counts either each person's time or the session once. Bible Study counts the session; Schoolwork and Reading Time, each person (Jen, Dec 23).
- **Schoolwork** is a duration activity with a subject from a list the adults keep. The older kids log their own, adults and the older kids log for the younger two, and it shows hours by kid and by subject (Jen, Dec 20).
- Views show trends, not scores: "board games 3 times this month, 2 more than last month", average wake-up time by week, reading minutes per kid. The change compares the same days: Dec 1 to 23 with Nov 1 to 23, this year so far with the same days last year (Jen, Dec 23).
- Option: for people with phones, the first phone use of the morning (from usage data) suggests a wake-up time to confirm. It's an estimate, and only covers people whose phones run the app.
- The younger kids (4 and 5) have no login for now; adults and the older kids log for them (Jen, Dec 18).
- Later, entries can also be spoken to Alexa (decision 134, `01-architecture.md`).
- Reading overlaps with the separately planned reading app for the two older kids. **Recommendation:** keep reading as a simple activity here, and revisit linking the two if the reading app gets built.
- Activities are the "time well spent" side of the waste view: the same screen can show screen time going down and board games going up.

## Dinner planner

A weekly grid of dinners the kids help plan.

- A meals list (name, tags, who likes it, notes), so planning is mostly picking. A meal's form starts with "Who likes it" picked for anyone whose Favorite dinner is that meal's name; saving keeps it (Jen, Dec 23).
- Kids set a dinner on any open night, with no approval, and change the ones they set; an adult changes any (Jen, Dec 22).
- The planner opens on this week; arrows beside the dates move to any other, past or coming (Jen, Dec 23).
- A night can be **Eating Out**, with a place that may be left blank, and no cook or helpers. The place is picked from the list of businesses the person can see, or typed; one a kid types that isn't on the list shows as typed, and an adult can add it to the list from that night (decision 193). Anyone who may set the night may set it (Jen, Dec 23).
- Each night can name a cook and helpers. A kid's chore can be tied to dinner: it shows on the nights that kid cooks or helps, and checking it off records that night (Jen, Dec 19).
- Tags can carry the family's food rules, so the planner can warn when a meal breaks one.
- Later: a grocery list generated from the week's dinners (shopping lists are a deferred module).

## Chores and allowance

Chores reuse the repeat rules from `core/recurrence.js`. Each completion is its own record, so history isn't overwritten and two phones checking off at once never lose one. Allowance amounts live with the chore; paying allowance from a kid's account is a later addition, as a transaction on that account naming the week's completions. What a kid already did stays in that week's allowance when the chore is archived, deleted or given to another kid; only the days left drop off (Jen, Dec 22).

## Kids' Corner

A kid's own page: their schedule, their activities and their chores. No points or rewards (Jen, Dec 19).

## What kids see

- Calendar (paydays as dates only; no adult-only bills or renewals), activities, dinner planner, their own chores, profiles (except gift notes about themselves), family contacts and the general part of provider records.
- Their own and their siblings' accounts, balances and transactions, and bills and subscriptions marked visible to kids, parents' included (Jen, Dec 18).
- Spending totals at the family's regular retailers, filtered by date, from every family account; never the transactions behind them (Jen, Dec 18).
- Their own and their siblings' screen time, with full history and categories (Jen, Dec 18).
- Totals such as "Bills due this month", added up only from the bills and subscriptions they can see. Totals that need an adult account's balance, like "left after bills", stay adults-only (Jen, Dec 18).
- Never an adult account's balance or transactions, pay rates or provider policy details, or which account, card or person pays a bill (Jen, Dec 19).
- On Home, a kid sees their own card (avatar, name) where adults see Household Balance; their Money tab holds only the screens above (Jen, Dec 19).
