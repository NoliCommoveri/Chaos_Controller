// Profiles' records. A question (profileQuestion): { q, ask, form, opts, topic, ages, role }, kept only for the family's
// own and for starter ones that were changed or removed; the rest come from js/shared/questions.js, each with an id made
// from its words. An answer (profileAnswer), owned by who it's about: { topic, q, question, a, form, opts, role, date, at, by,
// suggestion }, a new record each time it changes, so older ones stay. A suggestion, owned by who made it: { what: 'answer',
// about, topic, q, a }; it's settled once an answer names it, since a kid's phone can't change someone else's record.
// A gift note, owned by who it's about: { text, status, date, given, by }. Plan: docs/plan/05-profiles.md (Write rules)
import { sha256b64 } from './crypto.js';
import { localDay } from './people.js';

const V = 1;
const P = () => globalThis.CC.profile;
let made;
export const starters = () => (made ??= Promise.all(globalThis.CC.questions.START.map(async (body) => ({ id: (await sha256b64('question|' + body.q)).slice(0, 32), body: { v: V, active: true, ...body } }))));
// The question records, with a starter one standing in wherever nobody has changed it. One deleted for good stays gone.
export async function questionRows(store) {
  const rows = await store.rows('profileQuestion'), known = await store.known();
  return [...rows, ...(await starters()).filter((s) => !known.has(s.id)).map((s) => ({ ...s, kind: 'profileQuestion', key: 'family', owners: [], addedBy: null, starter: true }))];
}

export function createProfiles({ store, phone, today = () => localDay(), now = () => Date.now() }) {
  const me = () => phone.me.member, adult = () => phone.me.role === 'adult';
  const back = (id, was, keys) => () => store.patch(id, (b) => { const n = { ...b }; for (const k of keys) if (was[k] === undefined) delete n[k]; else n[k] = was[k]; return n; });
  // Takes back something just added. The server takes a delete only from an adult's phone, so a kid's goes to Recently Deleted.
  const unadd = (id) => () => (adult() ? store.remove(id) : store.patch(id, ({ suggestion, ...b }) => ({ ...b, active: false, gone: { state: 'deleted', at: today(), by: me() } })));
  // Changes some fields, or saves a starter question's record for the first time; returns the undo
  const change = async (id, v) => { const was = await store.get(id); await store.patch(id, (b) => { const n = { ...b, ...v }; for (const k of Object.keys(v)) if (v[k] === undefined) delete n[k]; return n; }); return back(id, was, Object.keys(v)); };

  const p = {
    canQuestion: (q) => adult() || q.by === me(),
    canNote: (g) => adult() || g.added === me(),
    // Each person answers for themselves; an adult also for kids without a phone. x: from the people list
    canAnswer: (x) => x.id === me() || (adult() && !x.login),
    // Questions in use; every answer; the suggestions still waiting; gift notes but never those about this phone's person
    async load() {
      const live = (r) => r.body.active !== false, answers = (await store.rows('profileAnswer')).filter((r) => r.owners.length === 1);
      const order = new Map((await starters()).map((s, i) => [s.id, i])), settled = new Set(answers.map((r) => r.body.suggestion).filter(Boolean));
      const at = (r) => order.get(r.id) ?? -1;
      return {
        questions: (await questionRows(store)).filter(live).sort((a, b) => at(a) - at(b) || a.body.q.localeCompare(b.body.q)).map(({ id, addedBy, body: b }) => ({ id, by: order.has(id) ? null : addedBy, q: b.q, ask: b.ask, form: b.form, opts: b.opts ?? [], topic: b.topic, ages: b.ages ?? 0, role: b.role })),
        answers: answers.filter(live).map(({ id, owners, body: { v, active, ...b } }) => ({ ...b, id, who: owners[0] })),
        suggested: (await store.rows('suggestion')).filter((r) => live(r) && r.body.what === 'answer' && !settled.has(r.id)).map(({ id, body: b }) => ({ id, about: b.about, by: b.by, topic: b.topic, q: b.q, a: b.a, at: b.at })).sort((a, b) => a.at - b.at),
        notes: (await store.rows('giftNote')).filter((r) => live(r) && !r.owners.includes(me())).map(({ id, owners, addedBy, body: b }) => ({ id, about: owners[0], added: addedBy, by: b.by, text: b.text, status: b.status, date: b.date, at: b.at })).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at),
      };
    },
    // v: { topic, q, a }. suggestion: the one it settles. Returns the undo
    async answer(who, v, questions, { suggestion, was } = {}) {
      const id = await store.put('profileAnswer', 'family', { v: V, active: true, ...P().answer(questions, v, was), date: today(), at: now(), ...(who !== me() && { by: me() }), ...(suggestion && { suggestion }) }, { owners: [who] });
      return unadd(id);
    },
    // a: the newest answer, with the older ones. A different answer is added over it, except on the day it was given:
    // then it's a correction. Its topic and question change on the older ones too.
    async changeAnswer(a, v, questions) {
      const next = P().answer(questions, v, a), undo = [], words = { topic: next.topic, q: next.q, question: next.question, form: next.form, opts: next.opts, role: next.role };
      if (next.topic !== a.topic || !P().same(next.q, a.q)) for (const x of [a, ...a.old]) undo.push(await change(x.id, words));
      if (v.a !== a.a) undo.push(a.date === today() ? await change(a.id, { a: v.a, by: a.who === me() ? undefined : me() }) : await p.answer(a.who, v, questions, { was: a }));
      return async () => { for (const f of undo.reverse()) await f(); };
    },
    async suggest(about, { topic, q, a }) { return unadd(await store.put('suggestion', 'family', { v: V, active: true, what: 'answer', about, topic, q, a, by: me(), at: now() }, { owners: [me()] })); },
    async note(about, { text, status }) { return unadd(await store.put('giftNote', 'family', { v: V, active: true, text, status, date: today(), at: now(), by: me(), ...(status === 'given' && { given: today() }) }, { owners: [about] })); },
    changeNote: async (id, v) => { const was = await store.get(id); return change(id, { ...v, given: v.status === 'given' ? was.given ?? today() : undefined }); },
    async question(v, id) {
      if (!id) return unadd(await store.put('profileQuestion', 'family', { v: V, active: true, ...v }));
      const s = (await starters()).find((x) => x.id === id);
      if (s && !(await store.known()).has(id)) await store.put('profileQuestion', 'family', s.body, { id });
      return change(id, v);
    },
  };
  return p;
}
