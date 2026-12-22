// The offline copy (public/sw.js) names every file the app loads, and nothing that doesn't exist.
// Plan: docs/plan/01-architecture.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
const NOT_THE_APP = /^\/(prototype\/|design-system\.html|_headers|sw\.js)/;

test('every app file is in the offline copy', () => {
  const list = [...readFileSync(new URL('sw.js', root), 'utf8').match(/FILES = \[([^\]]+)/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
    .map((d) => `${d.parentPath}/${d.name}`.split('/public/').pop().replace(/^\/*/, '/')).filter((f) => !NOT_THE_APP.test(f)).map((f) => (f === '/index.html' ? '/' : f));
  assert.deepEqual([...list].sort(), files.sort());
});
