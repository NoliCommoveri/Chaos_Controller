# Records and conventions

The rules every table in `02-data-model.md` follows: the fields every record has, how records point at each other, how a record's shape changes after it's saved, what gets its own record, and the formats for money, dates and repeats. Engineering choices, decided in the design (data model review, Dec 19, 2026); backup and restore is decision 130.

## Every record's fields

Every record in every table has these, so `02-data-model.md` doesn't repeat them.

| Field | Plain or locked | What it is |
| --- | --- | --- |
| id | Plain | The record's key: a random id made on the phone that first saves it, never reused, never changed. What a bank sends (transactions, bank links) has an id made from the bank's own id, so two phones save one record |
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
- **Stored once.** Each link lives on one side only; the other side is worked out on the phone. The side is the one that's many or comes later: a payment names its bill, a transaction names its paycheck, a bill names its business. A business's page finds its bills; a bill finds its payments.
- **Never typed twice.** A record keeps the link and reads the other record's name and fields. A link that can be worked out through another isn't stored. The exceptions are listed in `13-businesses-and-locations.md` (Jen, Dec 23).
- **The database can't check links.** Records are locked, so D1 can't hold foreign keys. Phones check links when they read, and ignore one that leads nowhere. Archiving instead of deleting (`10-write-rules-and-history.md`) means a link almost never leads nowhere; an archived record still shows where something points at it.
- **A link may lead to a record the phone can't open**, for example a family-key quick-log type naming a money-key business. The id says nothing on its own; the kid's phone just doesn't show it.
- **Links to any kind** are used only by the three shared tables, `reminders`, `suggestions` and `attachments`: each names a target kind and target id. Everywhere else a link leads to one table.

## Money-key parts of a family or kids' money record

When kids may see a record but not part of it, that part is a separate money-key record pointing at it, never a hidden field: a kid's phone holds the kids' money key and could open a hidden field. So:

- `shiftExtras` for a shift's special-assignment pay; `logMoney` for the purchase behind a quick log.
- `billFunding` for the account, card or loan account and payer of a bill kids can see (decision 54).
- `billPaymentAccounts` for the account and bank charge behind a payment on a bill kids can see.

## When a kind's fields change

D1 migrations change only the plain tables; they can't reach inside locked records.

- Each record carries its kind's version. When a kind's fields change, its version goes up and the app gets an upgrade step for it.
- A phone that opens an older record upgrades it as it reads, and saves the upgraded record under the same key the next time it's written. Upgrades only add or rename fields; nothing is dropped.
- A phone that meets a newer version than it knows shows the record read-only and asks for an app update.

## Own records, not lists inside a record

- **Anything that happens is its own record**: payments, paychecks, chore completions, profile answers, game guesses, calls, visits. Two phones adding at once then never lose one, and each keeps its own date and who.
- **Settings may be lists inside a record**: a job's sites, shift templates and deposit splits; a promotion's requirements; a business's charge descriptors.

## Totals: worked out, not stored

Totals are worked out on the phone from the records behind them (a promotion's progress, a bill's amount left, a month's dining out). Two are stored, because kids' phones can't open the records behind them: **paydays** (from money-key paychecks) and **business totals** (from transactions on adults' accounts). An adult's phone writes both.

## Formats

- **Money** is whole cents (`9487` for $94.87), never decimals, so totals never drift. Amounts out are negative on transactions.
- **Dates** are the local calendar date (`2026-12-19`) by the phone's clock (decision 90); **times** are local clock times; stamps for "when it changed" are the edit stamp.
- **Repeats** use one rule format everywhere (bills, events, chores, shifts, reminders): Lifehack's `recurrence.js`.
- **Apps** are named by their Android package (`com.netflix.mediaclient`), with the display name beside it.
- **Names:** tables are camelCase plurals; fields are camelCase; links are the singular table name.

## Backup and restore

Under Settings › Security & Privacy, adults only (decision 130).

- **Export** saves one locked file on the phone, holding every record that phone can open, archived ones included. With no connection it holds what the phone has. The section shows when this phone last made one.
- **Two locks.** The file opens with the recovery code it was made with, on any adult's phone, and with the money key, so this family's adult phones open it without the paper even after a new code. When only the code will do, the screen shows the date that code was made.
- **Restore** lists what's in the file and no longer in the app, all checked (decision 155). Anything still in the app, archived and Recently Deleted included, is left as it is. The phone must sync first, so nothing that only hasn't arrived looks missing.
- **A family set up again from nothing** has new member numbers and keys. People are matched by name, the rest are added with the role they had, and every record is pointed at the new numbers.
- **Not in the file:** the change history of money records, which only the server holds. A record that was deleted and comes back still has its history; a family set up from nothing starts without it, and records are then marked as added by whoever restored them.
- **An account comes back with its transactions** and its link to the bank; they aren't listed separately. An activity comes back with its entries the same way. Suggested answers still waiting come back without being listed. A pending bank charge since replaced isn't offered.
- **Left out when restoring:** a gift note about the person restoring (the other adult can restore it), someone else's app usage (only their own phone saves it), and records whose owner isn't in the app and wasn't chosen.
- **A new kind of record** adds its heading to the list in `public/js/pages/backup.js`.
