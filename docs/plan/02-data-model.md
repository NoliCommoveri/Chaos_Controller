# Data model

Every record is one encrypted record in one table, synced the Lifehack way. The Key column says which key locks the table, or how a record's key is chosen (`01-architecture.md`). Every record also has the common fields (id, kind, version, key, owners, added by, changed by, edit stamp, active) and follows the link, format and own-record rules in `12-records-and-conventions.md`. Which tables carry owners, who may change each table, and the change history on every money-key and kids'-money-key record are in `10-write-rules-and-history.md`; how records are locked is in `09-keys-and-phones.md`.

Field lists are the main fields, not every one. A link names the table it leads to (`account` is an account's id).

## People

| Table | Key | Main fields | Comes from |
| --- | --- | --- | --- |
| people | Family | name, birthday, color, avatar, household (yes for the six members, no for extended family and friends), contact details, relationship; a household person's role and phones live in the server's roster (`09-keys-and-phones.md`), matched by the member number kept here, along with a name for each of their phones, kept after a phone is removed so its notice can name it | `core/people.js` |

## Money

| Table | Key | Main fields | Comes from |
| --- | --- | --- | --- |
| accounts | Money, or Kids' money when a kid is among its owners | name, kind (checking, savings, cash, card, loan, investment, retirement), retirement type (401(k), IRA), balance (the bank's sign: money owed is negative), balance date, balance includes pending charges (decision 177), owners in the order shown, last4, limit, apr, due day, business (its bank or lender) | `core/money.js` |
| bankLinks | Money | SimpleFIN account id, account, hidden | `core/bank.js` |
| categories | Kids' money | name, group (income, spending, transfer, fees and interest, other), icon; kept by adults (decision 122) | new |
| transactions | Same as its account | source (bank or typed), account, date, category, transfer (the other side, stored on the money-out side), paycheck, online or in store (and whether an adult set it), review status. From the bank: posted date, charge line, earlier wordings, amount, pending, the pending one it came from, the category an adult picked and when, whether it's for that charge only, and how it's split. Typed: name or business, amount, kind (income, spending, move), how it's split. Business (decision 184), worked out from the charge line by an adult's phone. On a typed one: whether it's a logged purchase (one typed before that existed has no mark and never counts), the bank charge it's paired with, the charges an adult said it isn't, and whether it was kept without one (decisions 183, 195–199) | new |
| bills | Money, or Kids' money (Kids can see on) | kind (bill or subscription), name, amount, repeat, next due, category, business (not on a card or loan bill, whose account names it), charge descriptor (only to tell two at one business apart), asset (later), kids can see (default on); subscriptions add users, trial ends, cancel link, used on (phone, TV, computer), linked app (decision 118) | `core/money.js` |
| billFunding | Money | bill, paying account, payer, card or loan account (the card's or loan's own account); one per bill | new |
| billPayments | Same as its bill | bill, paid on, amount, how recorded (marked paid, found, on the card's or loan's account) (decision 119) | new |
| billPaymentAccounts | Money | bill payment, transaction; account only when there is no transaction | new |
| businesses | Kids' money (Kids can see on) or Money (off) | name, main phone, website, category, in-store charge descriptors, online charge descriptors, always online, provider kind (insurance, utility, doctor, loans, none), in Retailer Totals, Convenience Run, usual account (filled in on a quick log's amount), kids can see (default on) (decision 186; `13-businesses-and-locations.md`) | new, `core/contacts.js` |
| businessTotals | Same as its business | business, day, total (refunds subtracted), written by an adult's phone | new |
| locations | Same as its business; Money with none | name ("Sam's on Main"), business (may be none), home (one only), address, position, radius, tracked (a geofence), its own phone (decisions 186, 187) | new |
| locationVisits | Money | location, person, arrived, left, log (when one was made), status (open, logged, dismissed) | new |
| jobs | Money | person, business (the employer), title, rate, rate kind, overtime, holiday rate, pay schedule (work-week start day, weeks per check, days from period close to payday), sites (locations), shift templates (each with its site), deposits (account, and amount, percent or remainder; one remainder) | `core/pay.js`, `core/work.js` |
| paychecks | Money | job, period start, period end, payday, estimated gross, estimated take-home, pay stub gross and take-home (once typed), status (estimated, paid); deposits are the transactions that name it (decision 120) | new |
| paydays | Kids' money | person, date (no amounts; written from paychecks by an adult's phone) | new |
| shifts | Family | job, job label (a plain name kids can read, since jobs are money-key), site (location) and its label, date, start, end, confirmed (no pay shown) | `core/work.js` |
| shiftExtras | Money | shift, extra per hour for a special assignment | new |
| promotions | Money | offer, account (which gives its bank and owner; before one is opened, business and owner), reward, start, deadline, requirements (kind, target), keep-open date, expected payout, payout transaction, status; progress is worked out from transactions and balances | new |
| rewardBalances | Money | card account or business, owner (a store's only), kind (points or cashback), balance, as of (the Rewards tab, decision 53) | new |
| limits | Money | measures (a spending category, a waste group or an app category), person or the family, threshold, period | new |

## Family

| Table | Key | Main fields | Comes from |
| --- | --- | --- | --- |
| events | Family | kind (event or visit), title, date, time, repeat, people, status (tentative, confirmed, done, dropped), visit direction; birthdays come from people, not events | `core/events.js` |
| logTypes | Family | name, icon, kind (spending or activity), value (time of day, duration, happened), whether a duration counts each person's time or the session once, subjects (each with its own id, kept by adults), business (spending ones) | new |
| logs | Family | log type and its name, date, people, time or duration, subject and its name, note | new |
| logMoney | Money | log, transaction (the logged purchase, decision 185), which holds the amount and account | new |
| meals | Family | name, tags, who likes it (people), notes | new |
| dinners | Family | date, meal and its name, eating out and its business (or the place as typed, when it's not on the list), cook, helpers | new |
| chores | Family | person, title, repeat, allowance amount, dinner help (shows on the nights its kid cooks or helps) | new, repeat from `core/recurrence.js` |
| choreCompletions | Family | chore, date, dinner (for dinner help), marked by | new |
| profileQuestions | Family | the label on a profile, how the quiz words it when longer, form (this-or-that, pick, scale, short text), choices, topic, ages; only the family's own and starter ones that were changed or removed | new |
| profileAnswers | Family | person, question, answer, answered on, entered by; the suggestion it settles, if any; suggested answers are in `suggestions` | new |
| giftNotes | Family | about (person), idea, link, status (idea, bought, given), given on | new |
| gameRounds | Family | a finished game: date, round and its one person, each team (player, and any younger kids with them) and its score, log (the board games entry it made) | new |
| gameGuesses | Family | one per thing a phone does in a game: opening it (round, teams, questions), join, decline, start, guess, reveal, next, end; never changed | new |
| providerDetails | Money | business, policy and account numbers, covers (people), renews, asset (later); its bills and accounts name the business | new |
| calls | Money | business, number called, direction, date, duration, note, follow-up on (shows on the adults' calendar) | new |
| appUsage | Family (a kid's usage) or Money (an adult's) | person, day, app (package), minutes | new |
| appCategories | Family | app (package), app name, category (school, games, video, social, tools, communication) | new |

## Shared by every feature

| Table | Key | Main fields | Comes from |
| --- | --- | --- | --- |
| reminders | Same as its target | target (kind and id), remind on, for (people), status (scheduled, sent, done, dismissed); set by each feature's rules (decision 125) | Lifehack reminders |
| suggestions | Same as its target | target (kind and id), kind (bill paid, amount changed, not used, note, profile answer), about (person, for a profile answer), value, status (waiting, confirmed, declined), answered by, answered on (decision 126) | new |
| attachments | Same as its target | target (kind and id), file (locked, in R2), name, kind (card photo, receipt, pay stub, document), added on (decision 127) | Lifehack photos and files |

## Later modules

Room left for these; nothing built now (`07-build-order.md`).

- **assets** (the house, vehicles): bills and provider details already have an `asset` link (decision 128).
- **Extended family**: people with household off, `giftsReceived` (person, from, what, date) and `questionnaireLinks` (person, topics off, on or off) (`11-extended-family.md`).
- **Allowance paid**: a transaction on the kid's account naming the week's chore completions.
- **Budgets and goals**: by category, from `categories`.
