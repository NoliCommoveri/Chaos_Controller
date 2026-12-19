// Checks that every text color in the design tokens passes WCAG AA (4.5 to 1) on every ground,
// in both themes. Plan: docs/design/README.md
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'css', 'tokens.css'), 'utf8');
const block = (sel) => { const i = css.indexOf(sel + ' {'); return css.slice(i, css.indexOf('}', i)); };
const vars = (b) => Object.fromEntries([...b.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/g)].map((m) => [m[1], m[2]]));
const dark = vars(block('.cc'));
const light = { ...dark, ...vars(block('.cc.light')) };

const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const texts = ['ink', 'ink-2', 'ink-3', 'in', 'out', 'warn', 'info', 'accent-ink', 'money', 'family', 'kids', 'waste', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
const grounds = ['bg', 'surface', 'raised'];

for (const [name, t] of [['dark', dark], ['light', light]]) {
  test(`${name}: text colors pass AA on every ground`, () => {
    for (const fg of texts) for (const bg of grounds) {
      assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${fg} on ${bg}: ${ratio(t[fg], t[bg]).toFixed(2)}`);
    }
  });
  test(`${name}: button text passes AA on the accent`, () => {
    assert.ok(ratio(t['on-accent'], t.accent) >= 4.5);
  });
}

for (const [name, t] of [['dark', dark], ['light', light]]) {
  test(`${name}: hero text passes AA on every hero color stop`, () => {
    for (const fg of ['on-hero', 'on-hero-2']) for (const bg of ['hero-a', 'hero-b', 'hero-c']) {
      assert.ok(ratio(t[fg], t[bg]) >= 4.5, `${fg} on ${bg}: ${ratio(t[fg], t[bg]).toFixed(2)}`);
    }
  });
}
