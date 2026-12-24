# Keys, records and phones

The key design from session S05: members and roles, the keys and who holds them, how each record is locked, adding and removing phones, unlocking, and the recovery code. Who may change what, how the Worker knows a record's owner, and change history are in `10-write-rules-and-history.md`. Which key locks each table is the Key column of `02-data-model.md`; the reasons are in `01-architecture.md`.

Built from Lifehack's `crypto.js`, `keyring.js`, `unlock.js`, `store.js`, `merge.js`, `hlc.js` and its Worker's sync, pairing and re-key code (read only, Dec 19, 2026). Where this design differs from Lifehack, it says so.

## Members, roles and phones

- **Members** are the six people. Each has a role: **adult** or **kid**. The 4- and 5-year-olds are kid members with no phone for now (decision 23).
- The member's name, color, birthday and the rest stay in their locked record in the people list (family key), which also holds extended family and friends, marked as outside the household (decision 117).
- **The server keeps a plain roster:** for each member, a random member number and the role, nothing else. No names. This is what lets the Worker check writes (decision 43).
- **Every phone belongs to one member** and takes that member's role. A member can have more than one phone or browser (a phone and a laptop's Chrome, for example).
- Each phone has its own key pair made on the phone, the private half unreadable even by the app's own code (Lifehack's device keys). The server keeps the public half, the phone's member number and a sign-in token, stored only as a hash.

## The keys

| Key | Locks | Held by |
| --- | --- | --- |
| Family key | Family-key tables | Every phone |
| Kids' money key | Kids'-money tables and records | Every phone |
| Money key | Money-key tables and records | Adult phones |
| Drop box (a key pair) | SimpleFIN snapshots from the Worker | Public half: the server and every phone. Private half: adult phones |
| Recovery code | Opens all of the above | The paper, kept somewhere safe |

