// Archive and Delete under a form's Save, the step that settles what uses a record, and Settings › Archived &
// Deleted (adults). What they look like is js/shared/views-keep.js; the rules are js/core/keep.js.
// Plan: docs/plan/10-write-rules-and-history.md (Archiving and deleting)
import { run } from './settings.js';

const { ui, views: V } = globalThis.CC;
const K = V.keep;

export const drawn = async (app) => { await app.load(); app.refresh(); app.syncNow(); };
// A toast with Undo, for a change that saves on this phone and is sent after
export const said = (app, msg, undo) => app.toast(msg, undo && (() => undo().then(() => drawn(app)).catch((e) => { console.error(e); app.toast(app.says(e)); })));

// An entry's people, archived ones too
const names = (app, ids) => V.dinner.names((m) => app.everyone.find((p) => p.id === m), (l) => app.list.length > 0 && app.list.every((p) => l.includes(p.member)), ids);
const isAdult = (app) => app.phone.me?.role === 'adult';
// The buttons, put under an open form once it's known what they may do. item: { kind, id, name, also: what goes with it }
export async function keepButtons(app, body, item) {
  const can = await app.keep.can(item.kind, item.id);
  if (!can.archive || !body.isConnected) return;
  body.insertAdjacentHTML('beforeend', K.buttons({ adult: isAdult(app), del: can.del }));
  body.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', () => start(app, item, b.dataset.remove)));
}

// Asks before the kids can see an adult's account (decision 159); go does it
export const confirmKids = (app, person, accounts, go) => app.sheet(V.accounts.OPENS, V.accounts.opens(person, accounts), (body, close) => {
  body.querySelector('[data-cancel]').addEventListener('click', close);
  run(app, body.querySelector('[data-ok]'), body.querySelector('[data-err]'), go);
});

// Settles a record's links, then those of whatever goes or comes back with it, one pop-up each
export async function start(app, item, mode) {
  const adult = isAdult(app), back = mode === 'restore', choices = [], also = [...(item.also ?? [])], queue = [item];
  const people = await app.keep.everyone(), person = (m) => people.find((p) => p.id === m);
  const biz = [item, ...also].some((x) => x.kind === 'business'), relink = async (undo) => { if (!biz) return undo; await app.businesses.after(); return async () => { await undo(); await app.businesses.after(); }; };
  // Whatever names a deleted business gets another in its place, past records included
  const replace = async (links) => app.sheet(`Delete ${ui.esc(item.name)}`, K.replace({ links, options: V.businesses.sorted(app.biz.filter((b) => b.id !== item.id)).map((b) => ({ id: b.id, label: b.name })) }), (body) => K.bindReplace(body, (to) => { mergeInto = to; apply().catch(failed); }));
  let mergeInto = null;
  const next = async () => {
    const cur = queue.shift();
    if (!cur) return finish();
    const refs = V.accounts.sorted((await app.keep[back ? 'missing' : 'uses'](cur.kind, cur.id)).filter((r) => ![item, ...also].some((x) => x.id === r.id)), (r) => r.acct);
    if (!refs.length) return next();
    const title = (r) => (back ? r.name : r.kind === 'dinner' ? `Dinner, ${ui.date(r.date)}` : r.kind === 'business' ? r.name : [r.name, V.accounts.label(person, r)].filter(Boolean).join(' · '));
    app.sheet(`${K.verb(adult, mode)} ${ui.esc(cur.name)}`, K.settle({ adult, mode, refs: refs.map((r) => ({ ...r, title: title(r), too: back ? r.name : r.too })) }), (body) => K.bindSettle(body, (vals) => {
      vals.forEach((v, i) => {
        const x = { kind: refs[i].kind, id: refs[i].id, name: refs[i].name };
        choices.push({ ref: refs[i], v });
        if (v === 'too' && !also.some((y) => y.id === x.id)) { also.push(x); queue.push(x); }
      });
      next().catch(failed);
    }));
  };
  const finish = async () => {
    const opens = await app.keep.opens(choices);
    if (opens.length) confirmKids(app, person, opens, apply); else await apply();
  };
  const apply = async () => {
    const unmerge = mergeInto && await app.businesses.merge(item.id, mergeInto);
    const did = back ? await app.keep.restore(item, choices, also) : await app.keep.remove(item, mode, choices, also);
    const undo = await relink(unmerge ? async () => { await did(); await unmerge(); } : did);
    if (back) await app.bank.again(); // what the banks sent while it was archived
    app.closeSheet();
    await drawn(app);
    said(app, `${item.name} ${K.said(adult, mode)}`, undo);
  };
  const failed = (e) => { console.error(e); app.toast(app.says(e)); };
  const links = item.kind === 'business' && mode === 'deleted' ? await app.businesses.links(item.id) : [];
  return (links.length ? replace(links) : next()).catch(failed);
}

export function keptPage({ app, st }) {
  const tab = st.tab || 'archived', person = (m) => app.everyone.find((p) => p.id === m);
  return K.screen({ tab, more: st.moreKept, list: app.kept.filter((e) => e.state === tab).map((e) => ({ ...app.keep.KINDS[e.kind], ...e, key: e.id, whose: e.account ? V.accounts.label(person, e.account) : e.people ? names(app, e.people) : '' })) });
}
export function bindKept(m, { app, st }) {
  const on = (sel, fn) => m.querySelectorAll(sel).forEach((b) => b.addEventListener('click', () => fn(b)));
  const entry = (id) => app.kept.find((e) => e.id === id);
  on('[data-chip=tab]', (b) => { st.tab = b.dataset.v; app.refresh(); });
  on('[data-kmore]', () => { st.moreKept = true; app.refresh(); });
  on('[data-kback]', (b) => start(app, entry(b.dataset.kback), 'restore'));
  on('[data-kdel]', async (b) => {
    const e = entry(b.dataset.kdel);
    if (e.kind === 'business') { start(app, e, 'deleted'); return; }
    const undo = await app.keep.toDeleted(e);
    await drawn(app);
    said(app, `${e.name} deleted`, undo);
  });
}
