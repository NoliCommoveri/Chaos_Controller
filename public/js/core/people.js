// The people list: each person's locked record (name, birthday, color, and names for their phones) matched with
// the server's plain roster (role, and whether they have a phone). Plan: docs/plan/02-data-model.md (People)
const V = 1;
export const localDay = (ms = Date.now()) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const ageOn = (b, t) => { const [y, m, d] = b.split('-').map(Number), [Y, M, D] = t.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };

// The order people are listed in everywhere: adults as they were added, then kids, oldest first
export const inOrder = (members) => {
  const at = new Map(members.map((m, n) => [m.id, { n, adult: m.role === 'adult' }])), of = (p) => at.get(p.member) ?? { n: 0, adult: false };
  return (a, b) => of(b).adult - of(a).adult || (of(a).adult ? of(a).n - of(b).n : 0) || (a.birthday || '9').localeCompare(b.birthday || '9') || a.name.localeCompare(b.name);
};

export function createPeople({ store, family }) {
  const recs = () => store.list('person');
  const p = {
    // Household members
    async list(today = localDay()) {
      const look = family.look();
      if (!look) return []; // not one answer from the server yet
      const roles = new Map(look.members.map((m) => [m.id, m]));
      return (await recs()).filter((r) => r.household && roles.has(r.member))
        .map((r) => ({ ...r, adult: roles.get(r.member).role === 'adult', login: roles.get(r.member).hasPhone, age: roles.get(r.member).role === 'adult' || !r.birthday ? undefined : ageOn(r.birthday, today) }))
        .sort(inOrder(look.members));
    },
    addMe: (member, { name, birthday, color }) => store.put('person', 'family', { v: V, household: true, member, name, birthday, color, phones: {}, active: true }),
    // A member number without a person is one whose name never got saved (the app closed in between): used first
    async newMember(role) {
      await family.refresh();
      const named = new Set((await store.list('person', { archived: true })).map((r) => r.member));
      return family.look().members.find((m) => m.role === role && !named.has(m.id))?.id ?? await family.addMember(role);
    },
    async add({ role, name, birthday, color }) { return p.addMe(await p.newMember(role), { name, birthday, color }); },
    async change(id, fields) { const { id: _, ...body } = await store.get(id); await store.put('person', 'family', { ...body, ...fields }, { id }); },
    // Picking a color someone else has swaps the two
    async edit(id, { name, birthday, color }) {
      const all = await recs(), me = all.find((r) => r.id === id), other = all.find((r) => r.id !== id && r.color === color);
      if (other && me.color !== color) await p.change(other.id, { color: me.color });
      await p.change(id, { name, birthday, color });
    },
    // Names stay after a phone is removed, so the notice about it can say which one it was
    async namePhone(member, phone, name) { const r = (await recs()).find((x) => x.member === member); await p.change(r.id, { phones: { ...r.phones, [phone]: name } }); },
    phoneName: (people, member, phone) => { const r = people.find((x) => x.member === member); return r?.phones?.[phone] ?? (r ? `${r.name}'s phone` : 'Phone'); },
    // Phones added or removed by the other adult since `seen`, and any added with the recovery code
    news(people, me, seen) {
      return (family.look().log ?? []).filter((l) => l.n > seen && l.phone !== me.phone && (l.what === 'recovered' || (l.by !== me.member && (l.what === 'added' || l.what === 'removed'))))
        .map((l) => ({ text: `${p.phoneName(people, l.member, l.phone)} ${l.what === 'removed' ? 'removed' : 'added'}`, by: people.find((x) => x.member === l.by)?.name ?? '', date: localDay(l.at) }));
    },
  };
  return p;
}
