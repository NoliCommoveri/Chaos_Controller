# S06b-3: edit, archive and delete everywhere (prototype)

**Goal.** Everything the family enters can be edited, archived and deleted (Jen, Dec 22; decision 148). Prototype first; each app screen gets the same controls when it is built. No migration.

**Size.** L, near the top of the range. Split at the marked point if it runs over.

**Branch.** The pencil on bills and subscriptions is on `claude/happy-shannon-551tqf` with S06b-2 (not merged as of Dec 22). If it still isn't merged, continue from that branch, not `main`.

## Ask Jen first, one at a time

1. **What happens when she archives something other active things use** (a checking account that pays three bills)? Asked Dec 22, not answered.
   - Recommended: list what uses it and pick a replacement, or archive those too. Past records don't change. Costs a step, only when something is linked.
   - Archive it and flag what's left ("needs an account"). Quicker, but loose ends stay until fixed.
   - Block it until everything is moved by hand. Simplest to build, most work for her.
2. **Does Delete apply to money records too?** Decision 148 says pretty much everything entered; `docs/plan/10-write-rules-and-history.md` and `01-architecture.md` say money records are archived, never deleted, and the Worker refuses the delete.
   - Recommended: yes for hand-entered records nothing else points at (a mistake or duplicate), with Undo; once something is linked to it or it has history, only Archive is offered. Costs a change to the Worker's rule.
   - Yes for everything. Costs lost history: past totals change.
   - No, Archive only for money. Costs keeping mistakes in the archived list.
3. **Where do deleted family records go?** The plan says a trash with undo; no screen exists and no length is set. Recommended: Undo on the toast plus a Recently Deleted list; ask how long it keeps them.

## What the plan already settles

- Archived means hidden from lists and totals, kept with its history; it still shows where an old record points at it (`docs/plan/12-records-and-conventions.md`, "Links between records").
- Links are ids stored on one side; the server can't check them, so the phone must find what points at a record before archiving or deleting it.
- Kids' phones never delete; what a kid removes is archived, and an adult can restore it. What a kid may change is the table in `docs/plan/10-write-rules-and-history.md`.
- Every destructive control has a restore beside it (`CLAUDE.md`, section 1).

## What exists

- `i-pencil` in `public/js/shared/icons.js`.
- `sheet(title, html, onBind, onEdit)` in `public/js/shared/sheets.js`: giving `onEdit` puts the pencil at the sheet's top left.
- The pattern to copy is `public/prototype/js/pages/bills.js`: `form(c, x)` (adds without `x`, edits with it), `readForm` (checks and errors), `edit(c, x)` (Save with Undo).
- No Archive, Delete, archived list or Restore anywhere. Remove phone is separate and stays as it is.

## Findings, screen by screen

Read from the prototype's code on Dec 22.

| Item | Page file | Now | Needs |
| --- | --- | --- | --- |
| Bills, subscriptions | `bills.js` | Add, pencil; Waste View can cancel a subscription with Undo | Archive, delete |
| Accounts | `accounts.js` | Add (saves nothing), view | All three |
| Transactions | `transactions.js` | View; online or in store can be changed | Category edit; add, edit, archive, delete for hand-typed ones such as cash |
| Retailers | `retailers.js` | Add (saves nothing), Kids can see switch | All three |
| Promotions, reward balances | `promotions.js` | Promotions: add, view. Rewards: view | All three; rewards also need Add |
| Spending limits | `waste.js` | View | Add and all three |
| Jobs, job sites, shift templates | `jobs.js` | Jobs and sites can be added; deposits, pay schedule and pay stub can be changed | All three; templates also need Add |
| Shifts | `shifts.js` | Add; tap to edit | Pencil, archive, delete |
| Calendar events | `calendar.js` | Add; only tentative plans can be confirmed, moved or dropped | An event pop-up (rows don't open), all three |
| Chores | `chores.js` | Add, tick done | All three |
| Meals | `dinner.js` | Add, pick for a night | A meal pop-up, all three |
| Planned dinners | `dinner.js` | Cook, helpers and meal can be changed | Clear the night |
| Activity log entries | `activities.js` | Add; recent entries are plain text | All three |
| Gift notes | `gifts.js` | Add, change status | Text edit, archive, delete |
| Profile answers | `profiles.js` | Add; tap to edit | Pencil, archive, delete |
| Providers, calls | `providers.js` | Providers: add, view. Calls: note typed once | All three for both |
| Places | `places.js` | Add and edit forms, but **Save changes nothing** | Working save, pencil, archive, delete |
| People | `settings.js` | Tap to edit | Pencil; archive and delete need a decision of their own: a person owns records and a phone, so ask Jen |
| Screen-time app category | `screen.js` | Tap to change | Pencil only |

Not entered by anyone, so edit and delete don't apply: bank transactions' amount and date, recorded screen time, change history.

## Links to handle

| Archiving or deleting | Active things that may use it |
| --- | --- |
| Account | Bills and subscriptions paid from it, a bill's card or loan account, job deposits, promotions, reward balances, usual account on a retailer |
| Provider | Bills, accounts (lender), policy details, calls, follow-ups |
| Retailer | Places, spending limits, quick logs |
| Job | Planned shifts, upcoming checks, deposits; its sites are used by shift templates and shifts |
| Meal | Planned dinners |
| Chore | This week's completions and allowance |
| Any item | Its reminders, waiting suggestions and attachments |

## Fix along the way

- Places says "Match words"; decision 113 made it the charge descriptor fields.

## Order

1. Jen's answers into `docs/plan/decisions.md` and `docs/plan/10-write-rules-and-history.md`; `01-architecture.md` too if money records can be deleted.
2. Shared pieces: Archive and Delete on the edit form, the "used by" step, Undo, the archived list with Restore.
3. Money screens. **(Split here if needed.)**
4. Family screens, providers, places.
5. The Worker's delete rule (`worker/src/rules.js`) and its tests, only if answer 2 changes it.

## Done when

- Every row above has its controls, for the people allowed to use them and nobody else.
- Widths, 1250px lengths and tests pass; screenshots sent; the claude.ai prototype updated at its existing address.
