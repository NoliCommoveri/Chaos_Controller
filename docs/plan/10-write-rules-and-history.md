# Write rules, owners and change history

Who may change what, how the Worker knows, and how money records keep their history. From session S05; the keys and phones are in `09-keys-and-phones.md`.

Keys decide who can **read**. These rules decide who can **change**, and the Worker enforces them on every change a phone sends.

## What the rules protect against

- A kid's phone, or a kid poking at it, changing or deleting things they shouldn't: another kid's answers, the calendar, a bill.
- They rely on the Worker being honest. Signed records, which would also guard against a dishonest server, were weighed and not chosen (decision 43).

## How the Worker knows

- **Who sent it:** each phone signs in with its own token; the Worker looks up the phone's member and that member's role (adult or kid) in its plain roster.
- **What it is:** each record's kind (table) is plain, and is fixed when the record is first saved. A later change can't turn a bill into something else: the Worker refuses it, and the lock wouldn't open anyway (`09-keys-and-phones.md`).
- **Whose it is:** tables with owners carry the owners' member numbers in plain form. Owners are fixed when the record is first saved and only an adult's phone can change them.
- **Who changed it:** the Worker stamps each saved change with the sender's member number from the token, never from what the phone claims. That stamp is the "who" in change history.
- **Who added it:** the member number of whoever first saved the record is kept with it. Rules like "change entries they added" use it.

### What "owner" means per table

| Table | Owners |
| --- | --- |
| accounts, and their transactions | The account's owners |
| profileAnswers | The person the answer is about |
| giftNotes | The person the note is about (so their phone can hide it, decision 11) |
| chores and choreCompletions | The kid the chore is for |
| appUsage | The person whose phone it is |
| suggestions | The person who suggested it |
| reminders | The people it's for |
| Everything else | No owners; "who added it" is enough |

Owners are household members' numbers. A record about someone outside the household (extended family) has no owners.

## Who can change what

Approved by Jen (decisions 140, 141). Adults can add, change and archive everything, in every table, both adults alike (Jen, Dec 18). The kids' column is the full list of what a kid's phone may do; anything not listed is refused.

### Family key

