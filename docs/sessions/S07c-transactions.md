# S07c: transactions

**Goal.** Every transaction on screen: the Transactions screen, an account's own in its pop-up, categories, and transactions typed in by adults and kids. Size L. No migration. Household Balance and the category list's own screen are S07c-2.

**Read.** `docs/plan/03-money.md` ("Accounts, owners and balances", "Transactions"), `docs/plan/10-write-rules-and-history.md` ("Kids' money key", "Archiving and deleting"), decisions 46, 103, 122, 132, 140, 148–151, 160, 161. Prototype: `js/pages/transactions.js`, `js/pages/accounts.js`, `js/records.js` (`cash`). Lifehack: `public/js/core/moves.js`.

## Ask Jen first

1. Money from a kid's account to an adult's: spending for the kid and income for the adult, the reverse of decision 161, or a transfer?

## Build, in order

1. **Shared markup.** The list, detail and form move from the prototype to `public/js/shared/views-transactions.js`, so both draw the same thing. The prototype's tests stay green.
2. **Categories.** The starting list is saved once by an adult's phone under the kids' money key, each with an id made from its name, so two phones save one list. Each has its group (income, spending, transfer, fees and interest) and icon.
3. **Bank transactions' categories** (decision 160), in `public/js/core/categorize.js`, new: plain functions, tested on their own. Saved with a transaction when it first arrives; those already saved get theirs once.
   - **Order:** what an adult picked for the most similar wording, then the clear ones by wording, then Other. Income, Spending or Transfer follows the category's group; under Other, money in is Income and money out is Spending.
   - **Similar wording:** drop what varies (store and reference numbers, dates, card digits, city and state, and prefixes such as POS, DEBIT, PENDING, SQ *, TST*), then compare the words left, allowing for cut-off and run-together ones ("WM SUPERC" and "WM SUPERCENTER"). Money in and money out never match each other. The closest above a set score wins, the newest pick on a tie; words many charges share ("PAYMENT", "ONLINE") don't count on their own.
   - **Pending to posted:** a posted charge under a new number is the pending one that went away when it's the same account and direction, within a few days, and either the amount is the same or the wording is similar with an amount that could have changed (a tip, a gas hold). Best match first, each used once; when two fit equally well and their categories differ, neither is taken. Its picked category carries over. Today the pending record is removed, and its category would go with it.
   - **Both wordings are remembered:** the posted record keeps its pending wording, so a pick matches the next charge while it's pending and once it posts.
   - A category an adult picked is marked as picked and never overwritten; one the app set may be set again when the wording changes on posting.
   - They are titled by the bank's charge line until merchants are built. Only the category can be changed, as in the prototype.
4. **Transfers between the family's own accounts** are paired with Lifehack's `moves.js`, copied with its drift test. The link is stored on the money-out side. Cards and ATM withdrawals are left out, as there. A pair from an adult's account to a kid's (any account with a kid among its owners) is not a transfer, whatever the bank's wording says (decision 161): the adult's side starts as Other, so it counts as Spending, and the kid's as Deposit, so it counts as Income. A category an adult picked stays.
5. **Typed transactions.** + on Transactions: adults on any account but loans and retirement, a kid on accounts they own. The pencil changes one; a kid only those a kid typed.
6. **A cash account's balance** becomes the balance typed for it plus its active typed transactions, worked out on each phone. The prototype changes the account itself, which a kid's phone may not do. Typing a new balance on the account form sets the total to what was typed.
7. **Archive, Delete, Undo, Restore** for typed transactions, added to `keep.js`; on a kid's phone the button is Remove, which archives. Archived & Deleted lists them. An archived account's transactions stay in the list and still name it.
8. **On screen.** Transactions, its tile on Money with the count, and the transactions in an account's pop-up (none on loans and retirement).

## Check

- Tests: categories against a list of real-looking charge lines, pending and posted, including pairs that must not match (AMAZON PRIME and AMAZON MKTPL, two gas stations, a refund and its charge); a picked category kept through posting with new wording, a new amount or both, two alike pending charges, a new connection and both phones saving at once; allowance worded as a transfer is Spending on the adult's side and Income on the kid's, whichever side arrives first; a kid's cash entry moves the balance on every phone; two cash entries added offline on two phones both count; a balance typed after entries; a kid refused on a bank entry, an adult's entry and a sibling's account; a kid's phone never holds an adult's transaction; undo of each.
- Speed: opening the app and searching with 5,000 transactions. Every load opens each locked transaction, more than once; keep the opened ones in memory until the phone locks if it's slow.
- In a browser with both adults' phones and a kid's; touched screens beside the prototype on the same data, 320 to 430px, under 1250px, light and dark.

## Not in this session

Matched to, and Online or In Store (both need merchants, bills or quick logs); splitting an ATM withdrawal across envelopes in one step (typed as separate transactions for now); change history on screen.
