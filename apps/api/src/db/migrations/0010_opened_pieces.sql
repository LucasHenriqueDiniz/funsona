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
