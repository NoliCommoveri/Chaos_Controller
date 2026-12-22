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

// A color defined in a file only the prototype loads leaves part of an icon blank in the app
test('every icon\'s colors are defined in the files the app loads', async () => {
  for (const f of ['icons', 'icons-phone']) await import(`../public/js/shared/${f}.js`);
  const s = globalThis.CC.sprite, ids = new Set([...s.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...new Set([...s.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]))].filter((x) => !ids.has(x)), []);
});

test('accounts in a list go by kind, then name, then the largest', async () => {
  for (const f of ['ui', 'views', 'views-accounts']) await import(`../public/js/shared/${f}.js`);
  const a = (kind, name, bank) => ({ kind, name, bank }), { sorted } = globalThis.CC.views.accounts;
  const out = sorted([a('cash', 'Gifts', 1), a('checking', 'Checking', 5), a('savings', 'Trip', 9), a('checking', 'Checking', 8), a('savings', 'Car', 2)]);
  assert.deepEqual(out.map((x) => `${x.name} ${x.bank}`), ['Checking 8', 'Checking 5', 'Car 2', 'Trip 9', 'Gifts 1']);
  assert.deepEqual(sorted([{ n: 1 }, { acct: a('cash', 'B', 1) }, { n: 2 }, { acct: a('card', 'A', 1) }], (x) => x.acct).map((x) => x.n ?? x.acct.name), [1, 'A', 2, 'B']);
});

test('a kid\'s Accounts lists the kids oldest first, whatever order the accounts are in', () => {
  const people = { b: { id: 'b', name: 'Bo', birthday: '2021-05-09' }, l: { id: 'l', name: 'Lyra', birthday: '2014-06-14' }, t: { id: 't', name: 'Talia', birthday: '2015-08-22' } };
  const html = globalThis.CC.views.accounts.screen({ adult: false, person: (x) => people[x], accounts: ['b', 't', 'l'].map((o) => ({ id: o, name: 'Savings', kind: 'savings', owners: [o], after: 1 })) });
  assert.deepEqual([...html.matchAll(/data-v="(\w)"/g)].map((m) => m[1]), ['l', 't', 'b']);
});
