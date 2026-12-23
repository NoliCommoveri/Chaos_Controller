# S07d-2: Businesses in the app

**Goal.** Adults keep the list of businesses, each bank charge links to one by its charge descriptors, and Eating Out names one. Size L. After S07d. No migration: kinds are listed in `worker/src/rules.js`, not the database.

**Read.** `docs/plan/13-businesses-and-locations.md`, `docs/plan/03-money.md` ("Transactions"), decisions 160, 163, 184, 186–193. Code: `public/js/core/transactions.js` (`settle`), `categorize.js`, `keep.js`, `dinner.js`, `public/js/pages/categories.js`.

## Build, in order

1. **Server rules**: `business`, `location` and `locationVisit` in place of `merchant`, `provider`, `place` and `placeVisit`, none of which has a record yet.
2. **The list**: add, change, archive, delete, restore, backup. The form has only what works now; provider, retailer and waste settings come with their screens.
3. **Kids can see**: turning it changes the record's key, so it moves with its history (`store.move`).
4. **Linking**, in `settle()`: a charge takes the business whose descriptor its line contains, the longest when several fit. A changed descriptor links earlier charges again.
5. **Category**: an adult's pick on the charge, then the business's, read from the business and not copied; then similar wording, then the clear ones.
6. **Eating Out** links; earlier nights match by name; an adult adds a typed place from its night (decision 193).

## Check

- Tests: WAL-MART, WALMART.COM and WM SUPERCENTER; one descriptor inside another; pending to posted keeps its business; two phones adding the same one; a renamed one shows everywhere; Kids can see off keeps the name from a kid's phone; delete with a replacement; restore; backup.
- Touched screens beside the prototype, 320 to 430px, under 1250px, light and dark.
