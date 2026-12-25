-- The challenge of the day: one quiz, the same for everybody.

-- Which quiz each day had. The first visit of the day writes it, by the rule in apps/api/src/db/daily.ts, and the days before are
-- what keeps a quiz from coming back too soon.
CREATE TABLE daily_quizzes (
  day TEXT PRIMARY KEY,      -- "YYYY-MM-DD" in Brasília
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE
);

CREATE INDEX idx_daily_quizzes_quiz_id ON daily_quizzes(quiz_id);

-- The day whose double XP this play took. Only the first play of the challenge has it, so the XP is doubled once a day.
ALTER TABLE quiz_results ADD COLUMN daily TEXT;

-- The last seven days of the streak, one letter each: P for a day with a play, S for a day that the shield held. NULL is a row from
-- before the shield. packages/shared/src/streak.ts.
ALTER TABLE user_streaks ADD COLUMN run TEXT;
