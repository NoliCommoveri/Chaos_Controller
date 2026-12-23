# S07d: Merchants and logged purchases

**Goal.** An adult logs a purchase when they make it, Available changes at once, and the app pairs it with the bank's charge or flags it. Size L. After S07c-3.

**Read.** `docs/plan/03-money.md` ("Purchases logged before the bank sends them", "Quick logs and matching", and the retailer lines on charge descriptors), decisions 66, 121, 177, 178, 183–185. Code: `public/js/core/money.js`, `transactions.js`, `bank.js`. Prototype: `js/pages/transactions.js`, `retailers.js`, `places.js`.

## Ask first

The four questions under "Logged purchases" in `docs/plan/08-open-questions.md`. Building waits for the answers.

## Today

- Add Transaction works on every account that has transactions, dated today, but only a cash account's balance counts typed ones (`cashOn` in `money.js`).
- Nothing pairs a typed transaction with a bank one, so both stay in the list.
- The app has no merchants; a bank charge shows the bank's wording.

## Build, in order

1. **Merchants** (decisions 121, 184): the list, with name and charge descriptors; bank charges linked to one. Key and kids' access as in `02-data-model.md`.
2. **Logged purchases count** in Available, a card's Owed after pending, and Household Balance, until paired. Also when the balance already includes pending charges (decision 177): the bank doesn't know about these yet.
3. **Pairing** on an adult's phone after each check, by decision 183 and the answers above.
4. **The flag**, by the bank data's own date (`app.bank.dates()`), not the time of the check: a check can bring old data.

Quick logs with an amount, and the reminder at home (decision 185), come with step 11 of the build order; the reminder needs the Android app.

## Check

- Tests: counted once before, during and after pairing, pending then posted; two purchases at one merchant on one day; one charge never pairs with two purchases; two phones pairing at once; old bank data raises no flag; an edited or deleted purchase; a purchase the bank sent before it was typed.
- Touched screens beside the prototype, 320 to 430px, under 1250px, light and dark.
