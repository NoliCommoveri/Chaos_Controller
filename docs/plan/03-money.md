# Money features

Money is built first and reuses Lifehack's code for SimpleFIN, bills, cards and charge matching. No data is imported: the family doesn't use Lifehack, so current bills, cards and promotions are typed in (Jen, Dec 19). Most of it is under the money key (adults only). The kids' own accounts and transactions, and bills and subscriptions marked visible to kids, are under the kids' money key (`01-architecture.md`).

## Accounts, owners and balances

- Every account carries `owners`. "Joint" is two owners, so filtering by person works the same everywhere. A kid's savings account has the kid plus a parent.
- Other relationships get their own field only where they differ from ownership: `payer` on a bill's funding record, `users` on subscriptions, `covers` on provider details, `people` on events.
- A loan or card account names its bank or lender from the list of businesses (decisions 123, 186).
- **Cash envelopes are Cash accounts** (Jen, Dec 20): each envelope of cash kept at home (emergency fund, gifts) is an account of kind Cash with its owners. Money in and out is typed in as transactions; an ATM withdrawal is a transfer from checking into one or more envelopes, so it isn't spending. A kid's piggy bank is a cash account the kid owns, under the kids' money key, and the kid types in their own cash (decision 46). A cash account's balance is what was typed for it plus the transactions typed on it since. Cash never counts toward Household Balance, which is checking only.
- Balances are labeled by kind and never mixed: bank balance, available balance, after pending charges, after bills due this month, and projected. Projections are always marked as estimates.
- **Accounts screen** (adults): filter chips All, Checking, Savings, Cash, Cards, Loans, Retirement and Kids. All lists Checking and Savings open, then Kids, Cash, Cards, Loans and Retirement each folded into its heading with its count and its total, opening in place on tap (Jen, Dec 19; Cash and Kids folded, Jen, Dec 20); highest balance first within each group. A kind's own chip lists its accounts open. Cards and Loans show their total owed beside the heading as Retirement does, the sum of the amounts on their rows (Jen, Dec 19). No filter by person: the family shares all money and expenses; whose name is on an account shows on its row and in its details. Kids' accounts sit in Kids whatever their kind. Kids' own view keeps All and each kid (Jen, Dec 19).
- **Retirement accounts** (401(k), IRA) come in through SimpleFIN where the provider can be linked, or are typed in. They show on Accounts in their own Retirement group with its own total and a Retirement filter, each with its type and the date of its balance. Adults only. They never count toward Household Balance or Left after bills (Jen, Dec 19).
- The main figure everywhere, Household Balance and each account row, is the posted balance plus pending deposits minus pending charges; on a card, a pending charge adds to what's owed. The detail sheet shows each part (Jen, Dec 19).
- **Balance includes pending charges** is a switch on each checking, savings and card account the banks send, off to start, in the pencil's form and when adding one. On, pending charges aren't counted a second time: the balance shown before them is worked back from the bank's. Pending deposits still add (Jen, Dec 22).
- Home's **Household Balance** adds up the checking accounts the adults own (joint and each adult's): no savings, cards or kids' accounts. Each counts as its posted balance plus pending deposits minus pending charges, what the bank makes available (Jen, Dec 19). Adults only (Jen, Dec 19).
- Kids' screens show totals such as "Bills due this month" added up only from the bills and subscriptions they can see; balance-based totals stay adults-only (Jen, Dec 18).

## SimpleFIN

