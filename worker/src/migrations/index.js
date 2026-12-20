// The ordered list of database updates (migrations). Each applies by itself on the first request
// after a deploy (gate.js); /ops shows them and can apply a pending one again. Adding one means a
// new numbered file beside this one AND its line here. At most one per branch; a file on main is
// never edited, not even a comment (its checksum is how drift is found); only add, never drop or
// rewrite live data. Plan: CLAUDE.md rule 1, docs/sessions/S06a-hosting.md
import usage from './0001_usage.js';

export const MIGRATIONS = [
  { id: '0001', name: 'usage', sql: usage },
];
