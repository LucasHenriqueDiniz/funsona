-- Reports without an account, the messages of the contact form, and an agent that helps to moderate.

ALTER TABLE content_reports ADD COLUMN details TEXT;
-- Who reported without an account: the keyed hash of the address that write_limits uses. Gone when the report closes.
ALTER TABLE content_reports ADD COLUMN visitor_key TEXT;
CREATE UNIQUE INDEX idx_content_reports_unique_visitor
  ON content_reports(target_type, target_id, visitor_key)
  WHERE resolved_at IS NULL AND visitor_key IS NOT NULL;

-- The API deletes them 180 days after they arrive (apps/api/src/lib/retention.ts), and /privacy says so.
CREATE TABLE contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL,
  handled_at TEXT
);

CREATE INDEX idx_contact_messages_created_at ON contact_messages(created_at);

-- A key an admin gives to an agent. The key is shown once; here there is only its SHA-256.
CREATE TABLE moderation_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  hash TEXT UNIQUE NOT NULL,
  created_by TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

-- Everything moderation did, with what it takes to undo it.
CREATE TABLE moderation_actions (
  id TEXT PRIMARY KEY,
  key_id TEXT REFERENCES moderation_keys(id) ON DELETE SET NULL, -- the agent's key, or null when an admin did it
  admin_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK (action IN ('hide', 'restore', 'dismiss')),
  target_type TEXT NOT NULL CHECK (target_type IN ('comment', 'quiz')),
  target_id TEXT NOT NULL,
  note TEXT,
  was_hidden INTEGER NOT NULL,  -- how the content was before: 0 public, 1 hidden, 2 a quiz its author had taken back
  report_ids TEXT NOT NULL,     -- JSON: the reports it closed
  created_at TEXT NOT NULL,
  undone_at TEXT
);

CREATE INDEX idx_moderation_actions_created_at ON moderation_actions(created_at);
