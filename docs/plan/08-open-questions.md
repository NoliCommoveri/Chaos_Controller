# Open questions

Answers go in `decisions.md` and the plan file they belong to, and leave this list. The architecture questions are all answered; these can wait for the prototype.

## Concept image vs. plan

Where `docs/design/concept.png` shows something the plan doesn't, or the opposite: none open.

## Prototype stage

- [ ] Which quick logs come first (phone features, S04)?

## Merchants (S07d, before building)

One at a time, recommended answer first. The first decides the shape of the rest; what it touches is in `docs/sessions/S07d-merchants.md`.

- [ ] One list of businesses, or two. One list for every business the family shops at, eats at, pays or calls, with Providers and Retailer Totals as views of it (replaces the separate merchants and providers tables of decisions 121 and 123; S07d grows and may split); or merchants and providers kept apart, with a provider naming its merchant (a business in both is entered and edited twice).
- [ ] What counts as Dining Out. Every charge in the Dining category, so each merchant's Dining Out setting goes (changes decision 121) and Convenience Runs stays a setting; or the merchant's setting as planned (a charge can be Dining in Transactions and missing from Dining Out).
- [ ] Eating Out's Place. Picks from the list, or takes a new name typed in, kids included; or stays typed only (Taco Bell on a night never connects to Taco Bell's charges).
- [ ] Whether a job's employer comes from the list, so pay deposits are found by its charge descriptors; or stays typed on the job.
- [ ] What a charge linked to a merchant is called in the lists. The merchant's name, with the bank's wording in its details; or the bank's wording as now, with the merchant in its details (long, coded names stay in the lists).
- [ ] Where the merchant list opens. A Merchants tile on Money, adults only; or a button on Transactions beside Categories and + (three buttons beside the title at 320px).
- [ ] How a merchant gets its charge descriptors. From a charge: its details offer Add Merchant with the name and descriptor filled in to correct, and the list's + works too; or typed in the list only (each bank's wording has to be looked up and copied).

## Logged purchases (S07d-2, before building)

One at a time, recommended answer first.

- [ ] The bank's charge is dated after the day logged, as when a bank sends no pending charges. Flag on decision 183's schedule but keep looking 3 more days, clearing the flag if it arrives (early flags from slower banks); same day only (false flags, and the purchase counted twice until fixed by hand); or no flag until 3 days have passed (a missing charge is noticed later).
- [ ] Charges more than $1 off: restaurant tips and gas holds.
- [ ] A match is made by itself, with a way to undo it, or waits for a Yes, as quick-log matches do in To Review.
- [ ] Where a flag shows, and what can be done from it.
- [ ] Whether a kid's own typed purchase on their bank account counts and pairs the same way, or stays as now, in the list without changing the balance.

## Later

- [ ] Where adults enter the family's food rules ("Mild meals for Bo and Deja"): the prototype shows the warning on a night, but no screen adds a rule, so the app shows none yet.
- [ ] Photos for the family's own meals: the prototype's sample meals have photos; a meal someone adds shows the chef's hat.
- [ ] Icons for transactions, from a list made with Jen after she has used Transactions for a while (decision 164).
- [ ] A "currently" location for everyone, kids included (Jen, Dec 19): what it shows, who sees whose, and how it squares with geofences being adults-only (decision 34's plan, Jen Dec 18) and no location trail.
- [ ] Home and work as tracked places (Jen, Dec 19): what is tracked there and who sees it.

## Editing, archiving and deleting (for Jen)

