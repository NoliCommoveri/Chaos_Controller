// Moving records between keys: the re-locked parts, set aside until one last step swaps them all in, and where a
// record left the kids' key, so their phones are told it's gone.
// Plan: docs/plan/09-keys-and-phones.md (When a record changes keys)
export default `
ALTER TABLE records ADD COLUMN left_seq INTEGER; -- the family's count when it last left the kids' keys
CREATE INDEX IF NOT EXISTS records_by_left ON records (left_seq);

CREATE TABLE IF NOT EXISTS move_parts (
  move TEXT NOT NULL,                       -- the phone's id and its number for this move
  record TEXT NOT NULL,
  hlc TEXT NOT NULL,
  is_new INTEGER NOT NULL,                  -- 1: what the record becomes; 0: an earlier version, locked again
  base TEXT,                                -- the version a new one was made from
  key_name TEXT NOT NULL,
  key_version INTEGER NOT NULL,
  owners TEXT,                              -- on a new one; an earlier version keeps its own
  ct TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (move, record, hlc)
);
CREATE INDEX IF NOT EXISTS move_parts_by_time ON move_parts (created_at);

CREATE TABLE IF NOT EXISTS moves (
  id TEXT PRIMARY KEY,                      -- finished ones, so asking twice does it once
  ok INTEGER NOT NULL CHECK (ok = 1),       -- a check that fails writes 0 here, which undoes the whole swap
  at INTEGER NOT NULL
);
`;
