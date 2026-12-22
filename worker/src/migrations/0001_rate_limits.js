// Attempt counters, so a password or code can't be guessed at speed. Plan: docs/plan/01-architecture.md
export default `
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,             -- what is limited, and a keyed hash of the address; never the address
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
`;
