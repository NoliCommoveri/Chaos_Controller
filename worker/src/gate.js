// Applies pending migrations on the first request after a deploy. The API answers 503 maintenance
// only while that runs, or if it fails; /ops then shows the error. A drifted migration is never
// touched. Two instances may try at once: each migration lands in one batch with its _migrations
// row, so the second fails whole. A failed try waits RETRY_MS before the next.
// Copied from Lifehack (worker/src/gate.js); everything below this comment stays identical
// (tests/copied.test.mjs), and a fix in one goes into both. Plan: docs/plan/01-architecture.md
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
