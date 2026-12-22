# S06b-3: edit, archive and delete everywhere (prototype)

**Goal.** Everything the family enters can be edited, archived and deleted (Jen, Dec 22; decision 148). Prototype first; each app screen gets the same controls when it is built. No migration.

**Status.** Done in the prototype: `docs/log/S06b-3.md` (money screens) and `docs/log/S06b-3-2.md` (the rest).

## For each app screen as it is built

- The rules: `docs/plan/10-write-rules-and-history.md`, "Archiving and deleting" (decisions 148–153); what a kid may change is the table above it.
- `public/prototype/js/records.js`: `KINDS`, one entry per kind with what it points at; the Used By step, Undo, the archived list and Restore work from it.
- `public/prototype/js/records-ui.js`: `CC.form` (inputs, Save, Add, Change with Undo) and `CC.keep` (Archive and Delete).
- The app's people screen has the pencil; Archive, Delete and Archived & Deleted are still to come.
- Bank transactions' amount and date, recorded screen time and change history are entered by no one, so edit and delete don't apply.
