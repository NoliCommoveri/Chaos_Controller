# S07: accounts and transactions

**Goal.** The family's accounts and transactions, from SimpleFIN and typed in. Plan: `docs/plan/03-money.md` (first three sections), `docs/plan/10-write-rules-and-history.md` (Archiving and deleting).

**S07a, done:** `docs/log/S07a.md`.

**S07b.**
- The + on Accounts: cash envelopes, retirement and other accounts with a typed balance.
- Archive and Delete on an account, with the Used By step where something uses it (`public/prototype/js/records.js`), and Settings › Archived & Deleted. The people list gets the same.
- Moving an account, its transactions and their history to the other key when a kid is added to or taken off its owners. Until then the form says it isn't available. The server refuses a role change for someone who owns accounts for the same reason (`worker/src/family.js`, `changeRole`).

**S07c.**
- The Transactions screen, an account's own transactions in its pop-up, categories, and transactions typed in.
- Household Balance on Home; the Money tab's Transactions tile.
- Bank transactions already saved: account, date, posted date, charge line, amount, pending, source.

May use migration 0004 (one of the two).
