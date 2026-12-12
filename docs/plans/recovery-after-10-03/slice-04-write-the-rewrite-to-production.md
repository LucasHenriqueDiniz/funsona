---
status: done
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

## Record — written on 2026-12-12, 22:50:07 → 22:51:43 UTC

| check | result |
|---|---|
| slice 00's read, again on the day | still demoted: 1.0 impression a week against 307.1, 0.3% |
| backup | `D:\Backups\funsona\2026-12-12-antes-da-reescrita\` on the Windows PC. It restores: 777 rows, and the counts by `status` and `ads_eligible` equal production's |
| Time Travel bookmark, the second resort | `0000b0e1-00000000-0000513f-d85abcd13da40008c435a55cd0e736f2` |
| production against the 12-02 export, 66 quizzes | no difference. The drafts' ids, weights, keys and titles equal production's, 33 of 33 |
| dry run on a local copy of production | 33 changed / 0 control changed, `render.mjs` 33 of 33 pages, and the undo brought all 66 rows back |
| **the write** | **33 changed / 0 control changed**, with the drafts' text and the same outcome images |
| `report.mjs --target remote` | 33 of 33 meet the bar |
| pages on funsona.com (`render.mjs`) | 33 × 200, each with its new intro and every outcome |
| images of the 33 | 236 of 236 answer 200 |
| sitemap | the same 84 URLs. `lastmod` moved on the 33 treatment quizzes, on no control and on nothing else |
| PR #24 | squash-merged at 22:53 UTC. It changes no file of either app |

**To undo**, in the desktop app's Terminal panel, signed in to Cloudflare:

```bash
node scripts/adsense-core/experiment/undo.mjs --target remote --backup D:/Backups/funsona/2026-12-12-antes-da-reescrita/quizzes.sqlite
```

- **PR #32 was deployed 19 minutes before the write**, and it edits `quiz/[slug].astro`. It does not break the rule
  above: it only escapes `<` inside the JSON-LD, its author compared the 66 quiz pages before and after and found them
  identical byte for byte, and it reaches both groups alike.
- **Not done:** no quiz was played to the end. Locally the play page needs a real Clerk key, and on production a play
  writes to the database. Ids, weights and keys did not change, so the scoring is the one that was live.
- `web-local-api` does not start on Windows, which has no `env` command. The local pages were served by `web` with an
  `.env.local`.

The rule for the read, copied from the pitch on the day of the write:

> **Metric:** Search Console impressions per week per quiz, `www.` and apex merged by path, divided by
> the same quiz's impressions per week in the baseline (2026-09-03 → 10-02). The read window is the two
> full Monday-to-Sunday weeks ending on or before the read date.
>
> **Q1, the site.** All 66 quizzes together. **Recovered** at ≥ 25% of the baseline week (≥ 76.8 /
> week), **still demoted** under 5% (< 15.4 / week), **partial** between.
>
> **Q2, the rewrite.** The pairs are ranks 1–2, 3–4, … of the split file. The read uses the 19
> pairs where both quizzes had ≥ 5 baseline impressions. A pair is a win
> when the rewritten quiz has the higher ratio, a loss when the control does, a tie when equal (both 0,
> mostly); ties are dropped. Group ratios R_T and R_C are over all 33 quizzes each.
>
> | verdict | rule |
> |---|---|
> | **helps** | ≥ 8 non-tied pairs, one-sided sign test on wins p < 0.05, **and** R_T ≥ 2 × R_C |
> | **hurts** | ≥ 8 non-tied pairs, sign test on losses p < 0.05, **and** R_C ≥ 2 × R_T |
> | **no effect** | ≥ 8 non-tied pairs, wins ≤ losses, **and** R_T < 1.25 × R_C |
> | **inconclusive** | anything else, including fewer than 8 non-tied pairs |
>
> The verdicts were checked on synthetic data over the real split before this was written: 30% /
> 3% reads "helps" (18 wins, 0 losses), 1% / 20% reads "hurts" (0 / 17), 40% / 40% reads
> "recovered" and "no effect", and 2% / 2% reads "inconclusive". The A/A run on the real six weeks
> before the rewrite reads "inconclusive".
>
> **When:** 14 days after the end of the first **core** update that **begins after** the rewrite's
> production write, plus the 2-day Search Console lag. Never earlier than the write + 8 weeks. The
> December 2026 core update (begun 2026-11-24) does **not** count. Hard stop **2027-06-30**: with no
> qualifying update by then, the result is "not tested".
>
> | Q1 \ Q2 | action |
> |---|---|
> | any, Q2 **helps** | rewrite the control group the same way, in one write, and read again at the next core update |
> | recovered, Q2 no effect or inconclusive | keep both as they are; the AdSense criterion becomes the next gate |
> | still demoted or partial, Q2 **no effect** or **hurts** | stop. Park the site: online, no AdSense request, no more time. If "hurts", restoring the 33 from the before export is Lucas's call |
> | still demoted or partial, Q2 inconclusive | keep, read again at the next qualifying core update, inside the hard stop |
> | not tested | Lucas decides: keep waiting, or park |

## Where it stood before the write (2026-12-12)

| need | state |
|---|---|
| slice 00 read | done: still demoted. Read once more on the day of the write |
| slice 02's bar | **met**, on PR #24's branch |
| a write path for unreviewed drafts | **done**, on PR #24's branch: `apply.mjs --unreviewed-experiment`, allowed by Lucas for these 33 (D8 in the pitch). The Windows failure is fixed there too |
| backup that restores | **script ready** (`backup.mjs`), not taken: it needs the sign-in below. It uses Node's own sqlite, so the `sqlite3` CLI is not needed |
| wrangler signed in on the Windows PC | **no**. Lucas does it, 1 min |
| undo, dry-run locally | **done** (`undo.mjs`), on a database built from the migrations and the 12-02 export, not on a copy of production |
| PR #24 merged | open on purpose: it merges when this slice runs, **by squash only**. Its first commit holds an older export with 14 quizzes outside the experiment, which a merge commit or a rebase would bring into `main` |

### The scripts, in `scripts/adsense-core/experiment/`

| script | what it does |
|---|---|
| `rehearse.mjs` | the whole slice on a throwaway local D1, in about 2 minutes: no sign-in, no network, no copy of production |
| `backup.mjs` | exports `quizzes`, restores it into a sqlite file outside the repo, compares the counts, prints the Time Travel bookmark |
| `compare.mjs` | `--expect written` prints `33 changed / 0 control changed` and checks text, outcome images and `updated_at`; `--expect original` proves nothing changed or everything came back |
| `undo.mjs` | writes the six columns of the 33 rows back from the backup, or of one named quiz |

Rehearsed on Windows on 2026-12-12, the last time with the final texts and the mode below, all checks green:
without the mode the 33 drafts are refused; the mode refuses a draft that claims a review, 32 of the 33, a
control quiz and a repeated one, and nothing changes; the drafts as they are in the repo write 33 and 0;
`report.mjs` says 33 of 33; a write that stops after 5 and a control quiz touched by hand both turn the check
red; the undo leaves all 66 rows equal to the backup. **Not covered:** the remote side of `wrangler d1`, and the pages, which need the local copy
of production.

On the day, from the repo root:

```bash
node apps/api/node_modules/wrangler/bin/wrangler.js login       # Lucas, in the browser
node scripts/adsense-core/experiment/backup.mjs --target remote <new directory outside the repo>
node scripts/adsense-core/rewrite/apply.mjs --target remote --unreviewed-experiment scripts/adsense-core/experiment/treatment/*.json
node scripts/adsense-core/experiment/compare.mjs --target remote --backup <dir>/quizzes.sqlite --expect written
node scripts/adsense-core/experiment/undo.mjs --target remote --backup <dir>/quizzes.sqlite    # only to go back
```

⚠️ **On the Windows PC, run all of it in the desktop app's Terminal panel.** The app gives its own shell a private
copy of `%APPDATA%`, with an expired sign-in from November, so a login made in the Terminal is invisible there
(checked 2026-12-12). `pnpm` is not on the Terminal's path, hence `node`. PowerShell does not expand
`*.json` for `node`, so pass the 33 files by name or from a `.ps1`.

## Needs

- ~~Slice 00 read on or after 2026-12-10, and its Q1 is not "recovered".~~ **Done 2026-12-12: still
  demoted.** Run the same read once more on the day of the write: a spam update ended on 2026-12-09,
  after slice 00's window. If Q1 reads "recovered" then, Lucas decides.
- Slice 02 merged, with its bar met.
- ~~**A write path for unreviewed drafts.**~~ **Done 2026-12-12**, `--unreviewed-experiment`. `apply.mjs`
  refuses any draft without `reviewed: true`, and these are unreviewed by decision. The mode keeps that
  true: it takes the 33 treatment quizzes together, each saying `reviewed: false`, and nothing else. Setting `reviewed: true` on them would repeat the 10-19 → 10-22 record ("agent set reviewed:
  true, no owner edits").
- ~~Lucas's go in chat on the day.~~ **Replaced 2026-12-12:** writes to production D1 no longer wait
  for it (`AGENTS.md`). The conditions in this list still hold, and the `d1-write` skill says when to
  stop.
- **A signed-in wrangler** on the machine that writes: the login command above.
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
