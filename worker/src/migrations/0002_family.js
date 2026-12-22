// The family, its members and phones, the locked copies of keys, records and their history. The server
// can't open any of it: names, amounts, dates and notes are inside `ct`, locked on a phone.
// Plan: docs/plan/09-keys-and-phones.md, docs/plan/10-write-rules-and-history.md
export default `
CREATE TABLE IF NOT EXISTS setup_code (
  one INTEGER PRIMARY KEY CHECK (one = 1),
  hash TEXT NOT NULL,                       -- the code /ops showed, hashed; needed once, to set up the family
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS family (
  one INTEGER PRIMARY KEY CHECK (one = 1),  -- one family per site
  id TEXT NOT NULL,
  seq INTEGER NOT NULL DEFAULT 0,           -- goes up with every saved change; phones ask for what's after theirs
  lookup_hash TEXT NOT NULL,                -- finds the family from the recovery code; can't open anything
  lock TEXT NOT NULL,                       -- the code's lock-only key, sealed with the money key
  drop_public TEXT NOT NULL,                -- the drop box: anyone can lock with this half
  drop_private TEXT NOT NULL,               -- the opening half, sealed with the money key
  adding_until INTEGER NOT NULL DEFAULT 0,  -- a new phone may ask to join until then
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,                      -- a random member number; names are in the locked people list
  role TEXT NOT NULL CHECK (role IN ('adult', 'kid')),
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS phones (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  member TEXT REFERENCES members(id),       -- null while it waits for an adult
  created_at INTEGER NOT NULL,
  approved_at INTEGER,
  last_sync_at INTEGER,
  removed_at INTEGER
);

-- Each change to who holds keys, numbered. Two at the same moment want the same number, so one of them
-- fails whole and starts again. Also what the other adult's notice is made from.
CREATE TABLE IF NOT EXISTS roster_log (
  n INTEGER PRIMARY KEY,
  what TEXT NOT NULL,                       -- setup, member, added, removed, recovered, code
  member TEXT,                              -- whose phone, or the new member
  phone TEXT,
  by_member TEXT,
  at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS key_versions (
  name TEXT PRIMARY KEY,                    -- family, kidsMoney, money
  version INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS key_chain (
  name TEXT NOT NULL,
  version INTEGER NOT NULL,
  data TEXT NOT NULL,                       -- the key before this one, locked with this one
  PRIMARY KEY (name, version)
);
CREATE TABLE IF NOT EXISTS key_wraps (
  name TEXT NOT NULL,
  holder TEXT NOT NULL,                     -- a phone's id, or 'recovery'
  data TEXT NOT NULL,                       -- the current key, locked for that holder
  PRIMARY KEY (name, holder)
);

CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  seq INTEGER NOT NULL,
  kind TEXT NOT NULL,
  key_name TEXT NOT NULL,
  key_version INTEGER NOT NULL,
  owners TEXT NOT NULL,                     -- member numbers, a JSON list
  added_by TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  hlc TEXT NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  ct TEXT,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS records_by_seq ON records (seq);
CREATE INDEX IF NOT EXISTS records_by_kind ON records (kind);

CREATE TABLE IF NOT EXISTS history (
  record TEXT NOT NULL,
  hlc TEXT NOT NULL,
  key_name TEXT NOT NULL,
  key_version INTEGER NOT NULL,
  owners TEXT NOT NULL,                     -- as they were: they're part of that version's lock
  changed_by TEXT NOT NULL,
  ct TEXT NOT NULL,
  saved_at INTEGER NOT NULL,
  PRIMARY KEY (record, hlc)
);

CREATE TABLE IF NOT EXISTS usage (
  month TEXT PRIMARY KEY,
  requests INTEGER NOT NULL,
  rows_read INTEGER NOT NULL,
  rows_written INTEGER NOT NULL
);
`;
