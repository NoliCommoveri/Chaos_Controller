# S07d: Businesses and locations, prototype

**Goal.** Every prototype screen that names a business or a location reads it from one list, and Home has a place to be entered. Size L. No app change, no migration. The app follows in S07d-2.

**Read.** `docs/plan/13-businesses-and-locations.md`, decisions 121, 123, 184, 186–193. Prototype: `js/data.js`, `data-phone.js`, `records.js`, `js/pages/` retailers, places, providers, bills, accounts, promotions, dinner, transactions, waste, jobs.

## Build, in order

1. **Sample data**: one `businesses` list and one `locations` list; every other record keeps only an id. Names, descriptors, addresses and marks written twice go.
2. **The list and its form**, from a Businesses tile on Money (decision 191), and Add Business on an unlinked charge (decision 192). Linked charges show the business's name (decision 190). Providers and Retailer Totals show their part of it and open the same form, filled in with what they came from.
3. **Forms that name a business** pick from the list: bill, subscription, lender, promotion, employer, transaction, Eating Out.
4. **Locations**: Places' Saved Places lists them, Home first; its form has Use Current Location.
5. **Archive and delete**: linked items get a replacement, which is also how two duplicates become one.

## Check

- A test that no sample record other than a business holds a business's name, descriptors or phone, and none but a location holds an address.
- Kids: what each kid's phone shows is the same before and after.
- Every touched screen looks as it did, except where the plan says otherwise; 320 to 430px, under 1250px, light and dark.
