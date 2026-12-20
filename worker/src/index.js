// The Carson Chaos Controller Worker: serves the app (public/, as static assets) and the API under
// /api/ from one address, chaos.immotus.app, plus /ops. After a deploy, the first request applies
// any pending database update (gate.js); the API answers 503 maintenance only while that runs or
// if it failed. Until the app's first screens arrive (S06b), the address opens the prototype.
// Plan: docs/plan/01-architecture.md (Address), docs/sessions/S06a-hosting.md
import { schemaReady } from './gate.js';
import { handleOps } from './ops.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ops' || url.pathname.startsWith('/ops/')) return handleOps(request, env);
    if (url.pathname === '/') return Response.redirect(new URL('/prototype/', url), 302);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
    try {
      const route = `${request.method} ${url.pathname}`;
      const ready = env.DB ? await schemaReady(env.DB) : false;
      if (ready) await countRequest(env);
      if (route === 'GET /api/health') return json({ ok: true, sync: !!env.DB && ready, maintenance: !!env.DB && !ready });
      if (!env.DB) return json({ error: 'sync_not_set_up' }, 503);
      if (!ready) return json({ error: 'maintenance' }, 503, { 'Retry-After': '300' });
      return json({ error: 'not_found' }, 404);
    } catch (e) {
      console.error(e);
      return json({ error: 'server_error' }, 500);
    }
  },
};

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
}

// One more API request today (UTC), for the free-tier line on /ops.
export async function countRequest(env) {
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare('INSERT INTO api_usage (day, requests) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET requests = requests + 1').bind(day).run();
}
