// Copies the prototype into one folder with the shared tokens and fonts beside it, so it can be
// published to claude.ai as the artifact "Carson Chaos Controller Prototype" from plain files.
// Run by Claude: node tools/stage-prototype.cjs <out-dir>. Plan: CLAUDE.md section 4
const fs = require('node:fs');
const path = require('node:path');

const out = process.argv[2];
if (!out) { console.error('usage: node tools/stage-prototype.cjs <out-dir>'); process.exit(1); }
const pub = path.join(__dirname, '..', 'public');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(pub, 'prototype'), out, { recursive: true });
fs.copyFileSync(path.join(pub, 'css', 'tokens.css'), path.join(out, 'css', 'tokens.css'));
fs.cpSync(path.join(pub, 'vendor'), path.join(out, 'vendor'), { recursive: true });
fs.cpSync(path.join(pub, 'fonts'), path.join(out, 'fonts'), { recursive: true });
const index = path.join(out, 'index.html');
fs.writeFileSync(index, fs.readFileSync(index, 'utf8').replace('href="../css/tokens.css"', 'href="css/tokens.css"').replace('src="../vendor/', 'src="vendor/'));
const list = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : list.push(path.relative(out, path.join(d, e.name)))));
walk(out);
console.log(JSON.stringify(list.sort()));
