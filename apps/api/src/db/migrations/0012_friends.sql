-- "Quanto meus amigos me conhecem": a quiz that a person makes about themselves and that only opens by its link.

-- Who a quiz is for. NULL is everybody, as it was. 'friends' keeps it out of every list and of the common pages, and only
-- apps/api/src/db/friends.ts reads it. No CHECK, so that another audience does not need the table made again.
ALTER TABLE quizzes ADD COLUMN audience TEXT;

-- What each friend answered. There is no account and no address: a nickname, the answers, and the keyed hash of a random code that
-- the browser keeps, which is what lets a person delete their own. It goes with the quiz, or 90 days later
-- (apps/api/src/lib/retention.ts), as /privacy says.
CREATE TABLE friend_plays (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  answers TEXT NOT NULL,     -- JSON: question id -> option id
  score INTEGER NOT NULL,
  browser_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (quiz_id, browser_key)
);

CREATE INDEX idx_friend_plays_created_at ON friend_plays(created_at);
