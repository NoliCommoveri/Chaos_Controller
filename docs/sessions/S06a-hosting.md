# S06a: Foundation, part 1: hosting, database updates, /ops

## Goal

The app's address answers. One Cloudflare Worker, `chaos-controller`, serves `public/` and the API at chaos.immotus.app (decision 137) and deploys on every merge to `main`. Database updates apply themselves on the first request after a deploy; `/ops`, signed in with `OPS_TOKEN`, shows each one as applied, pending, drifted or orphaned, with **Apply pending**, and health: the database, secrets, and free-tier use against the limits. Copied from Lifehack, with a test that fails when a copy drifts.

Until the app's first screens arrive (S06b), the address opens the prototype.

## Read

- `CLAUDE.md` rule 1; `docs/plan/01-architecture.md` (Address, What carries over)
- Lifehack, read only: `wrangler.jsonc`, `worker/src/gate.js`, `migrate.js`, `ops.js`, `lib/sql.js`, `lib/util.js`, `tests/fake-d1.js`, its README's "Turn on sync"

## Migration

`0001` (this session's one).

## Jen first

Create the D1 database and send its ID; after the merge, connect the Worker to GitHub, add `OPS_TOKEN`, attach chaos.immotus.app (`docs/setup.md`).

## Done when

- Tests pass; `/ops` works against the fake database; setup steps are click paths with exact names.
