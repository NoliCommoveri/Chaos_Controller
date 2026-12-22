// Files copied from Lifehack must stay the same as its copies (CLAUDE.md section 6). The code below
// each file's opening comment is checked against a fingerprint, and against Lifehack itself when a
// checkout sits beside this one. A deliberate fix goes into both, then the fingerprint changes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const lifehack = new URL('../nolicommoveri/lifehack/', root);
const body = (url) => { const lines = readFileSync(url, 'utf8').split('\n'); return lines.slice(lines.findIndex((l) => !l.startsWith('//'))).join('\n').trimEnd(); };
const COPIES = {
  'worker/src/migrate.js': '535924f4ce506ae6',
  'worker/src/gate.js': '946272094dd12deb',
  'worker/src/lib/sql.js': '3ae971a5b4148ce2',
  'tests/fake-d1.mjs': '264e39d31e804324',
  'public/js/core/crypto.js': '820c350011476518',
  'public/js/core/keyring.js': 'e15a0621611f1c0d',
  'public/js/core/hlc.js': '9bfbadc42e4c54c4',
  'public/js/core/merge.js': 'c8c16b63c8240111',
  'public/js/core/dates.js': '8aa2e495f65f7f57',
  'public/js/core/moves.js': '687c8f056508fbd0',
};

for (const [path, print] of Object.entries(COPIES)) {
  const original = new URL(path.replace('.mjs', '.js'), lifehack);
  test(`${path} matches Lifehack's copy`, () => {
    assert.equal(createHash('sha256').update(body(new URL(path, root))).digest('hex').slice(0, 16), print);
    if (existsSync(original)) assert.equal(body(new URL(path, root)), body(original));
  });
}

// The SimpleFIN code is part of Lifehack's worker/src/bank.js, copied between marked lines
test('worker/src/lib/simplefin.js holds Lifehack\'s own SimpleFIN code', () => {
  const parts = [...readFileSync(new URL('worker/src/lib/simplefin.js', root), 'utf8').matchAll(/^\/\/ ---- copied: (?!end).*\n([\s\S]*?)\n\/\/ ---- copied: end ----$/gm)].map((m) => m[1].trim());
  assert.equal(parts.length, 2);
  assert.equal(createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16), '3253a2ab4b9bb05c');
  const original = new URL('worker/src/bank.js', lifehack);
  if (existsSync(original)) for (const p of parts) assert.ok(readFileSync(original, 'utf8').includes(p));
});
