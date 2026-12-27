-- The addresses that people gave up, when they changed theirs in the settings. The old one opens nothing and does not lead to the new
-- one, because who changes may want to leave it behind. It is kept so that nobody else takes it, or the links that are out there would
-- open another person. It goes with the account.
CREATE TABLE retired_handles (
  handle TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  retired_at TEXT NOT NULL
);

CREATE INDEX idx_retired_handles_profile_id ON retired_handles(profile_id);
