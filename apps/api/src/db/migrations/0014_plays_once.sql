-- A play that the browser sends again, because the answer to the first time did not arrive, counts once.

-- The code that the browser gave to the play. NULL is a play from before the codes.
ALTER TABLE quiz_results ADD COLUMN play_id TEXT;

CREATE UNIQUE INDEX idx_quiz_results_play_id ON quiz_results(user_id, play_id) WHERE play_id IS NOT NULL;

-- The plays of who has no account, which have no row of their own: only the code, for what they add to the numbers of the quiz.
-- apps/api/src/lib/retention.ts deletes them.
CREATE TABLE visitor_plays (
  play_id TEXT PRIMARY KEY,
  times INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_visitor_plays_created_at ON visitor_plays(created_at);