- One SimpleFIN connection for the family, with both adults' banks linked into it; it feeds both adults' phones (Jen, Dec 19).
- Lifehack's setup carries over: the access address stays on the Worker, 4 checks a day within SimpleFIN's limit, stale accounts flagged.
- Snapshots are locked with the drop box on arrival (`01-architecture.md`).
- **Connecting** is under Settings › Bank Connection, adults only (decision 156): a setup token and Connect; then the status, the last check (and the last successful one, when that check failed), accounts received, New Accounts still to add, Check Now (every 15 minutes at most), Needs Attention (a bank that wants a sign-in, an added account not in the last check, an account not updated in 2 days), SimpleFIN Messages (its own words and codes, folded), Hidden Accounts and Disconnect. Disconnecting keeps the accounts and transactions already in the app.
- **When a check brings nothing** the page and `/ops` say why (Jen, Dec 22): SimpleFIN's error number, no response, an unreadable response, no accounts in the response, or a `BANK_KEY` that no longer matches. A phone that can't open or load the data says so itself. An account SimpleFIN couldn't read once is only a message, since it clears by itself.
- **Balance dates** (Jen, Dec 23): SimpleFIN dates every balance. An adult sees it as **As of**, with the time, on each account the banks send, and for all of them under Balance Dates in Bank Connection, a pop-up with the oldest first; the page shows the oldest. A check can succeed and still bring old data; these show it.
- **An account is never dropped** because SimpleFIN left it out (Jen, Dec 22): an added one keeps its balance and transactions, and a new or hidden one stays listed, until the banks are connected again or disconnected.
- **New accounts** wait at the top of Accounts, under New Accounts, until an adult sets the name, kind and owners, or hides them (Jen, Dec 22). The kind offered first is guessed from the bank's name for it. One the family already has, after a new setup token or first added by hand, can be matched to it with **Existing account** instead: it keeps its name, owners and transactions, and the bank's data continues on it (Jen, Dec 22).
- **Adding a kid to an adult's account** asks first, naming the account and what the kids will see: its balance, all transactions and change history. So does choosing a kid in Used By (Jen, Dec 22). Taking the last kid off removes it from the kids' phones.
- **Two logins at one bank** are two connections inside the one SimpleFIN account; each new account shows its connection's name.
- **Saving:** an adult's phone saves balances and transactions from each snapshot, from the day an account is added, reaching back 30 days. A pending charge the bank drops or replaces when it posts is removed.

## Transactions

A first-class transactions table holds every charge, deposit and transfer, plus cash purchases typed in by hand. Matches to bills, subscriptions and quick logs point at a transaction instead of copying it. Transfers between your own accounts stay labeled as moves, not spending (`core/moves.js`). Money from an adult's account to a kid's, such as allowance, is not a move: it is spending for the adult and income for the kid; from a kid's to an adult's, spending for the kid and income for the adult (Jen, Dec 22). From one kid's to another's, it is spending for the one and income for the other, unless a kid owns both accounts (Jen, Dec 22).

Each transaction has a category from a list the adults keep. It starts with Card Payment, Deposit, Dining, Direct Deposit, Gas, Loan Payment, Shopping, Subscription, Transfer, Utility, Fees & Interest and Other (Jen, Dec 19 and 22). A charge from a known business takes its category. Any other takes the one an adult last picked for similar wording, by fuzzy matching; failing that, clear ones (payroll, transfers, card payments, fees) are recognized from the bank's wording, and the rest start as Other. Matching allows for wording that changes when a pending charge posts, and a pending charge's category stays with it once posted (Jen, Dec 22).

The category belongs to the charge, not the business (Jen, Dec 22). **Use for similar charges**, on unless turned off, decides whether later ones take it. **Split** divides a transaction into two or more categories, each used once, with an amount each; the last takes what remains, also when a pending amount changes. It stays one transaction in the list and the account, its row names every category, and category totals count each part. A split is never used for similar charges.

**Categories** (adults) opens from a button beside the + on Transactions (Jen, Dec 23): each has a name, a kind and an icon. A new name shows on every transaction in it. One that any transaction is in can only be archived; those transactions keep its name, and new ones no longer get it. Transfer, Deposit and Other, which the app falls back on, are renamed but never archived.

A transaction shows its category's icon, a split one its largest part's (Jen, Dec 22).

A charge linked to a business shows the business's name, with the bank's wording in its details (decision 190). One with no business, or whose business a kid's phone can't open, shows the bank's wording. Search looks through both.

The Transactions screen lists the newest 10, with Show More adding 10 at a time; search and the All / Income / Spending / Transfers chips look through every transaction, and changing either starts again from the newest 10 (Jen, Dec 19).

## Retailer totals

Adults and kids alike see what the family spent at its regular retailers, with a date filter: "Past 7 days: Walmart $423.09, Amazon $167.99" (Jen, Dec 18).

