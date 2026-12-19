# Money features

Money is built first and keeps the Lifehack pieces that already work: SimpleFIN, bills, cards and charge matching. Most of it is under the money key (adults only). The kids' own accounts and transactions, and bills and subscriptions marked visible to kids, are under the kids' money key (`01-architecture.md`).

## Accounts, owners and balances

- Every account carries `owners`. "Joint" is two owners, so filtering by person works the same everywhere. A kid's savings account has the kid plus a parent.
- Other relationships get their own field only where they differ from ownership: `payer` on bills and subscriptions, `users` on subscriptions, `covers` on provider details, `members` on events.
- Balances are labeled by kind and never mixed: bank balance, available balance, after pending charges, after bills due this month, and projected. Projections are always marked as estimates.
- Kids' screens show totals such as "Bills due this month" added up only from the bills and subscriptions they can see; balance-based totals stay adults-only (Jen, Dec 18).

## SimpleFIN

- Each adult connects their own SimpleFIN; both connections feed both adults' phones.
- Lifehack's setup carries over: the access address stays on the Worker, 4 checks a day within SimpleFIN's limit, stale accounts flagged.
- Snapshots are locked with the drop box on arrival (`01-architecture.md`).

## Transactions

A first-class transactions table holds every charge, deposit and transfer, plus cash purchases typed in by hand. Matches to bills, subscriptions and quick logs point at a transaction instead of copying it. Transfers between your own accounts stay labeled as moves, not spending (`core/moves.js`).

## Retailer totals

Adults and kids alike see what the family spent at its regular retailers, with a date filter: "Past 7 days: Walmart $423.09, Amazon $167.99" (Jen, Dec 18).

- Counts spending from every family account, adults' included; refunds are subtracted. Kids see the totals, never the transactions or which account paid.
- An adult's phone adds up each retailer's spending per day and saves those daily totals under the kids' money key; the date filter adds up the days in the range. Kids' totals therefore update after an adult's phone next opens the app.
- Day-level totals mean a day with one Walmart trip shows that trip's amount.
- Retailers are recognized by match words on the charge line ("WAL-MART", "WM SUPERCENTER"), the same way quick logs match.
- Only retailers on a list the adults keep are counted. Each has a **Kids can see** switch, on by default; off keeps that retailer's total adult-only (Jen, Dec 19).

## Bills and subscriptions

- A bill's lifecycle: create, set repeat and payment account, remind, match the charge, confirm, and handle partial, missed, late or changed amounts. Payment history survives when a bill changes or ends.
- Subscriptions have the same **Kids can see** switch (on by default) and the same suggest-and-confirm; a kid can also flag one as not used, which feeds the monthly "still worth it?" review (Jen, Dec 18).
- A subscription adds: card, users, payer, trial end, cancel link, where it's used, and its linked phone app. A price change or a missing charge is flagged.
- Each bill has a **Kids can see** switch, on by default; off keeps the bill adult-only (Jen, Dec 18).
- Kids suggest, adults confirm: on a bill they can see, a kid can mark it paid, flag a changed amount or add a note. Each waits for an adult's yes before it changes the bill (Jen, Dec 18).
- Annual and irregular costs (insurance, registrations, annual subscriptions) live as bills with yearly or one-time repeats, so they show in "what's coming" without a monthly bill.

## Trial emails

No domain is bought, so Gmail forwarding to the app is out: Cloudflare email routing needs a domain the family owns (Jen, Dec 19). How trial emails reach the app is in `08-open-questions.md`.

- No Google developer setup. The Gmail API route was set aside: in Google's default Testing status, sign-ins expire after seven days ([Google](https://support.google.com/cloud/answer/15549945)), and leaving Testing with Gmail read access means a review meant for companies.
- Remaining route: an Apps Script in each Google account. Avoids the weekly sign-in but keeps code outside the repo.
- Simple rules read the dates for common senders. Each result lands as a suggestion ("Paramount+ trial ending Jan 9. Add it?"), never as a silently created subscription.
- Option: an AI model reads dates more reliably, but sends the email text to another company. Kept optional.
- A filter or search only catches matching emails, so its wording needs tuning over the first month or two.

## Jobs and pay

- Each job has its own pay schedule and shift templates; paydays are worked out, never typed.
- Payday dates, with whose payday but no amounts, are also saved where kids can see them, so they show on the kids' calendar (Jen, Dec 18).
- Expected pay is shown as an estimate, gross and take-home labeled separately, never as a confirmed deposit. Overtime, tips, holiday pay and swapped shifts depend on the pay types (`08-open-questions.md`).

## Quick logs and matching

- A spending quick log ("Taco Bell") saves date and who went under the family key, so kids can tap it too. The amount and account go in a separate money-key record, so a kid's phone never sees them.
- Matching suggests a charge whose line contains the log's match words within a few days. The 3-day window is a starting guess.
- Every match stays reviewable: "These 4 charges match your logs" with Yes and Not this one, and "This Sam's charge has no log. Add one?"
- Edge cases to handle: pending charges that change amount when they post, late posting, two visits to the same store, one purchase split into several charges, refunds and duplicates.

## Bank and rewards promotions

A promotion pays a reward once set activities are done by a deadline, such as a bank bonus for direct deposits within 90 days. Several can run at once.

Each promotion records:

- Offer, account, owner, reward amount, start date and deadline.
- Requirements, each with a kind, a target and the amount counted so far. Common kinds: direct deposit total, number of debit purchases, minimum or average balance held until a date, online bill payments.
- A keep-open date, since closing the account early can cancel the bonus or take it back.
- Expected payout date and the payout charge once it arrives.
- Status: in progress, looks met, paid, or missed.

How it works:

- Progress is counted from the account's transactions and SimpleFIN balances: "$1,500 of $2,000 in direct deposits, 6 of 10 debit purchases, 41 days left."
- The bank decides what qualifies, so the app shows "looks met", not "met". A transfer from your own account may not count as a direct deposit.
- Reminders go out when a requirement is behind pace, for example 30, 14 and 3 days before the deadline: "Need 4 more debit purchases by Feb 2."
- After the deadline, the app watches for the payout and reminds about the keep-open date and any monthly fees that start once the promotion ends.
- The waste view shows bonuses earned and missed, and any fees the promotion accounts charged.
- Bank bonuses are usually reported as taxable interest, so the year's total earned is shown for tax time.

Still to settle in the prototype: whether non-bank rewards (store or credit card points and cashback) share this table or get their own.
