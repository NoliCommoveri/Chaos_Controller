# S06b-3: edit, archive and delete everywhere (prototype)

**Goal.** Everything the family enters can be edited, archived and deleted (Jen, Dec 22; decision 148). Prototype first; each app screen gets the same controls when it is built. No migration.

**Status.** The shared pieces, the money screens and the Worker's delete rule are done (`docs/log/S06b-3.md`). The family screens, providers, places and people remain.

**Size.** M to L.

**Branch.** Everything so far is on `claude/happy-shannon-551tqf` with S06b-2. If it still isn't merged, continue from that branch, not `main`.

## What's settled

The rules are in `docs/plan/10-write-rules-and-history.md`, "Archiving and deleting" (decisions 148–152); what a kid may change is the table above it.

## What exists

- `public/prototype/js/records.js`: `KINDS`, one entry per kind with its list and what it points at. Add an entry per kind below; the Used By step, Undo, the archived list and Restore then work.
- `public/prototype/js/records-ui.js`: `CC.form` (inputs, Save, Add, Change with Undo) and `CC.keep` (Archive and Delete).
- Patterns to copy: `rewardForm` in `promotions.js` (short), `form` in `transactions.js` (with a kid's Remove).
- `CC.find` needs each new kind in `LISTS` (`js/view.js`); replace lookups of past records with it.

## Findings, screen by screen

Read from the prototype's code on Dec 22.

| Item | Page file | Now | Needs |
| --- | --- | --- | --- |
| Calendar events | `calendar.js` | Add; only tentative plans can be confirmed, moved or dropped | An event pop-up (rows don't open), all three |
| Chores | `chores.js` | Add, tick done | All three |
| Meals | `dinner.js` | Add, pick for a night | A meal pop-up, all three |
| Planned dinners | `dinner.js` | Cook, helpers and meal can be changed | Clear the night |
| Activity log entries | `activities.js` | Add; recent entries are plain text | All three |
| Gift notes | `gifts.js` | Add, change status | Text edit, archive, delete |
| Profile answers | `profiles.js` | Add; tap to edit | Pencil, archive, delete |
| Providers, calls | `providers.js` | Providers: add, view. Calls: note typed once | All three for both |
| Places | `places.js` | Add and edit forms, but **Save changes nothing** | Working save, pencil, archive, delete |
| People | `settings.js` | Tap to edit | Pencil; Archive once their phone is removed, Delete only with no records (decision 152) |
| Screen-time app category | `screen.js` | Tap to change | Pencil only |

Not entered by anyone, so edit and delete don't apply: bank transactions' amount and date, recorded screen time, change history.

## Links to handle

| Archiving or deleting | Active things that may use it |
| --- | --- |
| Provider | Bills, accounts (lender), policy details, calls, follow-ups |
| Meal | Planned dinners |
| Chore | This week's completions and allowance |
| Person | Accounts, jobs, chores, upcoming events, bills and subscriptions they pay |
| Any item | Its reminders, waiting suggestions and attachments |

## Fix along the way

- Places says "Match words"; decision 113 made it the charge descriptor fields.

## Order

1. Family screens.
2. Providers and places.
3. People.

## Done when

- Every row above has its controls, for the people allowed to use them and nobody else.
- Widths, 1250px lengths and tests pass; screenshots sent; the claude.ai prototype updated at its existing address.
