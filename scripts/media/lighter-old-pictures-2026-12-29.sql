-- Three pictures from before the browser shrank an upload weighed 1.1 to 2.7 MB: the banner of a profile, and the covers of two
-- quizzes of other accounts that are in no list. On 2026-12-29 each got a copy as today's upload makes it (WebP at quality 82, at
-- most 1600 pixels a side), with the same name and .webp at the end, and these rows point to it. 6.05 MB became 0.44 MB.
--
-- The originals are still in the buckets, at the addresses they had. The nightly cleaning does not look at anything stored before
-- 2026-12-24. `updated_at` does not move: no text changed, and neither quiz is in the sitemap.
--
-- Undo: the same three updates with '.webp' and '.png' in each other's place.
--
-- Written at 13:21 UTC. The dry run on a restored export gave one profile and two quizzes, and so did production; the counts by status
-- did not move (698 / 14 / 259), and the three pages open with only the new address. On the owner's machine: the originals in
-- `2026-12-29-three-old-pictures/`, equal to the stored ones by checksum, and the export `2026-12-29-before-lighter-pictures.sql`.
-- Bookmark: 0000c85c-00000000-00005150-3dbe94fecc5f075719fc400f66e8dc00

UPDATE profiles SET banner_url = substr(banner_url, 1, length(banner_url) - 4) || '.webp'
WHERE banner_url LIKE '%-283ed73f-6596-455e-b556-4e23d47743d7.png';

UPDATE quizzes SET cover_url = substr(cover_url, 1, length(cover_url) - 4) || '.webp'
WHERE slug = 'voce-realmente-me-conhece-mv7njgo5' AND cover_url LIKE '%-de8ff2d4-e403-4439-87ef-14f0caa58d86.png';

UPDATE quizzes SET cover_url = substr(cover_url, 1, length(cover_url) - 4) || '.webp'
WHERE slug = 'internet-das-coisas-iot-1777921094606' AND cover_url LIKE '%/ef808f88-fa04-4514-a51c-b34d5d89a852/banner.png';
