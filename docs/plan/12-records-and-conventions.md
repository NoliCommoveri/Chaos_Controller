# Records and conventions

The rules every table in `02-data-model.md` follows: the fields every record has, how records point at each other, how a record's shape changes after it's saved, what gets its own record, and the formats for money, dates and repeats. Engineering choices, decided in the design (data model review, Dec 19, 2026); backup and restore is decision 130.

## Every record's fields

Every record in every table has these, so `02-data-model.md` doesn't repeat them.

| Field | Plain or locked | What it is |
| --- | --- | --- |
| id | Plain | The record's key: a random id made on the phone that first saves it, never reused, never changed |
| kind | Plain | Its table (`bill`, `event`, `profileAnswer`), fixed at first save |
| version | Locked | Its kind's shape number (see "When a kind's fields change") |
| key, key number | Plain | Which key locked it (`09-keys-and-phones.md`) |
| owners | Plain | Owners' member numbers, on tables that have owners (`10-write-rules-and-history.md`) |
| added by, changed by | Plain | Member numbers, stamped by the Worker from the sign-in token |
| edit stamp | Plain | Lifehack's `hlc.js` stamp, for merging |
| active | Locked | Off means archived: hidden from lists and totals, kept with its history |

Everything else in a record is locked.

## Links between records

- **A link is the other record's id**, written in `02-data-model.md` as the table's singular name (`account`, `bill`, `person`). A link to many is a list of ids (`people`).
- **Stored once.** Each link lives on one side only; the other side is worked out on the phone. The side is the one that's many or comes later: a payment names its bill, a transaction names its paycheck, a bill names its provider. A provider's page finds its bills; a bill finds its payments.
- **The database can't check links.** Records are locked, so D1 can't hold foreign keys. Phones check links when they read, and ignore one that leads nowhere. Archiving instead of deleting (`10-write-rules-and-history.md`) means a link almost never leads nowhere; an archived record still shows where something points at it.
- **A link may lead to a record the phone can't open**, for example a family-key quick-log type naming a money-key merchant. The id says nothing on its own; the kid's phone just doesn't show it.
- **Links to any kind** are used only by the three shared tables, `reminders`, `suggestions` and `attachments`: each names a target kind and target id. Everywhere else a link leads to one table. A record that points at one of two or three things has a field for each, with one filled (`rewardBalances`: account or merchant; `limits`: category, waste group or app category).
- **Items inside a list that other records point at have their own id** (a job's sites, which shifts and shift templates name), so renaming one keeps what points at it.
- **Apps are the one link by name, not id**: `appUsage`, `appCategories` and a subscription's linked app name the app by its Android package, which the phone reports and never changes.

## Money-key parts of a family or kids' money record

When kids may see a record but not part of it, that part is a separate money-key record pointing at it, never a hidden field: a kid's phone holds the kids' money key and could open a hidden field. So:

- `shiftExtras` for a shift's special-assignment pay; `logMoney` for a quick log's amount and account.
- `billFunding` for the account, card or loan account, payer and statement names of a bill kids can see (decision 54).
- `billPaymentAccounts` for the account and bank charge behind a payment on a bill kids can see.

## When a kind's fields change

D1 migrations change only the plain tables; they can't reach inside locked records.

- Each record carries its kind's version. When a kind's fields change, its version goes up and the app gets an upgrade step for it.
- A phone that opens an older record upgrades it as it reads, and saves the upgraded record under the same key the next time it's written. Upgrades only add or rename fields; nothing is dropped.
- A phone that meets a newer version than it knows shows the record read-only and asks for an app update.

## Own records, not lists inside a record

- **Anything that happens is its own record**: payments, paychecks, chore completions, profile answers, game guesses, calls, visits. Two phones adding at once then never lose one, and each keeps its own date and who.
- **Settings may be lists inside a record**: a job's sites, shift templates and deposit splits; a bill's statement names; a promotion's requirements; a merchant's charge descriptors.

## Copied names

Where a kid's phone must show the name of something it can't open, the name is copied onto the record it can open: a shift's job label and site label (jobs are money-key). When the job or a site is renamed, the adult's phone that renames it rewrites the labels on all of that job's shifts.

## Totals: worked out, not stored

Totals are worked out on the phone from the records behind them (a promotion's progress, a bill's amount left, a month's dining out). Two are stored, because kids' phones can't open the records behind them: **paydays** (from money-key paychecks) and **merchant totals** (from transactions on adults' accounts). An adult's phone writes both.

## Formats

- **Money** is whole cents (`9487` for $94.87), never decimals, so totals never drift. Amounts out are negative on transactions.
- **Dates** are the local calendar date (`2026-12-19`) by the phone's clock (decision 90); **times** are local clock times; stamps for "when it changed" are the edit stamp.
- **Repeats** use one rule format everywhere (bills, events, chores, shifts, reminders): Lifehack's `recurrence.js`.
- **Apps** are named by their Android package (`com.netflix.mediaclient`), with the display name beside it.
- **Names:** tables are camelCase plurals; fields are camelCase; links are the singular table name.

## Backup and restore

Adults can export an encrypted backup of every record their phone can open, and restore from it (decision 130). It's locked with the recovery code, so it opens on any phone that has the code. Restoring adds back what's missing and never overwrites a newer version. Built in the foundation (S06), shown in Settings beside Remove phone; the prototype gets it in S06, with its wording for Jen to approve.
