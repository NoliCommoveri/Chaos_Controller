# S07d-3: Logged purchases

**Goal.** An adult logs a purchase when they make it, Available changes at once, and the app pairs it with the bank's charge or flags it. Size L. After S07d-2. No migration.

**Read.** `docs/plan/03-money.md` ("Purchases logged before the bank sends them", "Quick logs and matching"), decisions 66, 177, 178, 183–185. Code: `public/js/core/money.js`, `transactions.js`, `bank.js`. Prototype: `js/pages/transactions.js`.

## Ask first

The questions under "Logged purchases" in `docs/plan/08-open-questions.md`. Building waits for the answers.

## Today

- Add Transaction works on every account that has transactions, dated today, but only a cash account's balance counts typed ones (`cashOn` in `money.js`).
- Nothing pairs a typed transaction with a bank one, so both stay in the list.

## Build, in order

1. **The prototype**: a logged purchase before pairing, paired, and flagged.
2. **The form** takes a business from the list.
3. **Logged purchases count** in Available, a card's Owed after pending, and Household Balance, until paired. Also when the balance already includes pending charges (decision 177): the bank doesn't know about these yet. Ones typed before this ships carry no mark and never count, or old entries would lower balances the day it goes live.
4. **Pairing** on an adult's phone after each check, by decision 183 and the answers above.
5. **The flag**, by the bank data's own date (`app.bank.dates()`), not the time of the check: a check can bring old data.

Quick logs with an amount, and the reminder at home (decision 185), come with step 11 of the build order; the reminder needs the Android app.

## Check

- Tests: counted once before, during and after pairing, pending then posted; two purchases at one business on one day; one charge never pairs with two purchases; two phones pairing at once; old bank data raises no flag; an edited or deleted purchase; a purchase the bank sent before it was typed; older typed transactions leave balances alone.
- Touched screens beside the prototype, 320 to 430px, under 1250px, light and dark.