- Counts spending from every family account, adults' included; refunds are subtracted. Kids see the totals, never the transactions or which account paid.
- An adult's phone adds up each retailer's spending per day and saves those daily totals under the kids' money key; the date filter adds up the days in the range. Kids' totals therefore update after an adult's phone next opens the app.
- Day-level totals mean a day with one Walmart trip shows that trip's amount.
- Retailers are recognized by their charge descriptors on the charge line: **In-store charge descriptor** ("WAL-MART", "WM SUPERCENTER") and **Online charge descriptor** ("WALMART.COM"), or **Always online**; these also mark each charge In Store or Online ("Quick logs and matching") (Jen, Dec 19).
- Retailers are the family's businesses with **In Retailer Totals** on; only those are counted. The same list serves every screen (`13-businesses-and-locations.md`; Jen, Dec 19 and 23). Each has a **Kids can see** switch, on by default; off keeps that retailer's total adult-only (Jen, Dec 19). A business with the switch off, and its totals, are locked with the money key, so its name and charge descriptors stay off kids' phones too.

## Bills and subscriptions

- Bills and subscriptions are one table: a subscription is a bill of kind subscription with its own extra fields. Screens show them on their own tabs as now (Jen, Dec 19).
- Each payment toward a bill is its own record with its date and amount; the account and bank charge it came from are a money-key record beside it, so kids see what was paid but not from where (Jen, Dec 19).
- A bill names its business and its category (Jen, Dec 19 and 23).
- A bill's lifecycle: create, set repeat and payment account, remind, match the charge, confirm, and handle partial, missed, late or changed amounts. Payment history survives when a bill changes or ends.
- Subscriptions have the same **Kids can see** switch (on by default) and the same suggest-and-confirm; a kid can also flag one as not used, which feeds the monthly "still worth it?" review (Jen, Dec 18).
- A subscription adds: card, users, payer, trial end, cancel link, where it's used, and its linked phone app. A price change or a missing charge is flagged.
- **Several from one company** are separate subscriptions, each with its own users, card, price and renewal. Every subscription's row names who uses it, or Everyone (Jen, Dec 22). The Subscriptions tab shows the seven charging soonest, the rest behind Show More. A charge is matched by card, then amount, then nearest renewal date, one charge to one subscription. When two are alike in all three, which charge belongs to which doesn't matter: the app checks that as many charges came as there are subscriptions.
- Each bill has a **Kids can see** switch, on by default; off keeps the bill adult-only (Jen, Dec 18).
- Kids see a bill or subscription's name, amount, dates and users, never the account or card that pays it or who pays it (Jen, Dec 19).
- Kids suggest, adults confirm: on a bill they can see, a kid can mark it paid, flag a changed amount or add a note. Each waits for an adult's yes before it changes the bill (Jen, Dec 18).
- **Loan and card bills** (mortgage, car loan, each credit card) name the account that pays them and the card's or loan's own SimpleFIN account, the way Lifehack links cards (Jen, Dec 19). A card bill is paid by any payment, whatever the amount, as in Lifehack (Jen, Dec 19). SimpleFIN sends no due dates, amounts or autopay schedules, so those are typed on the bill.
- **Name on your bank statement, for each account.** What the charge looks like on each account it's paid from is a charge descriptor of the bill's business ("SUMMIT AUTO" from joint checking, "SUMMIT AUTO LN" from Ray's), set when adding the bill and in its details, so a part paid from any account is picked up (Jen, Dec 19).
- **Paying in parts.** A bill can be paid in parts, from different accounts and in different months. Until the parts add up to its amount, it reads **Paid $189.24 of $389.24 · $200.00 left**, keeps its overdue count, and only what's left counts in Bills due. Each part goes in History with its date, amount and account. Mark Paid asks Amount (what's left), Paid from (the usual account) and Paid on (Jen, Dec 19).
- **Finding payments**, as in Lifehack, for a bill due within the week, from 10 days before its due date and after it was last paid in full; each charge counts once. A payment on the card's or loan's own account is recorded by itself, on that day, and History shows the account the same money left when that shows (Jen, Dec 19). Otherwise money out of a family account with that account's statement name, whatever the amount, or the usual account's charge for exactly what's left (never a move between the family's own accounts), shows on the bill as **Payment found: $200.00 Summit Auto Loan Pmt (pending), Dec 18**, and Mark Paid records those, on the bank's days and amounts. Money seen leaving checking and then landing on the loan account counts once. A payment found isn't counted again in what's due. Adults only.
- **Bills & Subscriptions is folded to fit.** Kids' suggestions fold into a **Suggestions** heading with the number waiting. On the Bills tab, bills still due stay open, soonest first; bills paid with their next due date still ahead fold under a **Paid** heading with their count. Each opens in place on tap (Jen, Dec 19).
- An unpaid bill past its due date shows how many days overdue it is ("7 days overdue") on its row and in its details, and still counts in Bills due this month until it's paid (Jen, Dec 19).
- Annual and irregular costs (insurance, registrations, annual subscriptions) live as bills with yearly or one-time repeats, so they show in "what's coming" without a monthly bill.

