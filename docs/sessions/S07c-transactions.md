# S07c: transactions

**Goal.** Every transaction on screen: the Transactions screen, an account's own in its pop-up, categories, and transactions typed in by adults and kids. Size L. No migration. Household Balance and the category list's own screen are S07c-2.

**Read.** `docs/plan/03-money.md` ("Accounts, owners and balances", "Transactions"), `docs/plan/10-write-rules-and-history.md` ("Kids' money key", "Archiving and deleting"), decisions 46, 103, 122, 132, 140, 148–151. Prototype: `js/pages/transactions.js`, `js/pages/accounts.js`, `js/records.js` (`cash`). Lifehack: `public/js/core/moves.js`.

## Ask Jen first

1. What category does a new bank charge start with? The list of merchants that would decide it comes with bills. The prototype's list has Other and no Fees & Interest; decision 122 has Fees & Interest and no Other.
2. Money sent from an adult's account to a kid's (allowance): a transfer on both, or spending for the adult and income for the kid? The prototype shows Allowance as income on the kid's side and has no adult's side.

## Build, in order

1. **Shared markup.** The list, detail and form move from the prototype to `public/js/shared/views-transactions.js`, so both draw the same thing. The prototype's tests stay green.
2. **Categories.** The starting list is saved once by an adult's phone under the kids' money key, each with an id made from its name, so two phones save one list. Each has its group (income, spending, transfer, fees and interest) and icon.
3. **Bank transactions.** Their category is saved with them when they first arrive (question 1); those already saved get theirs once. Income, Spending or Transfer follows the category's group; with no answer there, money in is Income and money out is Spending.
   - A category an adult picked is never overwritten by the bank's next answer, and carries over when a pending charge posts under a new number. Today the pending record is removed, and its category would go with it.
   - They are titled by the bank's charge line until merchants are built. Only the category can be changed, as in the prototype.
4. **Transfers between the family's own accounts** are paired with Lifehack's `moves.js`, copied with its drift test. The link is stored on the money-out side. Cards and ATM withdrawals are left out, as there.
5. **Typed transactions.** + on Transactions: adults on any account but loans and retirement, a kid on accounts they own. The pencil changes one; a kid only those a kid typed.
6. **A cash account's balance** becomes the balance typed for it plus its active typed transactions, worked out on each phone. The prototype changes the account itself, which a kid's phone may not do. Typing a new balance on the account form sets the total to what was typed.
7. **Archive, Delete, Undo, Restore** for typed transactions, added to `keep.js`; on a kid's phone the button is Remove, which archives. Archived & Deleted lists them. An archived account's transactions stay in the list and still name it.
8. **On screen.** Transactions, its tile on Money with the count, and the transactions in an account's pop-up (none on loans and retirement).

## Check

- Tests: a category kept through posting, a new connection and both phones saving at once; a kid's cash entry moves the balance on every phone; two cash entries added offline on two phones both count; a balance typed after entries; a kid refused on a bank entry, an adult's entry and a sibling's account; a kid's phone never holds an adult's transaction; undo of each.
- Speed: opening the app and searching with 5,000 transactions. Every load opens each locked transaction, more than once; keep the opened ones in memory until the phone locks if it's slow.
- In a browser with both adults' phones and a kid's; touched screens beside the prototype on the same data, 320 to 430px, under 1250px, light and dark.

## Not in this session

Matched to, and Online or In Store (both need merchants, bills or quick logs); splitting an ATM withdrawal across envelopes in one step (typed as separate transactions for now); change history on screen.
