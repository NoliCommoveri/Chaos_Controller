# S05: Key and role design

## Goal

Write down, for Jen's review, how keys and roles work before any sync code: members and roles; the family key, kids' money key, money key and adult drop box; which key each table and record uses; adding and removing phones; the recovery code; the Worker's write rules, including how the Worker knows a record's owner; change history on every money record. Plain words for Jen, with the detail in a new plan file.

Can run alongside S02–S04. No code, no migrations.

## Read

- `docs/plan/01-architecture.md`, `docs/plan/02-data-model.md`
- `docs/plan/decisions.md` (search: key, kids, history, recovery)
- Lifehack's `store.js`, `crypto.js`, keyring and sync code, read-only (attach `nolicommoveri/lifehack`)

## Done when

- Jen has reviewed the key design, and open choices that affect people were asked one at a time.
