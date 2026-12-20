// Database updates: each applies whole or not at all, a failure stops the ones after it, an edited
// one reads as drifted and is never applied over, an orphaned one doesn't pause the API, and a new
// deploy applies its pending ones by itself on the first request. Plan: CLAUDE.md rule 1,
// docs/sessions/S06a-hosting.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeD1 } from './fake-d1.mjs';
import { applyPending, migrationStatus, schemaIsCurrent } from '../worker/src/migrate.js';
import { MIGRATIONS } from '../worker/src/migrations/index.js';
import { splitStatements } from '../worker/src/lib/sql.js';
import worker from '../worker/src/index.js';

const tables = async (db) => (await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()).results.map((r) => r.name);

test('every migration applies to an empty database', async () => {
  const db = fakeD1();
  const { log, halted } = await applyPending(db);
  assert.equal(halted, false);
  assert.ok(log.length === MIGRATIONS.length && log.every((l) => l.ok));
  for (const t of ['api_usage', '_migrations']) assert.ok((await tables(db)).includes(t), t);
  assert.equal(await schemaIsCurrent(db), true);
  assert.deepEqual((await applyPending(db)).log, [], 'applying twice runs nothing');
});

test('migration ids are numbered in order with no gaps', () => {
  assert.deepEqual(MIGRATIONS.map((m) => m.id), MIGRATIONS.map((_, i) => String(i + 1).padStart(4, '0')));
});

test('an edited migration reads as drifted and is never applied over', async () => {
  const db = fakeD1();
  await applyPending(db, [{ id: '0001', name: 'one', sql: 'CREATE TABLE a (x TEXT);' }]);
  const edited = [{ id: '0001', name: 'one', sql: 'CREATE TABLE a (x TEXT, y TEXT);' }];
  assert.equal((await migrationStatus(db, edited))[0].state, 'drifted');
  assert.equal(await schemaIsCurrent(db, edited), false);
  assert.deepEqual((await applyPending(db, edited)).log, []);
});

test('a failing migration lands nothing and stops the ones after it', async () => {
  const db = fakeD1();
  const list = [
    { id: '0001', name: 'good', sql: 'CREATE TABLE a (x TEXT);' },
    { id: '0002', name: 'bad', sql: 'CREATE TABLE b (x TEXT); INSERT INTO nowhere VALUES (1);' },
    { id: '0003', name: 'later', sql: 'CREATE TABLE c (x TEXT);' },
  ];
  const { log, halted } = await applyPending(db, list);
  assert.equal(halted, true);
  assert.deepEqual(log.map((l) => [l.id, l.ok]), [['0001', true], ['0002', false]]);
  const t = await tables(db);
  assert.ok(t.includes('a') && !t.includes('b') && !t.includes('c'));
});

test('an orphaned migration (rolled back past it) does not pause the API', async () => {
  const db = fakeD1();
  await applyPending(db, [{ id: '0001', name: 'one', sql: 'CREATE TABLE a (x TEXT);' }, { id: '0002', name: 'two', sql: 'CREATE TABLE b (x TEXT);' }]);
  const older = [{ id: '0001', name: 'one', sql: 'CREATE TABLE a (x TEXT);' }];
  assert.equal((await migrationStatus(db, older)).find((m) => m.id === '0002').state, 'orphaned');
  assert.equal(await schemaIsCurrent(db, older), true);
});

test('statements split on semicolons, but not inside strings or comments', () => {
  assert.deepEqual(splitStatements("CREATE TABLE a (x TEXT DEFAULT 'a;b'); -- c;d\nCREATE TABLE b (y TEXT);"),
    ["CREATE TABLE a (x TEXT DEFAULT 'a;b')", 'CREATE TABLE b (y TEXT)']);
});

test('a new deploy applies its pending migrations by itself on the first request', async () => {
  const env = { DB: fakeD1() };
  assert.equal(await schemaIsCurrent(env.DB), false);
  const health = await (await worker.fetch(new Request('https://chaos.example/api/health'), env)).json();
  assert.deepEqual(health, { ok: true, sync: true, maintenance: false });
  assert.equal(await schemaIsCurrent(env.DB), true);
});
