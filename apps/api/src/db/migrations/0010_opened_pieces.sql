-- The pieces that a person opened by playing. What opens each one is in packages/shared/src/cosmetics.ts, and this keeps it
-- open whatever happens to the count later, such as a quiz that is deleted.
CREATE TABLE opened_pieces (
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  piece TEXT NOT NULL,             -- '<slot>:<id>', such as 'frame:aro'
  opened_at TEXT NOT NULL DEFAULT (STRFTIME('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, piece)
);

-- Who already wears a piece that now has to be opened keeps it.
INSERT INTO opened_pieces (user_id, piece)
SELECT profiles.id, slots.slot || ':' || json_extract(profiles.outfit, '$.' || slots.slot)
FROM profiles JOIN (SELECT 'banner' AS slot UNION ALL SELECT 'frame' UNION ALL SELECT 'name' UNION ALL SELECT 'comment') AS slots
WHERE json_extract(profiles.outfit, '$.' || slots.slot) IS NOT NULL;

-- And so does who had already earned one with an achievement, under the rule before this one. The pairs are in JSON because
-- D1 takes few terms in a UNION.
INSERT OR IGNORE INTO opened_pieces (user_id, piece)
SELECT user_achievements.user_id, json_extract(earned.value, '$[1]')
FROM user_achievements
JOIN achievements ON achievements.id = user_achievements.achievement_id
JOIN json_each('[["first_quiz","banner:poente"],["xp_100","banner:mata"],["quizzes_10","banner:mar"],["xp_500","banner:gibi"],["xp_500","name:coral"],["streak_7","banner:brasa"],["streak_3","frame:fio"],["quizzes_50","frame:louro"],["liked_5","name:ceu"],["creator_first","comment:costurado"]]') AS earned
  ON json_extract(earned.value, '$[0]') = achievements.slug;
