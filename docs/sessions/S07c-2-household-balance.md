# S07c-2: Household Balance and the category list

**Goal.** Home shows Household Balance to adults and a kid's own card to a kid; adults keep the list of categories. Size M. No migration. After S07c.

**Read.** `docs/plan/03-money.md` ("Accounts, owners and balances"), decisions 49, 50, 66, 122, 148. Prototype: `js/pages/home.js`, `js/view.js` (`household`).

## Ask Jen first

1. Where do adults add, rename and archive categories? Decision 122 says they keep the list, and the prototype has no screen for it. Prototype first, then the app.

**Steps 1 to 3 are built** (`docs/log/S07c-2.md`); step 4 waits on question 1.

## Build, in order

1. **Household Balance** on an adult's Home, opening Accounts: checking accounts owned only by adults, posted plus pending. The month's change and the line for the past 30 days are worked back from today's balance through the transactions, not stored.
2. **A kid's card** in the same place: their picture, name and what's in the accounts listed under them first.
3. **Home's Accounts tile.** The other tiles, Upcoming, and Money's Bills due this month come with their screens.
4. **The category list's screen** (question 1), with Archive, Delete and Restore. A category in use can only be archived; transactions keep its name.

## Check

- Tests: a kid's account, savings, cards and an archived account never count; the month's change against known transactions, down as well as up; an account added this week; no checking account at all; a kid's phone holds no household figure.
- Touched screens beside the prototype, 320 to 430px, under 1250px, light and dark.
