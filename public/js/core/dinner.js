// The dinner planner's meals and nights. A meal: { name, tags, likes: [member numbers], notes }. A dinner is one
// night: { date, meal, name, out, business, place, cook, helpers, at }, out when the family eats out (decision 170), at a
// business, by its id, or a place as typed when it isn't on the list (decision 193), keeping the meal's name for once the meal is gone for good. Two
// phones may each save one for the same night, so a night shows the best of its records (best, below), and clearing
// it puts them away. A kid's phone may change only what it added, so what it adds to a night an adult has begun is a
// record of its own. What it looks like is js/shared/views-dinner.js. Plan: docs/plan/04-family.md (Dinner planner),
// docs/plan/10-write-rules-and-history.md
const V = 1;

// The one record each night shows, by date: one that's set, then an adult's over a kid's; of two adults' the newest,
// of two kids' the first, since that night was no longer open.
export function best(rows, isAdult) {
  const out = new Map(), set = (r) => !!(r.body.meal || r.body.out);
  const over = (a, b) => {
    const am = set(a), bm = set(b), aa = isAdult(a.addedBy), ba = isAdult(b.addedBy);
    if (am !== bm) return am;
    if (aa !== ba) return aa;
    if (a.body.at !== b.body.at) return aa === a.body.at > b.body.at;
    return a.id < b.id;
  };
  for (const r of rows) if (r.body.active !== false && (!out.has(r.body.date) || over(r, out.get(r.body.date)))) out.set(r.body.date, r);
  return out;
}

export function createDinner({ store, phone, family, now = () => Date.now() }) {
  const isAdult = (m) => family.look()?.members.find((x) => x.id === m)?.role === 'adult';
  const me = () => phone.me.member, adult = () => phone.me.role === 'adult';
  // One change at a time, so two quick taps on a night both count
  let last = Promise.resolve();
  const inTurn = (fn) => { const run = last.then(fn); last = run.catch(() => {}); return run; };
  const shown = async (date) => best((await store.rows('dinner')).filter((r) => r.body.date === date), isAdult).get(date);
  const mayChange = (r) => adult() || r.addedBy === me();

  return {
    // A kid sets a dinner on an open night and changes the ones they set; an adult changes any (decision 141)
    canSet: (d) => adult() || !(d.m || d.out) || d.by === me(),
    canChange: (m) => adult() || m.by === me(),
    // The meals in use, and every night with something on it, by date. A past night still names an archived meal.
    async load() {
      const all = new Map((await store.rows('meal')).map(({ id, addedBy, body: b }) => [id, { id, by: addedBy, name: b.name, tags: b.tags ?? [], likes: b.likes ?? [], sub: b.notes, active: b.active !== false }]));
      const nights = {}, biz = new Map((await store.rows('business')).map((b) => [b.id, b.body.name]));
      for (const [date, { addedBy, body: b }] of best(await store.rows('dinner'), isAdult)) nights[date] = { date, by: addedBy, out: !!b.out, business: biz.has(b.business) ? b.business : null, place: biz.get(b.business) ?? b.place ?? '', cook: b.cook, helpers: b.helpers, m: b.meal ? all.get(b.meal) ?? { id: b.meal, name: b.name, tags: [], likes: [] } : null };
      return { meals: [...all.values()].filter((m) => m.active), nights };
    },
    // n: { meal: its id }, { out: the place, or '', and business: its id }, or { cook or helpers: fn(who it is now) }. Returns the undo, or null when the night was
    // set by someone else in the meantime.
    set: (date, n) => inTurn(async () => {
      const cur = await shown(date), was = cur?.body ?? { cook: [], helpers: [] };
      if ((cur?.body.meal || cur?.body.out) && !mayChange(cur)) return null;
      const next = {};
      if (n.meal) Object.assign(next, { meal: n.meal, name: (await store.get(n.meal)).name, out: false, place: '', business: null });
      if (n.out != null) Object.assign(next, { meal: null, name: '', out: true, place: n.business ? '' : n.out, business: n.business ?? null, cook: [], helpers: [] });
      for (const k of ['cook', 'helpers']) if (n[k]) next[k] = n[k](was[k]);
      if (cur && mayChange(cur)) {
        await store.patch(cur.id, (b) => ({ ...b, ...next }));
        const before = Object.fromEntries(Object.keys(next).map((k) => [k, was[k] ?? null]));
        return () => store.patch(cur.id, (b) => ({ ...b, ...before }));
      }
      const id = await store.put('dinner', 'family', { v: V, active: true, date, meal: null, name: '', out: false, place: '', cook: was.cook, helpers: was.helpers, at: now(), ...next });
      return () => store.patch(id, (b) => ({ ...b, active: false }));
    }),
    // On an adult's phone: nights whose typed place is on the list now, under a name every phone can read, name it.
    // Returns how many changed.
    link: () => inTurn(async () => {
      if (!adult()) return 0;
      const { squash } = globalThis.CC.charges, biz = new Map((await store.rows('business')).filter((b) => b.key === 'kidsMoney' && b.body.active !== false).map((b) => [squash(b.body.name), b.id]));
      let n = 0;
      for (const r of await store.rows('dinner')) {
        const id = r.body.out && !r.body.business && squash(r.body.place) && biz.get(squash(r.body.place));
        if (id && await store.patch(r.id, (b) => (b.out && !b.business ? { ...b, business: id, place: '' } : null))) n++;
      }
      return n;
    }),
    clear: (date) => inTurn(async () => {
      const ids = (await store.rows('dinner')).filter((r) => r.body.date === date && r.body.active !== false && mayChange(r)).map((r) => r.id);
      const all = async (active) => { for (const id of ids) await store.patch(id, (b) => ({ ...b, active })); };
      await all(false);
      return () => all(true);
    }),
    // A new meal's id
    add: ({ name, tags, likes, sub }) => store.put('meal', 'family', { v: V, active: true, name, tags, likes, notes: sub ?? '' }),
    // Returns the undo
    async change(id, { name, tags, likes, sub }) {
      const was = await store.get(id);
      await store.patch(id, (b) => ({ ...b, name, tags, likes, notes: sub ?? '' }));
      return () => store.patch(id, (b) => ({ ...b, name: was.name, tags: was.tags, likes: was.likes, notes: was.notes }));
    },
  };
}
