// Applies database updates by themselves: the first request after a deploy that finds the code
// newer than the database runs every pending migration, all or nothing (migrate.js), then checks
// again. The API answers 503 maintenance only while that runs or if it fails; /ops then shows what
// failed and has Apply pending. A drifted migration is never touched; an orphaned one is fine,
// since migrations only add. Two Worker instances trying at once can't apply one twice: each
// migration lands in one batch with its _migrations row. A failed try waits RETRY_MS before the
// next. Copied from Lifehack (worker/src/gate.js); the code below this comment must stay the same
// as Lifehack's (tests/copies.test.mjs). Plan: CLAUDE.md rule 1, docs/sessions/S06a-hosting.md
import { schemaIsCurrent, migrationStatus, applyPending } from './migrate.js';

export const RETRY_MS = 60 * 1000;

const current = new WeakSet();
const running = new WeakMap();
const failedAt = new WeakMap();

async function applyIfPending(db) {
  const rows = await migrationStatus(db);
  if (!rows.some((r) => r.state === 'pending')) return;
  const { log, halted } = await applyPending(db);
  for (const l of log) {
    if (l.ok) console.log(`migration ${l.id} ${l.name}: applied by itself (${l.statements} statements)`);
    else console.error(`migration ${l.id} ${l.name}: failed when applied by itself: ${l.error}`);
  }
  if (halted) failedAt.set(db, Date.now());
}

export async function schemaReady(db) {
  if (current.has(db)) return true;
  try {
    if (await schemaIsCurrent(db)) { current.add(db); return true; }
    if (Date.now() - (failedAt.get(db) || 0) < RETRY_MS) return false;
    if (!running.has(db)) running.set(db, applyIfPending(db).finally(() => running.delete(db)));
    await running.get(db);
    if (await schemaIsCurrent(db)) { current.add(db); return true; }
  } catch (err) {
    console.error(`migrations: ${err?.message ?? err}`);
    failedAt.set(db, Date.now());
  }
  return false;
}
