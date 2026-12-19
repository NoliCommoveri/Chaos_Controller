// Side-by-side check: each concept-image screen next to the prototype screen it maps to, at phone width,
// one PNG per screen. Run by Claude: node tools/side-by-side.cjs <out-dir> [dark|light] [viewer] [width].
// Screens the prototype hasn't built yet (later-*) are listed as not checked. Plan: CLAUDE.md section 4
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [,, out, theme = 'dark', viewer = 'jen', width = '390'] = process.argv;
if (!out) { console.error('usage: node tools/side-by-side.cjs <out-dir> [dark|light] [viewer] [width]'); process.exit(1); }
const root = path.join(__dirname, '..');

// Concept crops in concept.png (1536×1024): [name, x, y, w, h, prototype route]
const SCREENS = [
  ['home', 22, 14, 280, 612, 'home'], ['accounts', 318, 14, 286, 612, 'accounts'], ['transactions', 624, 14, 286, 612, 'transactions'],
  ['dinner', 934, 14, 290, 612, 'later-dinner-planner'], ['calendar', 1244, 14, 276, 612, 'later-calendar'],
  ['subscriptions', 20, 646, 228, 362, 'bills'], ['waste', 262, 646, 226, 362, 'waste'], ['activity', 503, 646, 226, 362, 'later-family-activities'],
  ['kids-corner', 748, 646, 224, 362, 'later-kids-corner'], ['chores', 986, 646, 180, 362, 'later-chores-allowance'],
  ['promotions', 1182, 646, 180, 362, 'promotions'], ['settings', 1374, 646, 152, 362, 'settings'],
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f = u.startsWith('/docs/') ? path.join(root, u) : path.join(root, 'public', u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}`;
  fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch();
  const W = +width, H = 844;
  const page = await b.newPage({ viewport: { width: W * 2 + 24, height: H + 40 } });
  await page.goto(`${base}/prototype/`);
  await page.evaluate(([t, v]) => localStorage.setItem('cc-proto', JSON.stringify({ theme: t, viewer: v })), [theme, viewer]);
  for (const [name, x, y, w, h, route] of SCREENS) {
    const s = H / h;
    await page.setContent(`<body style="margin:0;background:#000;display:flex;gap:24px;padding:20px 0 20px">
      <div style="width:${W}px;height:${H}px;overflow:hidden;display:flex;justify-content:center"><div style="width:${w * s}px;height:${H}px;background:url(${base}/docs/design/concept.png) -${x * s}px -${y * s}px / ${1536 * s}px ${1024 * s}px no-repeat"></div></div>
      <iframe src="${base}/prototype/#${route}" style="width:${W}px;height:${H}px;border:0"></iframe></body>`);
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(out, `${name}-${theme}.png`) });
  }
  console.log(JSON.stringify({ written: SCREENS.map((s) => s[0]), placeholderRoutes: SCREENS.filter((s) => s[5].startsWith('later-')).map((s) => s[0]) }));
  await b.close();
  server.close();
});
