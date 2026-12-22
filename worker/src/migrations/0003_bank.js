// The family's one SimpleFIN connection, and the last answer from the banks. The access address is locked
// with the BANK_KEY secret; the answer is locked with the drop box, which only adults' phones can open.
// Plan: docs/plan/03-money.md (SimpleFIN)
export default `
CREATE TABLE IF NOT EXISTS bank_connection (
  one INTEGER PRIMARY KEY CHECK (one = 1),  -- one connection per family (decision 33)
  access_ct TEXT NOT NULL,                  -- the access address, AES-GCM with BANK_KEY
  time_zone TEXT NOT NULL,                  -- for checking at about 6 am, 11 am, 4 pm and 9 pm
  minute INTEGER NOT NULL,                  -- a random minute in the hour, so checks don't all land at :00
  created_at INTEGER NOT NULL,
  next_check_at INTEGER NOT NULL,
  last_check_at INTEGER,
  last_ok_at INTEGER,
  check_day TEXT,                           -- YYYY-MM-DD (UTC) the counts below are for
  checks_today INTEGER NOT NULL DEFAULT 0,
  fails_today INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',       -- new | ok | warning | failed | renew | disabled | nokey
  last_accounts INTEGER,                    -- accounts in the last answer that was kept
  last_codes TEXT                           -- SimpleFIN's error codes in the last answer, like "act.failed ×2"
);

CREATE TABLE IF NOT EXISTS bank_snapshot (
  one INTEGER PRIMARY KEY CHECK (one = 1),
  fetched_at INTEGER NOT NULL,
  data TEXT NOT NULL                        -- JSON { epk, iv, ct }, locked for the drop box
);
`;
