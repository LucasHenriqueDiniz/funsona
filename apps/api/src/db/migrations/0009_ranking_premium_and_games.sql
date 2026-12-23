-- Only new columns, tables and indexes: the Worker that was running before this one goes on working.

-- What a person wears, as JSON of the ids in packages/shared/src/cosmetics.ts.
ALTER TABLE profiles ADD COLUMN outfit TEXT;

-- The newer types of quiz. `type` has a CHECK with two of them (0001), and SQLite changes a CHECK only by making the
-- table again. A quiz of a newer type says which one here, and keeps in `type` the one that counts points like it.
ALTER TABLE quizzes ADD COLUMN game TEXT CHECK (game IN ('DUEL', 'GUESS', 'TIER'));

-- An answer hangs from the comment it answers, and goes with it.
ALTER TABLE quiz_comments ADD COLUMN parent_id TEXT REFERENCES quiz_comments(id) ON DELETE CASCADE;
CREATE INDEX idx_quiz_comments_parent_id ON quiz_comments(parent_id);

CREATE TABLE comment_likes (
  comment_id TEXT NOT NULL REFERENCES quiz_comments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (comment_id, user_id)
);
CREATE INDEX idx_comment_likes_user_id ON comment_likes(user_id);

-- The rankings of the week and of the month add up the plays since a day.
CREATE INDEX idx_quiz_results_created_at ON quiz_results(created_at);

-- What happened with each quiz, in counts and with nobody's name: visitors are in it too.
CREATE TABLE quiz_counts (
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  -- 'reached': how many plays stopped at each question, from 0; the number of questions is the end.
  -- 'result': how many plays got each result. 'pick': how many times each option was chosen, as '<question>:<option>'.
  kind TEXT NOT NULL CHECK (kind IN ('reached', 'result', 'pick')),
  key TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (quiz_id, kind, key)
) WITHOUT ROWID;
