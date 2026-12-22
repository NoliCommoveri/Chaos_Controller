// Screen length check: no screen longer than 1250px at any phone width (Jen, Dec 19; CLAUDE.md section 4,
// decision 84). Opens every screen the prototype links to, and each of its tabs, at 320, 360, 375, 390, 412
// and 430px (Ray's Galaxy S22 is 360, Jen's S23 Ultra 384), and lists those over the limit, longest first.
// Length is the whole screen scrolled out: status bar, top bar, content and bottom bar. Pop-ups and forms are
// exempt, so sheets aren't opened. Run by Claude: node tools/lengths.cjs [viewer] (default jen; lyra for a kid).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const MAX_LEN = 1250;
const WIDTHS = [320, 360, 375, 384, 390, 412, 430];
const viewer = process.argv[2] || 'jen';
const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(root, 'public', u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

// The phone's whole length: everything in the app frame plus what scrolls inside its main area
const measure = (p) => p.evaluate(() => {
  const app = document.getElementById('app'), main = app.querySelector('main');
  const rest = [...app.children].filter((e) => e !== main).reduce((n, e) => n + e.getBoundingClientRect().height, 0);
  return Math.round(main.scrollHeight + rest);
});

server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}/prototype/`;
  const b = await chromium.launch();
  const found = {}; // screen -> { width: length }
  await Promise.all(WIDTHS.map(async (w) => { // each width in its own tab, side by side
    const p = await b.newPage({ viewport: { width: w, height: 800 } });
    await p.goto(base);
    await p.evaluate((v) => localStorage.setItem('cc-proto', JSON.stringify({ theme: 'dark', viewer: v })), viewer);
    await p.reload();
    await p.waitForTimeout(300);
    const queue = ['home', ...await p.evaluate(() => Object.entries(CC.pages).flatMap(([k, p]) => [k, ...(p.args || []).map((a) => `${k}-${a}`)]))], seen = new Set();
    while (queue.length) {
      const r = queue.shift();
      if (seen.has(r)) continue;
      seen.add(r);
      await p.evaluate((h) => { location.hash = h; }, r);
      await p.waitForTimeout(120);
      const at = await p.evaluate(() => location.hash.slice(1) || 'home');
      if (at !== r) continue; // a screen this viewer can't open sends them elsewhere
      (found[r] ||= {})[w] = await measure(p);
      for (const l of await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href').slice(1)).filter(Boolean))) queue.push(l);
      const tabs = await p.evaluate(() => [...document.querySelectorAll('main .tabs .tab')].map((t) => [t.dataset.chip, t.dataset.v, t.textContent.trim()]));
      for (const [chip, v, label] of tabs.slice(1)) {
        await p.click(`main .tabs .tab[data-chip="${chip}"][data-v="${v}"]`);
        await p.waitForTimeout(100);
        (found[`${r} › ${label}`] ||= {})[w] = await measure(p);
      }
      if (tabs.length) await p.click(`main .tabs .tab[data-chip="${tabs[0][0]}"][data-v="${tabs[0][1]}"]`);
    }
    await p.close();
  }));
  const over = Object.entries(found).map(([s, byW]) => [s, Math.max(...Object.values(byW)), byW]).filter(([, m]) => m > MAX_LEN).sort((x, y) => y[1] - x[1]);
  console.log(`${viewer}: ${Object.keys(found).length} screens and tabs, ${over.length} over ${MAX_LEN}px`);
  for (const [s, m, byW] of over) console.log(`${String(m).padStart(6)}  ${s.padEnd(30)} ${WIDTHS.map((w) => `${w}:${byW[w] ?? '-'}`).join(' ')}`);
  await b.close();
  server.close();
  process.exitCode = over.length ? 1 : 0;
});
