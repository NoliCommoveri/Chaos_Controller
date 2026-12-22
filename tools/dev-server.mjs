// Runs the app in a Claude session: public/ and the real Worker, with an in-memory database that is
// gone when it stops. node tools/dev-server.mjs → http://localhost:8787 (ops token: dev)
// Plan: docs/plan/01-architecture.md
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import worker from '../worker/src/index.js';
import { fakeD1 } from '../tests/fake-d1.mjs';
import { fakeSimplefin } from './fake-simplefin.mjs';

const PORT = Number(process.env.PORT || 8787);
const root = new URL('../public/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const common = Object.fromEntries((await readFile(join(root, '_headers'), 'utf8')).split('\n').slice(1).filter((l) => l.includes(':')).map((l) => { const i = l.indexOf(':'); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));

const ASSETS = { async fetch(request) {
  let path = normalize(decodeURIComponent(new URL(request.url).pathname));
  if (path.endsWith('/')) path += 'index.html';
  if (!extname(path)) path += '.html';
  try { return new Response(await readFile(join(root, path)), { headers: { ...common, 'content-type': TYPES[extname(path)] || 'application/octet-stream' } }); }
  catch { return new Response('Not found', { status: 404, headers: common }); }
} };
const banks = fakeSimplefin(); // never the real banks; its setup token is printed below
const env = { DB: fakeD1(), OPS_TOKEN: process.env.OPS_TOKEN || 'dev', BANK_KEY: 'dev-only-dev-only-dev-only-dev-only', bankFetch: banks.fetch, ASSETS };

createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const r = await worker.fetch(new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined, redirect: 'manual' }), env);
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(PORT, () => console.log(`http://localhost:${PORT}\nSetup token: ${banks.token}`));
