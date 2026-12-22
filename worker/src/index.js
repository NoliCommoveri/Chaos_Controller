// The Worker: serves the app (public/) and the API (/api/) from one address, and /ops, and checks the banks on time.
// Plan: docs/plan/01-architecture.md
import { schemaReady } from './gate.js';
import { handleOps } from './ops.js';
import { json } from './lib/api.js';
import { meter, saveUsage } from './lib/meter.js';
import * as family from './family.js';
import { history, sync } from './sync.js';
import { clearMoves, moveFinish, moveHistory, movePart } from './move.js';
import * as bank from './bank.js';

const ROUTES = {
  'POST /api/setup': family.setUp,
  'GET /api/family': family.getFamily,
  'POST /api/members': family.addMember,
  'POST /api/members/role': family.changeRole,
  'POST /api/phones/open': family.openAdding,
  'POST /api/phones/join': family.join,
  'GET /api/phones/waiting': family.waitingPhones,
  'POST /api/phones/approve': family.approvePhone,
  'POST /api/phones/refuse': family.refusePhone,
  'POST /api/phones/remove': family.removePhone,
  'POST /api/recovery': family.newCode,
  'POST /api/recover': family.recover,
  'POST /api/recover/phone': family.recoverPhone,
  'POST /api/sync': sync,
  'GET /api/history': history,
  'POST /api/move/history': moveHistory,
  'POST /api/move/part': movePart,
  'POST /api/move/finish': moveFinish,
  'GET /api/bank': bank.getBank,
  'POST /api/bank/connect': bank.connect,
  'POST /api/bank/check': bank.checkNow,
  'POST /api/bank/disconnect': bank.disconnect,
};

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
      const route = ROUTES[`${request.method} ${pathname}`];
      if (!route) return json({ error: 'not_found' }, 404);
      const db = meter(env.DB);
      try {
        return await route(request, { ...env, DB: db });
      } catch (err) {
        if (!err.status) throw err;
        return json({ error: err.code }, err.status);
      } finally {
        await saveUsage(env.DB, db.used).catch((err) => console.error(err)); // a count never fails a request
      }
    } catch (err) {
      console.error(err);
      return json({ error: 'server_error' }, 500);
    }
  },
  // Every 5 minutes (wrangler.jsonc): checks the banks when their time has come, and clears moves never finished
  async scheduled(event, env) {
    if (!env.DB || !(await schemaReady(env.DB))) return;
    await clearMoves(env).catch((err) => console.error(err));
    await bank.runBankCheck(env);
  },
};
