// Counts database rows read and written, by month, for /ops to show against what the plan includes.
// Counts only: nothing about who or what. Plan: docs/plan/01-architecture.md
export function meter(db) {
  const used = { read: 0, written: 0 };
  const count = (r) => { used.read += r?.meta?.rows_read ?? 0; used.written += r?.meta?.rows_written ?? 0; return r; };
  const wrap = (stmt) => ({
    raw: stmt,
    bind: (...a) => wrap(stmt.bind(...a)),
    all: async () => count(await stmt.all()),
    run: async () => count(await stmt.run()),
    first: async () => count(await stmt.all()).results[0] ?? null, // first() alone doesn't say what it read
  });
  return {
    used,
    prepare: (sql) => wrap(db.prepare(sql)),
    batch: async (list) => { const out = await db.batch(list.map((s) => s.raw)); out.forEach(count); return out; },
  };
}

export const saveUsage = (db, used, now = new Date()) => db.prepare(
  `INSERT INTO usage (month, requests, rows_read, rows_written) VALUES (?1, 1, ?2, ?3)
   ON CONFLICT (month) DO UPDATE SET requests = requests + 1, rows_read = rows_read + ?2, rows_written = rows_written + ?3`)
  .bind(now.toISOString().slice(0, 7), used.read, used.written + 1).run();
