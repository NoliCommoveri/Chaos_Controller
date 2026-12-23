// Backup under Security & Privacy, adults only: Export saves a locked file on the phone; Restore reads one and
// lists what's in it and no longer in the app, all checked, to choose from (decision 155).
// Plan: docs/plan/12-records-and-conventions.md (Backup and restore)
import { localDay } from '../core/people.js';

const { ui, views: V } = globalThis.CC;
// What each kind is called in the list, in this order. A kind joins with the first screen that saves it.
const LABELS = { person: 'People', account: 'Accounts', transaction: 'Transactions', business: 'Businesses', meal: 'Meals', logType: 'Activities', log: 'Activity Entries', profileAnswer: 'Answers', giftNote: 'Gift Notes', profileQuestion: 'Questions', gameRound: 'Guessing Games' };
const WHAT = { not_a_backup: 'Not a valid backup file', newer_backup: 'Update the app to open this backup', wrong_code: 'Incorrect recovery code' };
const says = (app, e) => WHAT[e.code] ?? app.says(e);

export async function exportBackup(app, btn) {
  btn.disabled = true;
  try {
    await app.syncNow(); // the newest first; with no connection, what this phone holds
    const { text, at, count, unopened } = await app.backup.make();
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.href = url; a.download = `chaos-backup-${localDay(at)}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    await app.backup.made(at);
    await app.load();
    app.refresh();
    app.toast(unopened ? `${count} exported, ${unopened} could not be opened` : 'Backup exported');
  } catch (e) { console.error(e); app.toast(says(app, e)); } finally { btn.disabled = false; }
}

export async function restoreBackup(app, file) {
  try {
    const f = app.backup.parse(await file.text());
    if (!await app.syncNow()) throw Object.assign(new Error('offline'), { code: 'offline' });
    await app.family.refresh();
    try { list(app, await app.backup.open(f)); } catch (e) { if (e.code !== 'need_code') throw e; askCode(app, f); }
  } catch (e) { app.toast(says(app, e)); }
}

function askCode(app, f) {
  app.sheet('Restore Backup', V.backupCode({ made: localDay(f.at), codeMade: f.codeAt ? localDay(f.codeAt) : '' }), (body) => {
    const next = body.querySelector('[data-next]'), err = body.querySelector('#bErr');
    next.addEventListener('click', async () => {
      next.disabled = true; err.textContent = '';
      try { list(app, await app.backup.open(f, body.querySelector('#bCode').value)); } catch (e) { err.textContent = says(app, e); next.disabled = false; }
    });
  });
}

function list(app, got) {
  // Whose answer, or who a gift note is about
  const whose = (r) => { const m = r.owners[0], n = got.ids.get(m) ?? m; return app.everyone.find((p) => p.id === n)?.name ?? got.items.find((p) => p.kind === 'person' && p.body.member === m)?.body.name; };
  const named = { gameRound: (r) => `Guessing Game, ${ui.date(r.body.date)}`, log: (r) => `${r.body.name}, ${ui.date(r.body.date)}`, profileAnswer: (r) => [r.body.q, whose(r)].filter(Boolean).join(' · '), giftNote: (r) => [r.body.text, whose(r)].filter(Boolean).join(' · '), profileQuestion: (r) => r.body.ask ?? r.body.q };
  const kinds = [...Object.keys(LABELS), null];
  const groups = kinds.map((k) => ({ label: k ? LABELS[k] : 'Other', items: got.items.filter((r) => (k ? r.kind === k : !LABELS[r.kind]))
    .map((r) => ({ id: r.id, name: named[r.kind]?.(r) ?? r.body.name ?? r.body.line ?? 'Unnamed', sub: r.deletedAt ? `Deleted ${ui.dateY(localDay(r.deletedAt))}` : `Last changed ${ui.dateY(localDay(r.changedAt))}` })) })).filter((g) => g.items.length);
  app.sheet('Restore Backup', V.backupList(localDay(got.at), groups), (body, close) => V.bindBackupList(body, async (chosen) => {
    const ok = body.querySelector('[data-ok]');
    ok.disabled = true;
    try {
      const n = await app.backup.restore(got, chosen);
      await app.load();
      close(); app.refresh(); app.toast(`${n} restored`); app.syncNow();
    } catch (e) { ok.disabled = false; body.querySelector('#bErr').textContent = app.says(e); }
  }));
}
