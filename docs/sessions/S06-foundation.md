# S06: Foundation

Four sessions, in order. Each may add one migration, with the number given.

## S06a: Hosting, database, `/ops` (migration 0001)

The Worker `chaos`, migrations that apply themselves, `/ops`, tests on GitHub. Log: `docs/log/S06a.md`. Jen's steps: `docs/setup.md`.

## S06b: Keys, roster, sync, write rules (migration 0002)

The server side and the phone's key code: setup with a code from `/ops`, adding and removing phones, the recovery code, sync with write rules and change history, monthly usage on `/ops`. No screens. Log: `docs/log/S06b.md`.

## S06b-2: Unlock, phones and people on screen

- The prototype first, for Jen's OK and wording: setting up the family, the recovery code page, PIN and fingerprint, joining from a new phone, Add a phone and Remove phone in Settings, the people list.
- Then the app: those screens, records stored locked on the phone, unlock, staying open and Lock now, sync and merging (Lifehack's `store.js`, `unlock.js`, `merge.js`), install in Chrome.
- A removed phone erases what it stored when the server answers `removed`.
- Read: `docs/plan/09-keys-and-phones.md`, `10-write-rules-and-history.md`, `12-records-and-conventions.md`, the People part of `02-data-model.md`.

## S06c: Backup, restore, role changes (migration 0003 if needed)

- Encrypted backup export with its restore, and changing a member's role, in the app and the prototype, with wording for Jen.
- Read: `docs/plan/12-records-and-conventions.md` (Backup and restore), `09-keys-and-phones.md` (A kid who becomes an adult).