| Table | What a kid's phone may do |
| --- | --- |
| people | Nothing |
| events | Add events and tentative plans; change, confirm or drop ones they added |
| shifts | Nothing (written from jobs by an adult's phone) |
| logTypes | Nothing |
| logs | Add entries, for themselves, siblings or the younger kids; change or remove entries they added |
| reminders | Mark their own done or dismissed |
| meals | Add; change ones they added |
| dinners | Set a dinner on an open night; change ones they set |
| chores | Nothing |
| choreCompletions | Add and take back their own |
| profileQuestions | Add; change ones they added |
| profileAnswers | Answer and change their own; confirming or correcting a suggestion about themselves saves it as their own answer (`05-profiles.md`) |
| giftNotes | Write a note about anyone else; change notes they wrote |
| gameRounds | Add (game night scores); nothing else |
| gameGuesses | Add what they do in a game: start one, join, guess, move on one they started |
| providers | Nothing |
| appUsage (a kid's) | Only that kid's own phone saves that kid's usage |
| appCategories | Nothing |
| suggestions (family) | Add a suggested profile answer for anyone else; take back their own while it waits |
| attachments | Nothing |

### Kids' money key

| Table | What a kid's phone may do |
| --- | --- |
| accounts | Nothing |
| transactions | Add entries on accounts they own and change ones a kid typed there (decision 46), including putting one on another account they own. Entries saved by an adult's phone, bank entries included, are read only: the Worker can't tell a bank entry from a typed one |
| bills, billPayments | Nothing directly; suggest through suggestions (decisions 17, 18) |
| suggestions (on a bill) | Add one (mark paid, amount changed, not used, a note); take it back while it waits |
| categories, paydays, merchants, merchantTotals | Nothing (kept or written by an adult's phone) |

### Money key

Adult phones only. A kid's phone holds no money key and is never sent these records. Adults' screen time is saved only by that adult's own phone.

### Archiving and deleting

Everything entered can be edited, archived and deleted (decision 148). Quick logs too (decision 154): a kid changes or removes only their own. Archive and Delete sit under Save on the form the pencil opens; each has Undo.

- **Archived** means hidden from lists and totals, kept with its history. **Settings › Archived & Deleted** (adults) lists what's archived and what's recently deleted, each with Restore.
- **When active things use it** (an account that pays three bills), they are listed first, each with a replacement to pick or Archive It Too (decision 149). Restoring something whose account is itself archived asks the same way, or restores both. What was archived along with something comes back with it.
- **Past records don't change.** Each past payment holds the account it was paid from, and still names it once that account is archived or the bill has moved to another.
- **Money records** can be deleted only when they were entered by hand, have no history and nothing points at them, past or present (decision 150). Otherwise only Archive is offered. Bank transactions are never deleted.
- **Family records** can be deleted; past records that name one keep its name.
- **Recently Deleted** holds deleted records for 30 days (decision 151).
- **People** can be archived once their phone is removed, never by themselves, and deleted only with no records at all (decision 152).
- **Kids' phones never delete.** Their button is Remove: it archives the record, so an adult can see and restore it.

## Change history on every money record

Every record under the money key or the kids' money key keeps its history from its first sync (decision 28).

- **How it's kept:** each time the Worker saves a change to such a record, it keeps the version it replaces, still locked, in a history list for that record, with its edit stamp and who changed it. The server can't read old versions any more than current ones.
- **What people see:** opening a record's history lists each old value with who changed it and when, for example "$89 → $104, Jen, Mar 3" (decision 45). Anyone who can see the record sees its history; kids see the history of the bills and accounts they can see, including changes the adults made.
- **A kid's suggestion an adult confirms** is saved as the adult's change (a bill marked paid becomes a bill payment), linked to the suggestion, so history shows both who suggested it and who confirmed it.
- **History moves with the record** when it changes keys, every version re-locked in the same batch (`09-keys-and-phones.md`).
- **Nobody edits or deletes history** through the app. Archiving keeps it.
- **Two phones changing the same money record** are merged field by field, both changes kept (Lifehack's `merge.js`); the merged result is one new version in history.
- **Size:** a few thousand transactions a year, most never changed, plus monthly changes to bills, is a few megabytes a year, well inside the 5 GB the plan includes.
- Family-key records keep only the latest version (the newer edit wins), as `01-architecture.md` says.

## Decided in the code, not by Jen

Engineering choices made in this design, listed so the review can catch any that should have been asked:

- Kids' phones aren't sent money-key records at all, even locked.
- The drop box is sealed once per snapshot, not once per phone; its private half travels with the money key.
- Removing a phone re-keys forward only; old records aren't re-locked.
- A removed phone erases its stored data when it next reaches the server.
- Owners and kinds are fixed at first save; only adults change owners.
- Parts of a kid-visible record that kids mustn't see (who and what pays a bill, the account behind a payment) are separate money-key records, not hidden fields (`12-records-and-conventions.md`).
- The Worker, not the phone, stamps who made each change.
- What the Worker can't check because it's locked, phones check when they read: that a transaction's owners match its account's, and that a night with an adult's dinner shows that one over a kid's.
- A suggestion can be taken back until someone else changes it, which is how the Worker knows it was answered.
- A change is saved only if the phone started from the version saved now; otherwise that version comes back to be merged.
- Links are locked, so the phone checks that nothing points at a money record before deleting it; the Worker only checks that an adult sent the delete.
- A record in Recently Deleted is still saved, marked deleted inside its locked part; the Worker's delete, which drops the contents, comes 30 days later.
- A kid can remove a meal they added only while no coming night they can't change uses it.
- A deleted family record leaves its name behind after 30 days, for past records that show it.
- Archiving a person takes them off what they share with others; what is theirs alone gets a replacement or is archived too.
- What waits on a place (an open arrival, a charge to review) is hidden while the place is archived.
- A gift note never shows in Archived & Deleted to the person it's about.
- A worked shift counts as linked once its check has been paid.
- A record's key follows its owners for accounts, transactions and app usage: the Worker refuses a kid's account locked with the money key, or an adult's with the kids' money key.
