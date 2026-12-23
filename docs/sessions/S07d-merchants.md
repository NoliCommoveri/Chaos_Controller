# S07d: Merchants

**Goal.** Adults keep the family's list of merchants, and each bank charge links to one by its charge descriptors. S07d-2 needs it to pair purchases; retailer totals, quick logs and Waste View use the same list later. Size L. After S07c-3. No migration: the server already takes the `merchant` kind.

**Read.** `docs/plan/03-money.md` ("Transactions", and the retailer lines on charge descriptors), `docs/plan/02-data-model.md` (merchants), decisions 121, 160, 163, 184. Code: `public/js/core/transactions.js` (`settle`), `categorize.js`, `keep.js`, `public/js/pages/categories.js`. Prototype: `js/pages/transactions.js`, `retailers.js`, `places.js`.

## Ask first

The questions under "Merchants" in `docs/plan/08-open-questions.md`. Building waits for the answers.

## Today

- The app has no merchants; a bank charge shows the bank's wording.
- The prototype has no merchant list. Retailer Totals and Places each keep their own names and charge descriptors, so the same store is entered twice.

## Build, in order

1. **Prototype**: the merchant list and form; Retailer Totals and Places name a merchant from it instead of holding their own.
2. **The list in the app**: add, change, archive, delete, restore, backup. Only what works now is on the form: retailer totals and waste groups come with their screens.
3. **Kids can see**: turning it changes the record's key, so it moves with its history (`store.move`). A kid's phone that can't read a merchant shows the bank's wording.
4. **Linking**, in `settle()`: a charge takes the merchant whose descriptor its line contains, the longest when several fit. A changed descriptor links earlier charges again.
5. **Category**: an adult's pick on the charge, then the merchant's, then similar wording, then the clear ones.

## Check

- Tests: WAL-MART, WALMART.COM and WM SUPERCENTER; one descriptor inside another; pending to posted keeps its merchant; two phones adding the same merchant; Kids can see off keeps the name from a kid's phone; archive, delete with charges linked, restore, backup.
- Touched screens beside the prototype, 320 to 430px, under 1250px, light and dark.
