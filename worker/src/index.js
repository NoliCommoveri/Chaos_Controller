// The Worker: serves the app (public/) and the API (/api/) from one address, and /ops.
// Plan: docs/plan/01-architecture.md
import { schemaReady } from './gate.js';
import { handleOps } from './ops.js';

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers },
});

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === '/ops' || pathname.startsWith('/ops/')) return await handleOps(request, env);
      if (!pathname.startsWith('/api/')) return env.ASSETS ? await env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });

      const ready = env.DB ? await schemaReady(env.DB) : false;
      if (request.method === 'GET' && pathname === '/api/health') return json({ ok: true, database: Boolean(env.DB), maintenance: Boolean(env.DB) && !ready });
      if (!env.DB) return json({ error: 'not_set_up' }, 503);
      if (!ready) return json({ error: 'maintenance' }, 503, { 'retry-after': '60' });
      return json({ error: 'not_found' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'server_error' }, 500);
    }
  },
};
