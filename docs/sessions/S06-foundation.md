# S06: Foundation

Three sessions, in order. Each may add one migration, with the number given.

## S06a: Hosting, database, `/ops` (migration 0001)

The Worker `chaos`, migrations that apply themselves, `/ops`, tests on GitHub. Log: `docs/log/S06a.md`. Jen's steps: `docs/setup.md`.

## S06b: Unlock, phones, sync, people (migration 0002)

- Recovery code, PIN and fingerprint, adding and removing phones, the keys, sync with write rules and change history, every record's common fields, the people list, install in Chrome. `/ops` gains monthly usage against what the plan includes.
- Read: `docs/plan/09-keys-and-phones.md`, `10-write-rules-and-history.md`, `12-records-and-conventions.md`, the People part of `02-data-model.md`.
- **Before it starts:** Jen's review of the points marked "for review" in plan files 09 and 10.

## S06c: Backup, restore, role changes (migration 0003 if needed)

- Encrypted backup export with its restore, and changing a member's role, in the app and the prototype, with wording for Jen.
- Read: `docs/plan/12-records-and-conventions.md` (Backup and restore), `09-keys-and-phones.md` (A kid who becomes an adult).
