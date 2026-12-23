# Open questions

Answers go in `decisions.md` and the plan file they belong to, and leave this list. The architecture questions are all answered; these can wait for the prototype.

## Concept image vs. plan

Where `docs/design/concept.png` shows something the plan doesn't, or the opposite: none open.

## Prototype stage

- [ ] Which quick logs come first (phone features, S04)?

## Businesses (S07d, before building)

One at a time, recommended answer first.

- [ ] What a charge linked to a business is called in the lists. The business's name, with the bank's wording in its details; or the bank's wording as now, with the business in its details (long, coded names stay in the lists).
- [ ] Where the list opens. A Businesses tile on Money, adults only; or a button on Transactions beside Categories and + (three buttons beside the title at 320px).
- [ ] How a business gets its charge descriptors. From a charge: its details offer Add Business with the name and descriptor filled in to correct, and the list's + works too; or typed in the list only (each bank's wording has to be looked up and copied).
- [ ] When a kid types an Eating Out place that isn't on the list. It shows on the night as typed, and an adult adds it to the list from there; or it joins the list right away (kids then add to a list adults keep).

## Logged purchases (S07d-3, before building)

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
- [ ] Work as a tracked location (Jen, Dec 19), and what beyond the trip reminder Home is used for: what is tracked there and who sees it.

## Editing, archiving and deleting (for Jen)

