# S07b-2: moving an account between an adult and a kid

**Goal.** Changing an account's owners from adults only to a kid, or back, moves the account, its transactions and all their history to the other key; so does changing the role of someone who owns accounts. Size L. Uses migration 0004.

**Read.** `docs/plan/09-keys-and-phones.md` ("When a record changes keys", "Changing a role"), `docs/plan/10-write-rules-and-history.md` ("Change history on every money record").

## Ask Jen first

1. Adding a kid to an adult's account shows all four kids its whole past: every transaction, balance and earlier change. Does the form ask to confirm first, and in what words?

## Build, in order

1. **Server.** An adult's phone uploads the re-locked records and history in parts, set aside where no phone sees them; one last step swaps them all, with the role change if there is one, or none. It is refused whole if any of them changed meanwhile, and the phone starts again. Parts never finished are cleared after a day.
2. **Migration 0004** (adds only): the table for the parts, and a mark on a record that left the kids' key.
3. **Kids' phones** are told a marked record is gone and drop it. Today they are sent nothing about a record that moves to the money key, so they would keep their copy.
4. **The other adult's phone.** A change waiting there for a record that has moved is locked again with its new key and sent. Today the server refuses it (`other_key`) and it stays unsent.
5. **Strays.** A bank transaction another phone saved under the old key during the move is moved to its account's key at the next sync.
6. **On screen.** The account form and Role stop saying it isn't available; Used By offers every owner.

## Check

- Both directions with more transactions than fit in one upload; history opens afterwards on each phone that should have it, and on no kid's phone that shouldn't.
- Stopped partway: nothing has changed. Both adults changing the same account at once. A role change, both ways, for someone with accounts.
