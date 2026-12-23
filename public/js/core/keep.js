// Archiving, deleting and restoring, for each kind of record the app has so far (accounts, people, typed transactions, categories, businesses, meals, activities and their entries, profile answers and questions, gift notes, finished games). Both are kept
// inside the locked record: active off, and `gone` with which it was, the day, who did it, and what it went along
// with. The server drops a deleted record's contents at once, so it's really deleted there only after its 30 days.
// Screens: js/pages/keep.js. The prototype's rules: public/prototype/js/records.js.
// Plan: docs/plan/10-write-rules-and-history.md (Archiving and deleting; decisions 148-152)
import { inOrder, localDay } from './people.js';
import { fixedIds } from './transactions.js';
import { best } from './dinner.js';
import { questionRows } from './profiles.js';

export const KEEP_DAYS = 30;
const days = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
// 'Dec 19', as the screens write it
const day = (s) => new Date(s + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const KINDS = { account: { label: 'Account', icon: 'bank' }, person: { label: 'Person', icon: 'family' }, transaction: { label: 'Transaction', icon: 'transfer' }, category: { label: 'Category', icon: 'coin' }, business: { label: 'Business', icon: 'store' }, meal: { label: 'Meal', icon: 'fork' }, logType: { label: 'Activity Type', icon: 'chart' }, log: { label: 'Activity', icon: 'chart' }, giftNote: { label: 'Gift note', icon: 'gift' }, profileAnswer: { label: 'Answer', icon: 'quiz' }, profileQuestion: { label: 'Question', icon: 'quiz' }, gameRound: { label: 'Guessing Game', icon: 'trophy' } };
const nameOf = { giftNote: (b) => b.text, profileAnswer: (b) => b.q, profileQuestion: (b) => b.ask ?? b.q, gameRound: (b) => `Guessing Game, ${day(b.date)}` };

export function createKeep({ store, family, phone, money, today = () => localDay() }) {
  // Everything the rules look at, opened once
  async function world() {
    const order = inOrder(family.look()?.members ?? []);
    const [account, person, txs, links] = [await store.rows('account'), (await store.rows('person')).filter((r) => r.body.household).sort((a, b) => order(a.body, b.body)), await store.rows('transaction'), await store.rows('bankLink')];
    const known = [...(await store.known()).entries()].map(([id, r]) => ({ id, ...r })).filter((r) => !r.deleted);
    const w = { meal: await store.rows('meal'), dinner: await store.rows('dinner'), logType: (await store.rows('logType')).filter((r) => r.body.kind === 'activity'), log: await store.rows('log'), giftNote: await store.rows('giftNote'), profileAnswer: await store.rows('profileAnswer'), profileQuestion: await questionRows(store), suggestion: await store.rows('suggestion'), gameRound: await store.rows('gameRound'), account, person, category: await store.rows('category'), business: await store.rows('business'), fixed: await fixedIds(), transaction: txs.filter((t) => t.body.source === 'typed'), txs, links, known, find: (kind, id) => w[kind].find((r) => r.id === id), who: (member) => person.find((r) => r.body.member === member) };
    return w;
  }
  const live = (r) => r.body.active !== false;
  const phoned = (member) => family.look()?.members.find((m) => m.id === member)?.hasPhone;
  const onList = (r) => family.look()?.members.some((m) => m.id === r.body.member);

  // A category any transaction or business is in, archived ones too, is only ever archived. A business may always be
  // deleted: another takes its place in whatever names it first (businesses.js, merge)
  const inCat = (id) => ({ body: b }) => b.category === id || [b.pick?.[0], ...(b.parts ?? []), ...(b.pick?.[0].parts ?? [])].some((x) => x?.category === id);
  // Nobody archives themselves, and a person's phone goes first
  const canArchive = (kind, r) => kind !== 'person' || (r.body.member !== phone.me.member && !phoned(r.body.member));
  // An account only when it was added by hand and nothing points at it; a person only when no record names
  // them. Only typed transactions are ever here; the bank's are never archived or deleted.
  const canDelete = (w, kind, r) => (['transaction', 'business', 'meal', 'logType', 'log', 'giftNote', 'profileAnswer', 'profileQuestion', 'gameRound'].includes(kind) ? true : kind === 'category' ? !w.txs.some(inCat(r.id)) && !w.business.some((b) => b.body.category === r.id) : kind === 'account' ? !w.links.some((l) => l.body.account === r.id) && !w.txs.some((t) => t.body.account === r.id)
    : !w.known.some((k) => k.id !== r.id && (k.owners.includes(r.body.member) || k.addedBy === r.body.member || k.changedBy === r.body.member))
      && !w.meal.some((m) => m.body.likes?.includes(r.body.member)) && !w.dinner.some((d) => d.body.cook?.includes(r.body.member) || d.body.helpers?.includes(r.body.member)) && !w.log.some((l) => l.body.people.includes(r.body.member)) && !w.suggestion.some((s) => s.body.about === r.body.member) && !w.gameRound.some((g) => g.body.subject === r.body.member || g.body.scores.some((s) => s.lead === r.body.member || s.with.includes(r.body.member))));

  // The nights still to come that a record is on, each with its links to settle: a night may go without any of them
  const isAdult = (m) => family.look()?.members.find((x) => x.id === m)?.role === 'adult';
  const nights = (w) => [...best(w.dinner, isAdult).values()].filter((r) => r.body.date >= today()).sort((a, b) => a.body.date.localeCompare(b.body.date));
  const nightRef = (r, more) => ({ dinner: r.id, kind: 'dinner', id: r.id, date: r.body.date, none: true, too: false, ...more });
  const onNights = (w, member) => nights(w).flatMap((r) => [['cook', 'Cook'], ['helpers', 'Helper']].filter(([field]) => r.body[field]?.includes(member)).map(([field, what]) => nightRef(r, { field, member, what,
    options: w.person.filter((p) => live(p) && onList(p) && !r.body[field].includes(p.body.member)).map((p) => ({ id: p.body.member, label: p.body.name })) })));

  // The one owner of an account who has to be settled, and who may take their place
  function ownerRef(w, acct, member) {
    const order = money.ordered(acct), rest = order.filter((o) => o !== member);
    const options = w.person.filter((p) => live(p) && onList(p) && !order.includes(p.body.member)).map((p) => ({ id: p.body.member, label: p.body.name }));
    const none = rest.length > 0;
    return { account: acct.id, member, what: 'Owner', options, none, too: !none };
  }

  const k = {
    canArchive, KINDS,
    async can(kind, id) { const w = await world(), r = w.find(kind, id); return { archive: canArchive(kind, r) && !w.fixed.has(id), del: canDelete(w, kind, r) }; },
    // What has to be settled before a record goes: the active accounts a person owns
    // and the coming nights they cook or help, the coming nights that have a meal or a business, or the businesses in a category
    async uses(kind, id) {
      if (!['person', 'meal', 'business', 'category'].includes(kind)) return [];
      const w = await world(), others = (l) => l.filter((x) => live(x) && x.id !== id).map((x) => ({ id: x.id, label: x.body.name })).sort((a, b) => a.label.localeCompare(b.label));
      if (kind === 'business') return nights(w).filter((r) => r.body.business === id).map((r) => nightRef(r, { field: 'business', what: 'Eating Out', options: others(w.business) }));
      if (kind === 'category') return w.business.filter((b) => live(b) && b.body.category === id).map((b) => ({ business: b.id, kind: 'business', id: b.id, name: b.body.name, what: 'Category', none: true, too: false, options: others(w.category) }));
      if (kind === 'meal') {
        return nights(w).filter((r) => r.body.meal === id).map((r) => nightRef(r, { field: 'meal', what: 'Meal', options: others(w.meal) }));
      }
      const { member } = w.find(kind, id).body;
      return [...w.account.filter((a) => live(a) && a.owners.includes(member)).map((a) => ({ ...ownerRef(w, a, member), kind: 'account', id: a.id, name: a.body.name, owners: money.ordered(a), acct: { kind: a.body.kind, name: a.body.name, bank: Math.abs(a.body.balance) } })), ...onNights(w, member)];
    },
    // What a record coming back points at that is itself archived or deleted: an account's owners, an entry's activity
    async missing(kind, id) {
      const w = await world();
      if (kind === 'log') { const t = w.find('logType', w.find(kind, id).body.type); return !t || live(t) ? [] : [{ kind: 'logType', id: t.id, name: t.body.name, what: 'Activity', options: [], none: false, too: true }]; }
      if (kind !== 'account') return [];
      const a = w.find(kind, id);
      return money.ordered(a).map((o) => w.who(o)).filter((p) => p && !live(p)).map((p) => ({ ...ownerRef(w, a, p.body.member), kind: 'person', id: p.id, name: p.body.name, too: true }));
    },
    // choices: [{ ref, v }], v a member number, 'none' or 'too'; also: [{ kind, id }] that go or come back with it.
    // Both return the undo.
    remove: (item, state, choices = [], also = []) => settle(choices, async (w, undo) => {
      for (const x of [item, ...also]) {
        const r = w.find(x.kind, x.id), gone = { state: x === item ? state : 'archived', at: today(), by: phone.me.member, ...(x !== item && { root: item.id }) };
        await flag(x.kind, r, { ...r.body, active: false, gone }, undo);
      }
    }),
    restore: (item, choices = [], also = []) => settle(choices, async (w, undo) => {
      const back = [item, ...also], all = Object.keys(KINDS).flatMap((kind) => w[kind].map((r) => ({ kind, id: r.id, root: r.body.gone?.root })));
      for (const x of back) back.push(...all.filter((y) => y.root === x.id && !back.some((z) => z.id === y.id))); // what went with it
      for (const x of back) {
        const r = w.find(x.kind, x.id), { gone, gave, ...body } = r.body;
        await flag(x.kind, r, { ...body, active: true }, undo);
        const to = gave && w.find('business', gave.to); // the business that took its place gives its charge descriptors back
        if (!to) continue;
        const was = { words: to.body.words, online: to.body.online };
        await store.patch(to.id, (b) => ({ ...b, words: (b.words ?? []).filter((d) => !gave.words.includes(d)), online: (b.online ?? []).filter((d) => !gave.online.includes(d)) }));
        undo.push(() => store.patch(to.id, (b) => ({ ...b, ...was })), () => store.patch(r.id, (b) => ({ ...b, gave })));
      }
    }),
    // An archived record deleted from the list
    toDeleted: (item) => settle([], async (w, undo) => { const r = w.find(item.kind, item.id); await flag(item.kind, r, { ...r.body, gone: { state: 'deleted', at: today(), by: phone.me.member } }, undo); }),

    // Adults' accounts that these choices would open to the kids: [{ name, owners }]
    async opens(choices) {
      const w = await world(), after = new Map();
      for (const { ref, v } of choices) if (ref.account && v !== 'too') after.set(ref.account, swapped(after.get(ref.account) ?? money.ordered(w.find('account', ref.account)), ref.member, v));
      return [...after].map(([id, owners]) => ({ a: w.find('account', id), owners })).filter(({ a, owners }) => a.key === 'money' && money.keyFor(owners) !== 'money').map(({ a, owners }) => ({ name: a.body.name, owners }));
    },

    // Settings › Archived & Deleted, newest first
    async list() {
      const w = await world(), t = today();
      return Object.keys(KINDS).flatMap((kind) => w[kind].filter((r) => !live(r) && (kind !== 'log' || w.find('logType', r.body.type))
        && !(kind === 'giftNote' && r.owners.includes(phone.me.member)) // hidden from the person it's about (decision 11)
        && !(kind === 'profileAnswer' && r.body.gone?.root)).map((r) => {
        const g = r.body.gone ?? { state: 'archived', at: t };
        return { kind, id: r.id, hlc: w.known.find((k) => k.id === r.id).hlc, state: g.state, name: kind === 'log' ? `${w.find('logType', r.body.type).body.name}, ${day(r.body.date)}` : nameOf[kind]?.(r.body) ?? r.body.name, at: g.at, by: w.who(g.by)?.body.name ?? '', left: KEEP_DAYS - days(g.at, t), del: g.state === 'archived' && canDelete(w, kind, r),
          ...((kind === 'category' || kind === 'logType') && { icon: r.body.icon }), ...(kind === 'log' && { people: r.body.people }), ...(['giftNote', 'profileAnswer'].includes(kind) && { people: r.owners }),
          ...(kind === 'account' && { account: { kind: r.body.kind, owners: money.ordered(r) } }) };
      })).filter((e) => e.state !== 'deleted' || e.left > 0).sort((a, b) => b.at.localeCompare(a.at) || (a.hlc < b.hlc ? 1 : -1));
    },
    // Deleted ones past their 30 days, on an adult's phone after it has synced. Returns how many.
    async expire() {
      if (phone.me.role !== 'adult') return 0;
      let n = 0;
      for (const kind of Object.keys(KINDS)) for (const r of await store.rows(kind)) if (r.body.gone?.state === 'deleted' && days(r.body.gone.at, today()) >= KEEP_DAYS) {
        await store.remove(r.id); n++;
        if (kind === 'logType') for (const l of await store.rows('log')) if (l.body.type === r.id) { await store.remove(l.id); n++; } // its entries go with it
        if (kind === 'gameRound') for (const x of await store.rows('gameGuess')) if (x.id === r.body.game || x.body.game === r.body.game) { await store.remove(x.id); n++; } // what was played goes with its scores
        if (kind === 'profileAnswer') { // the older ones go with it, and the suggestion it settled, which would wait again
          for (const x of await store.rows(kind)) if (x.body.gone?.root === r.id) { await store.remove(x.id); n++; if (x.body.suggestion) await store.remove(x.body.suggestion); }
          if (r.body.suggestion) await store.remove(r.body.suggestion);
        }
      }
      return n;
    },
    // People by member number, archived ones too, for names on what is archived
    everyone: async () => (await store.rows('person')).filter((r) => r.body.household).map((r) => ({ ...r.body, id: r.body.member, adult: family.look()?.members.find((m) => m.id === r.body.member)?.role === 'adult' })),
  };

  const swapped = (owners, member, v) => (v === 'none' ? owners.filter((o) => o !== member) : owners.map((o) => (o === member ? v : o)));
  async function flag(kind, r, body, undo) {
    await store.put(kind, r.key, body, { id: r.id, owners: r.owners });
    undo.push(async () => {
      const [now] = (await store.rows(kind)).filter((x) => x.id === r.id);
      if (!now) return;
      const { gone, active, ...rest } = now.body;
      await store.put(kind, now.key, { ...rest, active: r.body.active, ...(r.body.gone && { gone: r.body.gone }) }, { id: r.id, owners: now.owners });
    });
  }
  // The owners picked first, then the records themselves
  async function settle(choices, work) {
    const undo = [];
    const back = async () => { for (const f of undo.reverse()) await f(); };
    // One that moves to the other key needs a connection: if it fails, what was already done is undone
    try {
      for (const { ref, v } of choices) {
        if (v === 'too') continue;
        if (ref.business) {
          const { category } = await store.get(ref.business);
          await store.patch(ref.business, (x) => ({ ...x, category: v === 'none' ? undefined : v }));
          undo.push(() => store.patch(ref.business, (x) => ({ ...x, category })));
          continue;
        }
        if (ref.dinner) {
          const b = await store.get(ref.dinner), was = { [ref.field]: b[ref.field], ...(ref.field === 'meal' && { name: b.name }) };
          const now = ref.field === 'meal' ? { meal: v === 'none' ? null : v, name: v === 'none' ? '' : (await store.get(v)).name } : ref.field === 'business' ? { business: v === 'none' ? null : v } : { [ref.field]: swapped(was[ref.field], ref.member, v) };
          await store.patch(ref.dinner, (x) => ({ ...x, ...now }));
          undo.push(() => store.patch(ref.dinner, (x) => ({ ...x, ...was })));
          continue;
        }
        const a = (await store.rows('account')).find((r) => r.id === ref.account), was = money.ordered(a);
        await money.change(a.id, { owners: swapped(was, ref.member, v) });
        undo.push(() => money.change(a.id, { owners: was }));
      }
    } catch (e) { await back(); throw e; }
    await work(await world(), undo);
    return back;
  }
  return k;
}