## Trials

- A trial is a subscription with a **trial ends** date, typed in when you sign up. The app reminds you before it ends (Jen, Dec 19).
- Reading trial emails is deferred, to revisit later (Jen, Dec 19). For then: Gmail forwarding needs a domain, which `immotus.app` could serve; the Gmail API's sign-ins expire after seven days in Google's Testing status ([Google](https://support.google.com/cloud/answer/15549945)); the remaining route is an Apps Script in each adult's Google account, pasted in by hand.

## Jobs and pay

- Each job has its own pay schedule and shift templates; paydays are worked out, never typed.
- A job's pay schedule is set from one sample: the day its work week starts, how many weeks a check covers, and how long after the period closes payday comes (for example, weeks run Thursday–Wednesday, a check covers two weeks and is paid the Thursday 8 days after the second week closes). Each check's work dates and payday are worked out from it. The job's work week is the week its overtime is counted in (Jen, Dec 19).
- Payday dates, with whose payday but no amounts, are also saved where kids can see them, so they show on the kids' calendar (Jen, Dec 18).
- Shift Log has To Confirm, Coming Up and Worked as tabs with counts, opening on To Confirm when a shift is waiting, otherwise Coming Up. Worked lists shifts from the past eight days, newest first; older ones stay behind Show More, which adds 10 at a time (Jen, Dec 19).
- Worked shifts are logged: each one starts from its job's shift template and is confirmed, or its times changed. Each keeps its date, start and end, so past dates show the times worked, not only an hour count (Jen, Dec 19).
- A pay estimate adds confirmed shifts and the period's scheduled shifts still to come, with the planned part marked. A past shift that isn't confirmed doesn't count (Jen, Dec 19).
- Pay types: hourly, salary, overtime (past 40 hours a week at 1.5×) and holiday pay at a set rate; no tips (Jen, Dec 19).
- A job names its employer from the list of businesses (decision 188), and can list the sites its shifts are worked at, each a location (Ray works several for one company). Each shift and shift template names one, and it shows wherever the shift does. Every site pays the job's rate; pay must also allow a differential for a special assignment (Jen, Dec 19).
- Any shift can be marked a special assignment with an extra amount per hour. The estimate adds it for that shift's hours; overtime hours on it are paid 1.5× the rate with the extra included (Jen, Dec 19).
- Overtime is counted per job: each job's own hours in a week count toward 40; hours at different jobs aren't added together (Jen, Dec 19).
- Expected pay is shown as an estimate, gross and take-home labeled separately, never as a confirmed deposit.
- Jobs & Pay lists a person's upcoming checks across all their jobs, by payday, each with job, work dates, gross and take-home, plus a total for the month (Jen, Dec 19).
- Take-home is estimated per job from one real pay stub: you type its gross and take-home, and estimates keep that ratio. Each stub stays on its paycheck; estimates use the newest (Jen, Dec 19).
- Each paycheck is its own record (job, pay period, payday, estimate, stub once typed), and the bank deposits it arrived as point at it, so a check shows its estimate beside what was deposited (Jen, Dec 19).
- Each job names the accounts its pay is deposited in, from the family's SimpleFIN checking and savings accounts its person is on. Each gets a set amount, a percent of take-home or the remainder; exactly one gets the remainder. Set amounts come out first, then percents, then the remainder, and none goes below $0. A job's Next Pay tab lists them with what the next check puts in each, and a checking account's projection counts its share of checks paid by then (Jen, Dec 19).
- Jobs & Pay has filter chips for All and each adult, right under Next payday, as on Accounts. Next payday follows the chip: the screen opens on All, showing the soonest payday of anyone's, and Jen or Ray shows that person's next payday (Jen, Dec 19).
- Jobs & Pay folds each person's Upcoming Checks into its heading with the number of checks; a tap opens the month totals and checks. Each job is one row (name, title, rate, next take-home and payday) that opens the job's own page, with a Next Pay tab (the next check, its hours and deposits) and a Details tab (pay rules with Pay Schedule, Pay Stub and Deposits, then paydays and shifts) (Jen, Dec 19).

## Purchases logged before the bank sends them

Decisions 183, 184 and 195–199. Rules: `public/js/shared/purchase-match.js`.

- An adult types the purchase on the account it was paid with, dated today unless changed; a kid does the same on their own bank account. Available changes right away; on a card, what's owed after pending does. The account shows it as Logged purchases. Only spending on a checking, savings or card account whose balance the bank sends counts.
- After each check an adult's phone looks for the bank's charge: same business, within $1, dated the day of the purchase or up to 3 days later. Once found, the two are one transaction, counted once: the bank's charge, with the purchase's category unless an adult picks another. Its details show what was logged, and Unmatch.
- A charge from the same business in the same days but more than $1 off is a possible match: Yes or Not this one. Both count until then.
- If there's no charge once the account's bank data (its As of date, decision 178) is from the next calendar day or later, the purchase is Unmatched. Match lets an adult choose a charge on that account; Edit changes or deletes it; Keep clears the flag, and the purchase goes on counting.
- **To Review** lists both, opened from a row on Transactions and on an adult's Home that shows only when something waits.
- The business comes from the list of businesses: a bank charge links to one by its charge descriptors. A purchase with a name that isn't on the list is compared by that name.

## Quick logs and matching

- Logging a trip asks an adult for the amount and account, both optional; with an amount, it is a logged purchase as above. A trip still without one when its adult leaves or arrives home brings a reminder (decision 185), which needs the Android app.

- A spending quick log ("Taco Bell") saves date and who went under the family key, so kids can tap it too. The amount and account are the logged purchase, named by a separate money-key record, so a kid's phone never sees them.
- A spending quick log names a business. Matching suggests a charge whose line contains one of that business's charge descriptors within a few days. The 3-day window is a starting guess.
- **To Review has its own page** (Jen, Dec 19). On Places' Quick Logs tab, under the arrival banner, a To Review row shows its count and what's waiting ("2 to match · 1 online or in store · 1 no log") and opens the To Review page. Yes on a match gives the log the charge's amount and it shows Matched in Recent; Add makes a log for the charge, matched.
- Every match stays reviewable: "These 4 charges match your logs" with Yes and Not this one, and "This Sam's charge has no log. Add one?"
- **Online or in store** (Jen, Dec 19). Every spending charge at a listed retailer or saved place is marked **Online** or **In Store**, from its wording: each retailer has an **Online charge descriptor** ("WALMART.COM") or is **Always online** (Amazon), and a saved place's business has its descriptors. A charge that matches neither but has a log or arrival for that retailer within the matching window is In Store; one with neither shows in To Review as "Was this Walmart charge online or in store?" with **Online** and **In Store**. Adults can change it on any charge. Online charges are never suggested for a log and never ask "Add one?"; retailer totals count both.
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

- Progress is worked out each time from the account's transactions and SimpleFIN balances, never stored: "$1,500 of $2,000 in direct deposits, 6 of 10 debit purchases, 41 days left."
- The bank decides what qualifies, so the app shows "looks met", not "met". A transfer from your own account may not count as a direct deposit.
- Reminders go out when a requirement is behind pace, for example 30, 14 and 3 days before the deadline: "Need 4 more debit purchases by Feb 2."
- After the deadline, the app watches for the payout and reminds about the keep-open date and any monthly fees that start once the promotion ends.
- The waste view shows bonuses earned and missed, and any fees the promotion accounts charged.
- Bank bonuses are usually reported as taxable interest, so the year's total earned is shown for tax time.
- **Bank Bonuses is folded to fit** (Jen, Dec 19). Promotions in progress or looks met stay open. Paid ones fold under **Earned in 2026** with their count and the year's total; missed ones fold under **Missed** with their count. Each opens in place on tap.

Non-bank rewards (store or credit card points and cashback) get their own **Rewards** tab beside **Bank Bonuses**, with a points or cashback balance per card or store (Jen, Dec 19).
