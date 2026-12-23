// The Activity Log's records. An activity (logType): { name, icon, kind: 'activity', value: time | duration | count,
// each, subjects: [{ id, name }], start }, start on a starting one nobody has changed. An entry (log): { type, name, date,
// people: [member numbers], time or min or note, subject, subjectName, at }, keeping the activity's and the subject's names
// for once they're gone. Anyone logs for anyone; a kid's phone changes only what it added (decision 140). The figures
// are js/shared/activity-figures.js. Plan: docs/plan/04-family.md (Activity log)
import { b64, randomBytes, sha256b64 } from './crypto.js';

const V = 1;
// The starting activities (decisions 57, 131). A starting one's id comes from its name, so two phones save one list.
const START = [
  { name: 'Wake-Up', icon: 'sun', value: 'time' },
  { name: 'Family Board Games', icon: 'game', value: 'count' },
  { name: 'Park Trips', icon: 'tree', value: 'count' },
  { name: 'Reading Time', icon: 'book', value: 'duration', each: true },
  { name: 'Bible Study', icon: 'bible', value: 'duration' },
  { name: 'Schoolwork', icon: 'school', value: 'duration', each: true, subjects: ['Math', 'Language Arts', 'Science', 'History', 'Spanish'].map((name) => ({ id: name, name })) },
];
let made;
const startIds = () => (made ??= Promise.all(START.map(async ({ name }) => (await sha256b64('activity|' + name)).slice(0, 32))));
const FIELDS = ['date', 'people', 'time', 'min', 'note', 'subject', 'subjectName'];

export function createActivities({ store, phone, now = () => Date.now() }) {
  const adult = () => phone.me.role === 'adult';
  // Puts some fields back as they were; one that wasn't there goes
  const back = (id, was, keys) => () => store.patch(id, (b) => { const n = { ...b }; for (const k of keys) if (was[k] === undefined) delete n[k]; else n[k] = was[k]; return n; });
  const inside = ({ who, ...v }) => ({ ...v, people: who });

  return {
    canChange: (l) => adult() || l.by === phone.me.member,
    // The activities in use, starting ones first, each with its entries, newest first; and the ids of Reading Time and Family Board Games
    async load() {
      const ids = await startIds(), at = (id) => (ids.indexOf(id) + 1 || 99), byType = new Map();
      for (const { id, addedBy, body: b } of await store.rows('log')) {
        if (b.active === false) continue;
        const l = { id, at: b.at ?? 0, by: addedBy, date: b.date, who: b.people, time: b.time, min: b.min, note: b.note, subject: b.subject, subjectName: b.subjectName };
        if (byType.has(b.type)) byType.get(b.type).push(l); else byType.set(b.type, [l]);
      }
      const list = (await store.rows('logType')).filter((r) => r.body.kind === 'activity' && r.body.active !== false).map(({ id, body: b }) => ({ id, name: b.name, icon: b.icon, kind: b.value, each: !!b.each, subjects: b.subjects ?? [],
        entries: (byType.get(id) ?? []).sort((x, y) => y.date.localeCompare(x.date) || y.at - x.at || (x.id < y.id ? 1 : -1)) }))
        .sort((a, b) => at(a.id) - at(b.id) || a.name.localeCompare(b.name));
      return { list, reading: ids[3], boardGames: ids[1] };
    },
    // On an adult's phone once it has synced: the starting activities, once. One since deleted stays deleted.
    async begin() {
      if (!adult()) return 0;
      const ids = await startIds(), known = await store.known();
      let n = 0;
      for (const [i, t] of START.entries()) if (!known.has(ids[i])) { await store.put('logType', 'family', { v: V, active: true, kind: 'activity', start: true, ...t }, { id: ids[i] }); n++; }
      return n;
    },
    // v: { date, who, time or min or note, subject, subjectName }. Returns the new entry's id
    log: (type, v) => store.put('log', 'family', { v: V, active: true, at: now(), type: type.id, name: type.name, ...inside(v) }),
    // Returns the undo
    async change(id, v) {
      const was = await store.get(id);
      await store.patch(id, (b) => ({ ...b, ...inside(v) }));
      return back(id, was, FIELDS);
    },
    // v: { name, icon, kind, each, subjects }; a subject without an id is new. Returns { id, undo }
    async save({ kind, subjects, ...v }, id) {
      const next = { ...v, value: kind, subjects: subjects.map((s) => ({ id: s.id || b64(randomBytes(6)), name: s.name })) };
      if (!id) { const made = await store.put('logType', 'family', { v: V, active: true, kind: 'activity', ...next }); return { id: made, undo: () => store.remove(made) }; }
      const was = await store.get(id);
      await store.patch(id, ({ start, ...b }) => ({ ...b, ...next }));
      return { id, undo: back(id, was, [...Object.keys(next), 'start']) };
    },
  };
}
