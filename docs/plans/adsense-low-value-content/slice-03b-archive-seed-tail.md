---
status: done
---

# Slice 3b — Archive the seed tail

Pitch: [[adsense-low-value-content]] · why: [[2026-10-18-catalogue-origin/research|2026-10-18-catalogue-origin]].

Not in the original plan. Slice 4 opened with a check of the core's content shape, and that check
found the outcome images served from `quizpanda.com`. The research note above has the measurements.

## Delivers

Every seed quiz outside the curated core is `ARCHIVED`. It no longer resolves by slug, and its page
answers through `/404`. Published quizzes after this slice: the 70 in the core plus the 12 community
quizzes.

## Decision

The owner was asked twice:

1. **First:** "archive the 288 non-core quizzes with quizpanda images". That number was wrong, because
   it missed covers.
2. **Then, with the corrected numbers** (629 with quizpanda images, 51 without): "archive all 680
   outside the core". The 51 came out of the same pipeline in the same 16 days.

## Done (2026-10-18 / 19)

**Backup, before the write:**
- `wrangler d1 export --remote --table quizzes` at 2026-10-19 00:50 UTC;
- restored into a scratch sqlite and counted: 775 rows, 762 published, 70 flagged, matching
  production;
- D1 Time Travel bookmark before the write: `0000663e-00000000-00005109-c4cb77f0cf8ba0b202521e3c4f9c0fe9`.

**The script.** `scripts/adsense-core/pick_seed_tail.py` lists the tail in `seed-tail.csv`, with
each quiz's quizpanda image count, and generates `archive-seed-tail.sql`.

**Dry run** on the restored backup: ARCHIVED seed 693 · PUBLISHED community 12 · PUBLISHED seed 70.

**The write.** `wrangler d1 execute --remote --file archive-seed-tail.sql` reported `changes: 681`
and `rows_written: 1360`. The final counts match the dry run exactly, so the extra change is not an
extra quiz.

| check, right after | result |
|---|---|
| D1 by status, flag and author | ARCHIVED seed 693 (680 + the 13 archived before) · PUBLISHED community 12 · PUBLISHED seed flag=1 70 |
| four archived slugs on funsona.com, the three sensitive quizzes among them | 404 at `/404` |
| a core quiz, a community quiz | 200, 200 |
| `sitemap.xml` quiz URLs | 70 |

**Behaviour to know.** The 13 quizzes archived earlier by the duplicate cleanup still 301 to their
base quiz through `quiz_slug_redirects`. A base quiz that is now archived answers `/404` at the end
of that redirect.

## The pictures of 100 of them are gone (2026-12-30)

100 archived quizzes of the catalogue account kept their pictures with us, in `funsona-quiz-images/<quiz id>/`:
1,155 PNG files, 2.28 GB, two thirds of the bucket. Nobody could see them, and the owner had them deleted. R2 keeps
no older version of a file and no copy was made, so there is no undo.

The rows were not touched. They still carry the addresses, which now answer 404, as nine of them already did.
**Whoever brings one of these quizzes back has to give it new pictures first.** This finds them:

```sql
SELECT slug FROM quizzes
WHERE status = 'ARCHIVED' AND instr(COALESCE(cover_url, '') || content, '/media/quiz-images/' || id || '/') > 0;
```

| check | result |
|---|---|
| before: another quiz, a profile or the site's code that shows one of the 1,155 | none |
| the bucket | 8,849 → 7,694 files, 3.33 → 1.05 GB, and none of the others missing or changed |
| the 2,829 pictures that public quizzes and profiles show | all there |
| 24 of the deleted addresses, 24 of the shown ones, on `api.funsona.com` | 404, 200 |

**The same day, 140 more.** 12 quizzes of the core still had the PNG files from before their rewrite in the same kind of
folder: 140 files, 281 MB. All 12 show new pictures from `editorial/`, and no row used the old ones. The owner had them deleted too, with no
undo, so a version of these quizzes from before the rewrite would come back without pictures. The bucket is now 7,554 files,
0.77 GB, and none of the others is missing or changed.
