// Copies the prototype into one folder with the styles, scripts and fonts it shares with the app beside it, so it can be
// published to claude.ai as the artifact "Carson Chaos Controller Prototype" from plain files.
// Run by Claude: node tools/stage-prototype.cjs <out-dir>. Plan: CLAUDE.md section 4
const fs = require('node:fs');
const path = require('node:path');

const out = process.argv[2];
if (!out) { console.error('usage: node tools/stage-prototype.cjs <out-dir>'); process.exit(1); }
const pub = path.join(__dirname, '..', 'public');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(pub, 'prototype'), out, { recursive: true });
for (const d of ['css', 'js/shared', 'icons']) fs.cpSync(path.join(pub, d), path.join(out, d), { recursive: true });
fs.cpSync(path.join(pub, 'vendor'), path.join(out, 'vendor'), { recursive: true });
fs.cpSync(path.join(pub, 'fonts'), path.join(out, 'fonts'), { recursive: true });
const index = path.join(out, 'index.html');
fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace(/(href|src)="\.\.\/(css|js|vendor)\//g, '$1="$2/'));
const list = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : list.push(path.relative(out, path.join(d, e.name)))));
walk(out);
console.log(JSON.stringify(list.sort()));
