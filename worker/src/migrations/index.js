// The ordered migration list. A new migration is a numbered file beside this one and a line here.
// At most one per branch; only add tables, columns and indexes; never edit a file that is on main,
// not even a comment in it (its checksum is how drift is found). They apply by themselves (gate.js).
// Plan: docs/plan/01-architecture.md
import rateLimits from './0001_rate_limits.js';
import family from './0002_family.js';
import bank from './0003_bank.js';
import moves from './0004_moves.js';

export const MIGRATIONS = [
  { id: '0001', name: 'rate_limits', sql: rateLimits },
  { id: '0002', name: 'family', sql: family },
  { id: '0003', name: 'bank', sql: bank },
  { id: '0004', name: 'moves', sql: moves },
];
