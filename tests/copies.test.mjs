// Code copied from Lifehack must not drift (CLAUDE.md rule 6). Each entry in tools/copies.json
// names the file here, its Lifehack original and the hash of the copied code at the Lifehack commit
// it came from. This copy must still match that hash; and when a Lifehack checkout is at hand
// (LIFEHACK_DIR, or Claude's usual clone), Lifehack's file must too. A fix in either copy goes into
// both, then the hash here is updated. Plan: CLAUDE.md rule 6, docs/sessions/S06a-hosting.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hashOf } from './copies-lib.mjs';

const root = path.resolve(import.meta.dirname, '..');
const copies = JSON.parse(fs.readFileSync(path.join(root, 'tools/copies.json'), 'utf8'));
const lifehack = [process.env.LIFEHACK_DIR, '/home/user/nolicommoveri/lifehack', path.join(root, '../lifehack')]
  .find((d) => d && fs.existsSync(path.join(d, 'worker/src/gate.js')));

for (const c of copies) {
  test(`${c.here} still matches the Lifehack code it was copied from`, () => {
    const here = hashOf(fs.readFileSync(path.join(root, c.here), 'utf8'), c);
    assert.equal(here, c.sha256, `${c.here} changed. Make the same fix in Lifehack's ${c.lifehack}, then update its hash in tools/copies.json.`);
  });
  test(`Lifehack's ${c.lifehack} hasn't changed since it was copied`, { skip: !lifehack && 'no Lifehack checkout here' }, () => {
    const there = hashOf(fs.readFileSync(path.join(lifehack, c.lifehack), 'utf8'), c);
    assert.equal(there, c.sha256, `Lifehack's ${c.lifehack} changed since ${c.lifehackCommit.slice(0, 7)}. Carry the change into ${c.here}, then update its hash and commit in tools/copies.json.`);
  });
}
