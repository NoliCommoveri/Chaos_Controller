# S07d: Businesses and locations, prototype and app together

**One session. Do not split it** (decision 194, Jen, Dec 23). Jen has set the size: the rule in `CLAUDE.md` about splitting anything over 120k tokens doesn't apply here. Don't propose a split, don't stop after the prototype, and don't leave the app for later. If the conversation gets long, commit, push and carry on from the list below.

**Goal.** Every prototype screen that names a business or a location reads it from one list, and Home has a place to be entered. In the app, adults keep that list, each bank charge links to a business, and Eating Out names one. About 120–240k tokens. Every question is answered. No migration: kinds are listed in `worker/src/rules.js`, not the database.

**Read.** `docs/plan/13-businesses-and-locations.md`, `docs/plan/03-money.md` ("Transactions"), decisions 121, 123, 160, 163, 184, 186–194. Prototype: `js/data.js`, `data-phone.js`, `records.js`, `js/pages/` retailers, places, providers, bills, accounts, promotions, dinner, transactions, waste, jobs. App: `public/js/core/transactions.js` (`settle`), `categorize.js`, `keep.js`, `dinner.js`, `public/js/pages/categories.js`.

## Build, in order

The list, its form and a charge's details are written once in `public/js/shared/`, for both.

**Prototype**

1. **Sample data**: one `businesses` list and one `locations` list; every other record keeps only an id. Names, descriptors, addresses and marks written twice go.
2. **The list and its form**, from a Businesses tile on Money (decision 191), and Add Business on an unlinked charge (decision 192). Linked charges show the business's name (decision 190). Providers and Retailer Totals show their part of the list and open the same form, filled in with what they came from.
3. **Forms that name a business** pick from the list: bill, subscription, lender, promotion, employer, transaction, Eating Out.
4. **Locations**: Places' Saved Places lists them, Home first; its form has Use Current Location.
5. **Archive and delete**: linked items get a replacement, which is also how two duplicates become one.

**App**

6. **Server rules**: `business`, `location` and `locationVisit` in place of `merchant`, `provider`, `place` and `placeVisit`, none of which has a record yet.
7. **The list**: the tile, add, change, archive, delete, restore, backup. The form has only what works now; provider, retailer and waste settings come with their screens, and locations with trip logging (build step 11).
8. **Kids can see**: turning it changes the record's key, so it moves with its history (`store.move`).
9. **Linking**, in `settle()`: a charge takes the business whose descriptor its line contains, the longest when several fit. A changed descriptor links earlier charges again. Add Business on an unlinked charge.
10. **Category**: an adult's pick on the charge, then the business's, read from the business and not copied; then similar wording, then the clear ones.
11. **Eating Out** links; earlier nights match by name; an adult adds a typed place from its night (decision 193).

## Check

- Prototype: a test that no sample record other than a business holds a business's name, descriptors or phone, and none but a location holds an address. What each kid's phone shows is the same before and after.
- App tests: WAL-MART, WALMART.COM and WM SUPERCENTER; one descriptor inside another; pending to posted keeps its business; two phones adding the same one; a renamed one shows everywhere; Kids can see off keeps the name from a kid's phone; delete with a replacement; restore; backup.
- App beside prototype on the same data, 320 to 430px, under 1250px, light and dark.
