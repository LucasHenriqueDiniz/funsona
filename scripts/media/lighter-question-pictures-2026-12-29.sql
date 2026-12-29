-- Three pictures inside the questions of a quiz of another account, open by its link and in no list, weighed 1.8 to 2.3 MB each: they
-- are from May 2026, before the browser shrank an upload. lighter-old-pictures-2026-12-29.sql changed the cover of this same quiz and
-- looked at covers and profiles only. Each got a copy in WebP at quality 82, with the same 1024 pixels a side, the same name and
-- .webp at the end. 6.04 MB became 0.78 MB.
--
-- The originals are still in the bucket, at the addresses they had, and `updated_at` does not move: no text changed.
--
-- Undo: the same update with '.webp' and '.png' in each other's place.
--
-- Written at 14:40 UTC. The dry run on a restored export changed one field of one row of 971, and production equals it. The API answers
-- the quiz with the three new addresses. No picture that a public quiz or profile keeps with us is over 400 KB now. On the owner's
-- machine: the originals in `2026-12-29-iot-question-pictures/` and the export `2026-12-29-before-iot-question-pictures.sql`.
-- Bookmark: 0000c872-00000000-00005150-57f84cbe4315b85abbf6b0a79de21b90

UPDATE quizzes SET content = replace(replace(replace(content,
  '/questions/q_1777913172246.png', '/questions/q_1777913172246.webp'),
  '/questions/q_1777913172669.png', '/questions/q_1777913172669.webp'),
  '/questions/q_1777913173029.png', '/questions/q_1777913173029.webp')
WHERE slug = 'internet-das-coisas-iot-1777921094606' AND status = 'PUBLISHED' AND content LIKE '%/questions/q_1777913172246.png%';
