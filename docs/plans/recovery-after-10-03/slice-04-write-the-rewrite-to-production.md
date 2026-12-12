---
status: todo
---

# Slice 04 — Write the 33 rewritten quizzes to production, in one write

From [[recovery-after-10-03]] (pitch), move 4, rewritten on 2026-12-02. The first version withheld
61 machine-written quizzes from Search; Lucas retired it the same day ("A, faz a reescrita por IA").
The control group has to stay indexed for the experiment to read anything.

⚠️ **The read is pre-registered in the pitch.** Copy its "Pre-registered read" section into this
slice's PR or record, and do not edit the thresholds after the write.

## Delivers

| | before | after |
|---|---|---|
| treatment quizzes (33) with the slice 02 text in D1 | 0 | **33** |
| control quizzes (33) with any change | — | **0** |
| quiz URLs in `sitemap.xml` | 66 | **66, the same set** |
| quiz `lastmod` in the sitemap that moved | — | **the 33 treatment slugs, and only them** |
| the experiment's start | — | the UTC time of the write, written into the pitch's read section |

Nothing else in the site changes in the same week: no code deploy that touches pages, no guide, no
category, no robots change.

## Where it stands (2026-12-12)

| need | state |
|---|---|
| slice 00 read | done: still demoted. Read once more on the day of the write |
| slice 02's bar | **not met**: the Sanrio and Demon Slayer drafts, and five that are not shorter |
| a write path for unreviewed drafts | **not built**. On Windows the scripts also fail before reaching D1, because they start `npx` without a shell |
| backup that restores | **not taken**. Wrangler is not signed in on the Windows PC, and the `sqlite3` CLI is not installed there (Python's `sqlite3` module is) |
| undo, dry-run locally | **not written**. There is no local copy of production on that PC yet |
| PR #24 merged | open on purpose: it merges when this slice runs |

## Needs

- ~~Slice 00 read on or after 2026-12-10, and its Q1 is not "recovered".~~ **Done 2026-12-12: still
  demoted.** Run the same read once more on the day of the write: a spam update ended on 2026-12-09,
  after slice 00's window. If Q1 reads "recovered" then, Lucas decides.
- Slice 02 merged, with its bar met.
- **A write path for unreviewed drafts.** `apply.mjs` refuses any draft without `reviewed: true`,
  and these are unreviewed by decision. The path has to keep that true: an explicit mode that
  accepts only drafts marked as an unreviewed AI rewrite, and refuses one that also claims a review.
  Setting `reviewed: true` on them would repeat the 10-19 → 10-22 record ("agent set reviewed:
  true, no owner edits").
- ~~Lucas's go in chat on the day.~~ **Replaced 2026-12-12:** writes to production D1 no longer wait
  for it (`AGENTS.md`). The conditions in this list still hold, and the `d1-write` skill says when to
  stop.
- **A signed-in wrangler** on the machine that writes: `pnpm --filter @funsona/api exec wrangler login`.
  It opens the browser, so Lucas does it. 1 min.
- **Backup before the write:**
  - `wrangler d1 export funsona-db --remote --output <dated file outside the repo>`, restored into a
    scratch sqlite with `sqlite3`, and `SELECT count(*) FROM quizzes WHERE ads_eligible = 1` = 66;
  - the `wrangler d1 time-travel info funsona-db` bookmark, pasted here.
  - For a local copy of production: `wrangler d1 execute --local --file` on the full export fails
    with `SQLITE_TOOBIG` (2026-12-02). Put the restored sqlite file in place of
    `apps/api/.wrangler/prod-copy/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite` instead.
- **An undo, dry-run locally first:** the 33 rows' `title`, `description`, `content`,
  `intro_content`, `cover_url` and `updated_at` written back from the backup sqlite, so `lastmod`
  returns too. Time Travel restores the whole database and loses anything written since, so it is
  the second resort.

## Tests

The live site and the live database, both ends. Each must go red with the write undone.

- **D1, 66 rows.** `updated_at` of every curated quiz, before (the backup) and after: changed on
  exactly the 33 treatment slugs of the split file, unchanged on all 33 control slugs. Print
  `33 changed / 0 control changed`.
- **Content.** `report.mjs --target remote <the 33 slugs>`: 33 of 33 meet the bar.
- **Pages.** HTTP status of the 33 treatment URLs on funsona.com: 33 × 200. Each page carries the
  first sentence of its draft's intro. Four opened in the browser: the outcome images load.
- **Sitemap.** The quiz `<loc>` set before and after: `diff` empty. The `lastmod` values: moved on
  the 33, unchanged on the 33 control.

## Done when

The checks above print 33 changed / 0 control, 33 of 33, 33 × 200 with the new intro, and an empty
`diff`, and the pitch's read section has the write's UTC time as the experiment's start.

## If stuck

- **The gate refuses a draft:** it names why. Fix the draft in a PR, never by marking it reviewed.
- **The sitemap still shows old `lastmod` values:** the page is cached. Compare after the cache
  expires, or with a cache-busting query string, before calling it a failure.
- **A control quiz changed:** undo that one quiz from the backup, and record it. The pair leaves the
  sign test only if the change reached Google (check its URL Inspection crawl date).
