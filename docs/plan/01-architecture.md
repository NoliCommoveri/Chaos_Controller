# Architecture

The app reuses Lifehack's foundation, runs inside a native Android shell, and locks data with three keys and an adult drop box. The key design has to be settled before any sync code, because changing it later means re-encrypting everything.

## What carries over from Lifehack

From the reuse map in *Household app: what to reuse from Lifehack* (repo nolicommoveri/lifehack, as of Dec 18, 2026; read only):

- **Copy almost unchanged:** hosting (Cloudflare static site, one Worker, D1), self-applying migrations and the `/ops` page, encrypted local storage (`store.js`, `crypto.js`), sync and merge (`hlc.js`, `merge.js`), install and offline use, health alerts, dates and repeat rules (`dates.js`, `recurrence.js`), the test fakes, and the prototype-first method.
- **Adapt:** sign-in and unlock (roles), keyring (more than one key), SimpleFIN (one family connection holding both adults' banks), bank linking (owners), pay and work schedules (per job), calendar items (per person, tentative status), contacts (base for providers), people (the members list), activity list (both adults), expenses and saved charges (base for quick logs), reminders (Lifehack's web push while everyone uses Chrome; once the Android shell arrives, scheduled on the phone as Android notifications, since web push doesn't work inside the shell; no Firebase setup needed for date-based reminders).
- **Copy if useful:** bills and cards, check register, cash envelopes, which-card helper, PTO, photos and files in R2.

## App shape: Android shell around the web app

**Recommendation:** wrap the web app in a Capacitor Android shell and add native plugins for call log, geofences and usage stats. The Lifehack JavaScript, including crypto, stays in one language, and kids' phones run the same app without the extra permissions.

- Option within it: have the shell load pages from the Cloudflare site, so screen and logic changes deploy on merge, and a new install file is needed only when a native plugin changes. Offline use then depends on the service worker inside Android's WebView, which needs testing.
- Alternative: a separate small companion app. It would need the crypto and sync code rewritten in Kotlin, so two copies of the most sensitive code.
- Alternative: fully native rewrite. Throws away most of the reuse.
- Revisit if a feature needs heavy, constant background work that plugins handle poorly.
- **When:** the shell is built just before quick logs and place arrivals (build step 10). Until then everyone uses the web app in Chrome, added to the home screen (Jen, Dec 19).

With no command line:

- GitHub builds the signed Android install file on merge; each phone downloads it and taps Install.
- The older kids' phones are Android, supervised with Family Link (Jen, Dec 19). Installing from GitHub needs the **Apps from unknown sources** switch for that phone in the parent's Family Link app; the exact click path goes in `docs/setup.md` once tested.
- The signing key is made once by a GitHub Action, saved as a GitHub secret, and offered to Jen as a passphrase-locked file to download and keep somewhere safe, since GitHub secrets can't be read back. Losing it means uninstalling and reinstalling to update; data comes back from sync.
- Google requires apps on certified Android phones to be registered by a verified developer. It took effect Sept 30, 2026 in four countries; the US is scheduled for 2027 or later ([Google](https://support.google.com/android-developer-console/answer/16561738)). **Recommendation:** register a limited-distribution account before the US rollout so updates don't start failing.

## Hosting

- One Cloudflare Worker named `chaos` serves the app, the API and `/ops`, at `chaos.immotus.app` (Jen, Dec 22). Fingerprint unlock is tied to that address, so it never changes once phones are set up, and the `workers.dev` address is off.
- The account is on Workers Paid, $5 a month (Jen, Dec 22). Each month includes 10 million requests, 25 billion D1 rows read, 50 million rows written and 5 GB of D1 storage ([Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/)). The app stays within that; anything beyond needs Jen's yes, in numbers.
- The prototype is online at `/prototype/` with no sign-in, names and ages included (Jen, Dec 22). Search engines are told not to list the site.
- Only `main` is deployed, with no preview addresses, since a preview would use the live database.

## Keys: who can read what

Four kinds of keys. Each table has one, except where a record's key follows the record (marked below):

- **Family key:** calendar, activities, dinner plans, chores, profiles, family contacts, the family-visible part of quick logs, kids' screen time and app categories. Every phone, kids included. Kids see their own and their siblings' screen time with full history (Jen, Dec 18).
- **Kids' money key:** the kids' own accounts and their transactions, and bills and subscriptions marked as visible to kids, parents' included, payday dates (no amounts), and daily spending totals for the family's regular retailers. Every phone, kids included. Kids see their own and their siblings' money, as part of learning to run a household (Jen, Dec 18). One shared key rather than one per kid, since every kid sees every kid's money.
- **Money key:** the adults' accounts and their transactions, bills and subscriptions not marked as visible to kids, jobs and pay, provider details, call logs, adults' screen time, waste-view data. Both adults' phones only, and both adults see everything. Kids never see an adult account's balance (Jen, Dec 18).
- **Adult drop box (a key pair):** any phone or the Worker can lock a record with the public half; only adult phones hold the private half to open it. The Worker uses it for SimpleFIN snapshots.

Keys decide who can read a table; the Worker's write rules decide who can change it.

**Where a record's key follows the record:** an account and its transactions use the kids' money key when a kid is among its owners, otherwise the money key. A bill or subscription uses the kids' money key when its **Kids can see** switch is on. The switch is on by default for a new one; adults turn it off for private bills such as gifts or surprises (Jen, Dec 18). Screen time uses the family key for a kid's phone and the money key for an adult's (Jen, Dec 19). Changing that mark, or an account's owners, re-locks the record and its history under the other key.

**Written by an adult's phone:** kids' accounts and transactions that come from SimpleFIN, paydays and retailer totals arrive under the drop box or come from money-key records, so an adult's phone writes them under the kids' money key. Kids' screens show them after an adult's phone next opens the app.

The 4- and 5-year-olds have no login for now; others log for them. A login added later is one more device holding the family keys (Jen, Dec 18).

**Recovery code** (Jen, Dec 19): shown once at setup, to be printed or written down and kept somewhere safe. Typed into a new phone, it unlocks every key, so the family's data comes back even if both adult phones are lost at once. Anyone holding the code can read everything. The code stays the same when keys change: the server keeps a copy of the keys locked with it, re-locked after each re-key.

Removing a kid's phone re-keys the family key and the kids' money key. Removing or replacing an adult's phone re-keys all three keys and the drop box.

Members and roles, how each record is locked, unlocking, adding and removing phones, and the recovery code in detail: `09-keys-and-phones.md`.

## Who can write what

Keys only control reading. Any phone holding the family key could edit or delete any family record, and the 11- and 12-year-olds' phones would hold it, so the Worker checks every change against write rules before accepting it.

- The server sees who, not what: each record's kind, its owners' member numbers, who last changed it and each phone's role (adult or kid), never names or contents. Signed records were not chosen (Jen, Dec 19).
- Adults can change everything. A kid's phone may do only what the write rules list, for example add activity entries, mark their own chores done, add calendar items and dinners, answer their own profile questions and suggest changes to bills and subscriptions they can see.
- The rules, how the Worker knows a record's owner, and change history: `10-write-rules-and-history.md`.

## What the server sees

Records you type are encrypted on the phone, so the server can't read them. One feed is different: the Worker fetches SimpleFIN data in readable form. **Recommendation:** the Worker locks each snapshot with the drop-box public key on arrival and keeps no readable copy. This narrows the exposure to the moment of arrival; it doesn't remove it.

## Alexa (later module)

Voice logging only (Jen, Dec 20): "Alexa, tell Chaos Controller Lyra did 45 minutes of math", "we played a board game", "log Taco Bell".

- A custom Alexa skill in Amazon's developer console, kept in development so it works only on Echo devices on the family's Amazon account, with no store review. Set up by clicking; the steps go in `docs/setup.md` when built.
- The skill calls the Worker, which locks each spoken entry with the drop box at once, as with SimpleFIN, and keeps no readable copy. An adult's phone opens it next time the app opens and saves it as a log under the family key.
- Nothing is read back: Alexa only confirms what it heard. Amazon hears the words spoken; the server stores none of them readable.
- Free: Amazon charges nothing for a private skill, and the Worker calls fit what the plan includes.

## History, archiving and shared code

- **Archive, don't delete:** closed accounts, cancelled subscriptions, former jobs and expired policies become inactive and keep their history. Only a hand-entered record nothing points at can be deleted (`10-write-rules-and-history.md`, "Archiving and deleting").
- **Change history: every money record** (Jen, Dec 19). Every table under the money key or the kids' money key keeps a change log from the first sync, so old values stay visible ("this bill was $89, now $104"), and the log moves with a record when it changes keys. Family-key tables keep only the latest version under the newer-edit-wins merge; records that need history there (chore completions, profile answers) already save each entry as its own record.
- **Shared code:** Lifehack, this app and Our Happy Home would each carry a copy of the crypto and sync files, so a fix in one won't reach the others. **Recommendation:** copy for now, with a drift test per copied file, and revisit a shared core repo once a second app ships.

## Dates

- Which day it is comes from the phone's own clock and time zone, never UTC, so tomorrow doesn't become today in the evening. Dates are stored and compared as the local calendar date (Jen, Dec 19).
