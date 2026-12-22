# S07b: accounts finished

**Goal.** Accounts and people can be added, archived, deleted and restored in the app, as the prototype shows. Size L. No migration. Moving an account between an adult and a kid is S07b-2.

**Read.** `docs/plan/10-write-rules-and-history.md` ("Archiving and deleting"), `docs/plan/03-money.md` (first two sections), decisions 132, 147–153, 156, 157. Prototype: `js/records.js`, `js/records-ui.js`, `js/pages/accounts.js`.

## Ask Jen first

1. When SimpleFIN sends an account the family already has (after a new setup token, or one first added by hand): offer **Existing account** on the New Accounts form? Until answered, step 5 isn't built.

## Build, in order

1. **Shared markup.** The Archive and Delete buttons, the Used By step, and Archived & Deleted move from the prototype to `public/js/shared/`, so both draw the same thing. The prototype's tests stay green.
2. **Archive, delete, restore** (`public/js/core/keep.js`, new). For accounts and people now; each later screen adds its kind.
   - Archived and deleted are both kept inside the locked record: `active: false`, plus the state, the date and who. The server drops a deleted record's contents at once, so a real delete right away could not be restored for 30 days (decision 151).
   - After 30 days, an adult's phone deletes it for real at its next sync.
   - Undo puts back the record as it was, with whatever was archived along with it.
3. **Accounts.** The **+** (adults), a typed balance for cash, retirement and anything added by hand, Archive and Delete under Save.
   - An account from the bank, or with any transaction, offers Archive only.
   - Archived: nothing is saved to it, it isn't in Needs Attention, and it doesn't return under New Accounts. Restored: the next check brings its balance and the last 30 days of transactions.
4. **People.** Archive once their phone is removed, never yourself; Delete only when no record names them (decision 152). Used By lists the accounts they own, each with another owner to pick, None where others remain, or Archive It Too. A replacement that would change an adult's account to a kid's, or back, isn't offered until S07b-2.
5. **Existing account** on the New Accounts form, if Jen says yes: the bank account is linked to the one already here, which keeps its name, owners and transactions. The same transaction under a new bank number isn't saved twice (same day, amount and charge line).
6. **Settings › Archived & Deleted** (adults): both tabs, Restore, Delete, Show More after 7.

## Check

- Tests: undo of each; restore after a sync from the other adult's phone; the 30-day delete run by two phones; an archived account while the banks send new data; a backup holding archived and deleted records, restored; a kid's phone refused.
- In a browser with two adults' phones and a kid's; touched screens beside the prototype on the same data, 320 to 430px, under 1250px, light and dark.

## Not in this session

A lender on a loan (comes with providers) and an account's transactions in its pop-up (S07c). Bills, subscriptions, jobs and promotions join Used By as each is built.
