-- How many writes one person made in the window that is open now, one row per person and limit.
-- Only apps/api/src/lib/write-limit.ts uses it. It deletes expired rows on every write, so the table
-- holds open windows and nothing older.
CREATE TABLE write_limits (
  key TEXT PRIMARY KEY,       -- '<limit>:<profile id>', or '<limit>:<keyed hash of the address>' for a visitor
  count INTEGER NOT NULL,
  expires_at INTEGER NOT NULL -- Unix time in milliseconds
);

CREATE INDEX idx_write_limits_expires_at ON write_limits(expires_at);
