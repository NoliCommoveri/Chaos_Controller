// Settings › Bank Connection, adults only: connecting SimpleFIN with a setup token, Check Now, what needs
// attention, hidden accounts and Disconnect. What it looks like is js/shared/views-accounts.js.
// Plan: docs/plan/03-money.md (SimpleFIN)
import { ago, run } from './settings.js';

const { views: V } = globalThis.CC;
const SAYS = { bad_token: 'Invalid setup token', token_used: 'This setup token has already been used', simplefin_unreachable: 'SimpleFIN is unavailable. Try again later.', bank_off: 'BANK_KEY is not set in Cloudflare',
  too_soon: 'Banks can be checked every 15 minutes', too_many_today: 'Daily check limit reached', not_connected: 'SimpleFIN is not connected' };

// Runs one step, with SimpleFIN's own problems in the app's words
const step = (app, btn, err, fn) => btn && run(app, btn, err, async () => {
  try { await fn(); } catch (e) { if (!SAYS[e.code]) throw e; err.textContent = SAYS[e.code]; }
});
const again = async (app) => { await app.load(); app.refresh(); };

export const bankPage = ({ app, st }) => {
  const s = app.bank.state();
  return V.accounts.bank({ state: s, lastCheck: ago(s?.lastCheckAt), lastOk: s?.lastOkAt === s?.lastCheckAt ? '' : ago(s?.lastOkAt), waiting: app.bank.waiting().length,
    fault: app.bank.fault(), messages: app.bank.messages(), open: st.msgs, attention: app.bank.attention(), hidden: app.bank.hidden() });
};

export function bindBank(m, app, st) {
  m.querySelector('[data-msgs]')?.addEventListener('click', () => { st.msgs = !st.msgs; app.refresh(); });
  const err = m.querySelector('#bkErr');
  step(app, m.querySelector('[data-connect]'), err, async () => {
    const token = m.querySelector('#bkToken').value.trim();
    if (!token) { err.textContent = 'Setup token is required'; return; }
    await app.bank.connect(token);
    await again(app); app.toast('SimpleFIN connected'); app.syncNow();
  });
  step(app, m.querySelector('[data-check]'), err, async () => { await app.bank.check(); await again(app); app.syncNow(); });
  m.querySelectorAll('[data-unhide]').forEach((b) => b.addEventListener('click', async () => {
    const a = app.bank.hidden().find((x) => x.id === b.dataset.unhide);
    await app.bank.hide(a.id, false);
    await again(app); app.toast(`${a.name} shown on Accounts`); app.syncNow();
  }));
  m.querySelector('[data-disconnect]')?.addEventListener('click', () => app.sheet('Disconnect SimpleFIN', V.accounts.disconnect(), (body, close) => {
    body.querySelector('[data-cancel]').addEventListener('click', close);
    step(app, body.querySelector('[data-ok]'), body.querySelector('#dcErr'), async () => { await app.bank.disconnect(); close(); await again(app); app.toast('SimpleFIN disconnected'); });
  }));
}
