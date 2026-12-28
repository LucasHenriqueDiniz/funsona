---
name: d1-write
description: Change rows in the production D1 database (funsona-db) safely - backup, dry run on a local copy, write, and proof on the live site, without stopping for approval. Use for any write to production quiz data, such as archiving a quiz, flipping ads_eligible, applying rewritten drafts or undoing a write, and for building the local copy of production. Read-only queries and schema migrations do not need it.
---

# Writing to production D1

The 2026-06-30 rewrite overwrote the original quizzes with no copy kept. Since 2026-10-18 every write has a
backup proven to restore and counts taken on both ends. This is that procedure.

It runs from start to finish without asking: the request that needs the write is the go (the owner's
decision, 2026-12-12). Stop and ask only when the protection itself fails:

- the export does not restore, or the dry run's counts are not the expected ones;
- the only way back would be a Time Travel restore, which also drops what users wrote since;
- a condition of the recovery experiment is not met. Its two groups are over since 2026-12-28, so no quiz is frozen, but the two weeks
  that it reads are (2027-01-18 to 2027-01-31, or later if the read moves).

## Before the write

- **The recovery experiment allows it.** `docs/pitches/recovery-after-10-03.md` limits when the quiz pages may change.
- **An export that restores.** Keep the file outside the repo:
  `wrangler d1 export funsona-db --remote --table quizzes --output <dated file>`. Load it into a
  scratch sqlite with the `sqlite3` CLI and compare the row counts with production. An export nobody
  restored is not a backup.
- **A Time Travel bookmark**: `wrangler d1 time-travel info funsona-db`. It restores the whole
  database and loses everything written since, so it is the second resort. The first is writing the
  affected rows back from the export.
- **A dry run on the local copy**, with the counts the real write should produce.

Put the SQL of a one-off change in a committed file with the reason and the undo in its header, like
`scripts/adsense-core/archive-dxd.sql`. Guard each `UPDATE` by slug, and by `status` and
`ads_eligible` where they matter, so a stale list cannot touch another row.

## After the write

- Counts by `status` and `ads_eligible` equal the dry run's. Judge by these: wrangler's `changes` and
  `rows_written` do not match the number of quizzes.
- The rows that should change did, and no others. `updated_at` shows it, and the sitemap prints it as
  `lastmod`, so set it only on quizzes whose page changed.
- The quiz URLs in `https://funsona.com/sitemap.xml` are the same set as
  `SELECT slug FROM quizzes WHERE status = 'PUBLISHED' AND ads_eligible = 1`. The sitemap is cached.
- The affected pages on funsona.com: a changed one shows the new content, an archived one ends at
  `/404`. Do not play a quiz on production to test it, because that writes a result row.
- The export time, the bookmark, the counts and the checks go in the plan slice the write belongs to.
- Tell the owner what changed, how many rows, and how to undo it.

## How wrangler behaves here

- Run it from `apps/api`: `pnpm --filter @funsona/api exec wrangler …`.
- `d1 execute --file` fails with `SQLITE_TOOBIG` when a file carries several large quizzes. Write one
  quiz per call, as `scripts/adsense-core/rewrite/apply.mjs` does.
- A full export does not load with `d1 execute --local --file`, for the same reason.

## The local copy of production

The dev server `api-prod-copy` and `--target local` in the rewrite scripts read
`apps/api/.wrangler/prod-copy`, which is gitignored. To build or refresh it, take a full export
(no `--table`), restore it with `sqlite3`, and put the result in place of
`apps/api/.wrangler/prod-copy/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite`, with the API dev server
stopped. Starting `api-prod-copy` once creates that path. The API also needs `apps/api/.dev.vars`;
placeholder Clerk keys are enough for the public routes.
