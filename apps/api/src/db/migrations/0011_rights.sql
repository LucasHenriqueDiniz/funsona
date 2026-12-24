-- Whether a quiz is about somebody else's work or brand, as its author answered. Null when nobody asked: the catalogue, and
-- what was published before the question. packages/shared/src/listing.ts says what the answer changes.
ALTER TABLE quizzes ADD COLUMN others_work INTEGER;

-- Who asked for something of theirs to be taken down. The request itself is a report, with the reason 'rights', so it waits in
-- the same queue. This is apart because only an admin reads it, and it is deleted 180 days after the report closes
-- (apps/api/src/lib/retention.ts), as /privacy says.
CREATE TABLE rights_requests (
  report_id TEXT PRIMARY KEY REFERENCES content_reports(id) ON DELETE CASCADE,
  link TEXT NOT NULL,   -- the page or the picture, as it was typed
  who TEXT NOT NULL,
  email TEXT,           -- only when the person wants to be answered
  created_at TEXT NOT NULL
);

CREATE INDEX idx_rights_requests_created_at ON rights_requests(created_at);