- **Each key has a number.** Key 1 is made at setup; each re-key makes the next one. Every record says which key and which number locked it, so records saved before a re-key still open (Lifehack's numbered keys).
- **The key chain** (Lifehack's `keyring.js`), one chain per key: each new key locks the one before it, so a phone holding the newest key opens every older one, and a removed phone, holding only older keys, can't go forward. A phone checks that a new key leads back to the one it already has, so the server can't slip in a key of its own.
- **How a phone gets its keys:** an adult's phone locks each key the new phone should hold with that phone's public key; the server stores these locked copies, one per phone per key number, and can't open them (Lifehack's `wrapForDevice`).
- **The drop box's private half** is kept locked with the money key, so whoever holds the money key holds it too, and a new adult phone gets it with no extra step. A new drop box pair is made whenever the money key is re-keyed.
- **Differs from Lifehack:** Lifehack seals each SimpleFIN snapshot once per phone of hers. Here the Worker seals it once, with the drop box, so a phone added later can read the latest one and the Worker doesn't need to know which phones are adults'.

## How a record is locked

Every record is one locked body plus a few plain fields the server needs.

- **Plain (the server sees):** the record's id; its kind (the table: bill, event, profile answer); which key and key number locked it; its owners' member numbers, where the table has owners; the member number of whoever last changed it; and the edit stamp (Lifehack's `hlc.js`). Owners and who-changed-it are member numbers, never names.
- **Locked (the server can't read):** everything else: names, amounts, dates, notes, answers.
- **Bound into the lock:** the id, kind, owners and key are sealed into each record's lock (as Lifehack seals the id), so moving a record to another kind, owner or key breaks it, and every phone refuses to open it.
- **Differs from Lifehack:** Lifehack's server sees only the id. The kind, owners and who-changed-it are new, and are what decision 43 accepts: the server could count records of each kind per member number, and see when they change, but never what they say.
- **Phones get only what they can open.** The Worker sends a kid's phone only family-key and kids'-money-key records, never money-key ones, not even locked.

### When a record changes keys

A record changes keys when its **Kids can see** switch changes, or when a kid is added to or taken off an account's owners (`01-architecture.md`). The server allows it for the kinds locked by owner, and for businesses and locations.

- Only an adult's phone does it: it opens the record and every earlier version in its history, locks each one with the other key, and sends them, in parts if there are many. The Worker sets them aside until the last one is in, then swaps them all at once or not at all.
- **Moving to the money key:** kids' phones are told the record is gone for them and drop their copy, history included. A kid who already saw it may remember it; the app can't take that back.
- **Moving to the kids' money key:** kids see the record and its whole history, including the time it was adults-only (decision 28: history moves with the record).
- A transaction follows its account: changing an account's owners re-locks its transactions too, in the same swap, so a kid's phone never sees an account without its transactions. One that another phone saved meanwhile under the old key follows at the next sync of an adult's phone.
- If anything in it changed while it was being sent, the phone starts again from the newest. Parts never finished are cleared after a day.
- A change waiting on the other adult's phone goes onto the moved record; if it changed the owners too, the move's owners stay.
- It needs a connection. Adding a kid to an adult's account asks first (decision 159).

## Setting up the family

Done once, on the first adult's phone. `/ops` gives a setup code, good for an hour, so only whoever holds the `/ops` password can set up the family. The phone makes the keys and the recovery code and becomes that adult's phone; then the other members are added.

## Unlocking a phone

Lifehack's unlock, unchanged: a PIN of the person's choosing, and fingerprint where the phone offers it, open that phone's keys. The keys never sit on the phone unlocked. Wrong PINs wait longer after five tries; after ten, only the fingerprint or the recovery code. Kids' phones work the same way. The waits are 1 minute after the fifth wrong PIN, doubling each time.

- **On the phone**, a key made there (the phone key) locks the family's keys; the PIN, the fingerprint and staying open each lock the phone key. Records stay locked as the server has them and are opened to be shown. The one readable thing is what the lock screen shows, this person's name and color.

- **A forgotten PIN** with no fingerprint: an adult types the recovery code and sets a new PIN; a kid's phone is removed and added again by an adult. The data comes back from the server. The words behind the recovery code's ⓘ and on a kid's Forgot PIN are Jen's (decision 144).
- **Staying open** for a while after leaving the app, and **Lock now**, carry over from Lifehack. Lock after: 5 minutes, 30 minutes, 1 hour (to start), 4 hours, or the end of the day by the phone's clock.

## Adding a phone

Either adult adds any phone, alone; the other adult sees a notice that it was added (decision 44).

1. On an adult's phone, tap **Add a phone** in Settings; on the new phone, open the app and tap to join. Joining works only for the ten minutes after an adult's tap, so nobody can ask at any other time.
2. Both phones show the same 6 digits, worked out from the new phone's public key, so a swapped key would show different digits (Lifehack's `pairingCode`).
3. The adult checks the digits, picks **whose phone** it is, and taps Yes.
4. The adult's phone locks the right keys for it: a kid's phone gets the family key and the kids' money key; an adult's phone gets all three keys (and with them the drop box).
5. The new phone sets its PIN and fingerprint and pulls the family's data.

There is no waiting period (decision 139): an adult has both phones in hand and checks the digits, so the new phone gets its keys at once.

## Removing a phone

Either adult removes any phone except the one in their hand, alone; the other adult sees a notice (decision 44). Used for a lost, broken, sold or handed-down phone.

- **Removing a kid's phone** re-keys the family key and the kids' money key. **Removing an adult's phone** re-keys all three and makes a new drop box pair.
- The adult's phone makes the new keys, locks them for every phone that stays and for the recovery code, adds the chain links, and the Worker switches over in one batch (Lifehack's `rekey`). If a phone was added meanwhile, it stops and tries again.
- **New keys go forward only.** Records already saved stay under the keys they had, which the removed phone already held; everything saved afterwards uses the new keys. Nothing is re-locked, so removing a phone is quick.
- The server signs the removed phone out and deletes its locked copies of the keys. If the phone reaches the server again, locked or open, the app erases everything it had stored and says "This phone was removed". A phone that never comes back online keeps what it had up to then; that can't be helped.
- Moving a phone to a different person (a handed-down phone) is remove, then add.

## Changing a role

An adult changes a person's Role on the form the pencil opens in Family Members; nothing changes on its own at a birthday (decision 129). Nobody changes their own.

- **Kid to adult:** the Worker updates the roster, and the adult's phone locks the money key for each of that person's phones, as when an adult phone is added. Their phone then fetches every money-key record, and with them the history.
- **Adult to kid:** only once their phones are removed, which re-keys everything they held; then a phone can be added again as a kid's.
- **What they own changes keys.** An account, its transactions and app usage are locked by whether an owner is a kid, so they must move to the other key, with their history, in the same step ("When a record changes keys"). Making an adult a kid lists the accounts the kids will see.

## The recovery code

Shown once at setup, printed or written down (decision 38). Until **Printed or written down** is tapped, the phone keeps it locked and shows it again if the app is closed. Lifehack's recovery sheet, unchanged in form: 52 letters and numbers in groups of four, with a QR code, and no letters that are easy to misread.

- **What it does:** typed or scanned into a new phone, it opens every key, so the family's data comes back even if both adult phones are lost. Anyone holding it can read everything.
- **It stays the same when keys change.** From the code come three separate things: the key that opens the server's locked copy of every key; a lookup tag the server keeps only as a hash, to find the family; and a lock-only key whose public half any adult phone holds, so after a re-key the phone can lock the new keys for the code without the paper (Lifehack's sheet lock).
- **Restoring:** on a new phone, choose **Use recovery code**, type or scan it, and pick which adult the phone belongs to. It joins as an adult phone. Then remove the lost phones from it, which re-keys everything.
- **A new code:** either adult, any time, in Settings. It shows the new code once, and the old one stops working at once (decision 47).
- Kids' phones never show or use the code.

## What the server sees

- Who: member numbers and roles, which member each phone belongs to, when each phone last synced.
- What kind: each record's kind, owners' member numbers, key, size, and when and by which member number it last changed.
- Never: names, amounts, dates inside records, notes, answers, or any key it could use. The one readable feed is SimpleFIN on arrival, sealed at once with the drop box (`01-architecture.md`).
