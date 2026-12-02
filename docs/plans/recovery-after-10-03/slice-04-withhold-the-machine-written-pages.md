---
status: todo
---

# Slice 04 — The bet: withhold every machine-written page from Search

From [[recovery-after-10-03]] (pitch), move 4. Research, findings 3–5: the pages are long (median
1,168 unique words), but every indexable quiz and guide was written by an LLM in one week. Google
has re-crawled most of them and shows none. Google's remedy for scaled content: "exclude it from
Search".

Gated on slice 00 (cancelled if the site recovered on its own) and on slice 02. The hand set must
be live first, or the bet withholds everything and has nothing left to read.

⚠️ **The read is pre-registered in the pitch.** Copy its table into this slice's PR description
before merge, with the hand set's own baseline from slice 02, and do not edit the thresholds
afterwards.

## Delivers

| | today | after |
|---|---|---|
| quizzes with `ads_eligible = 1` (indexed, in sitemap, listed, ad code) | 66 | **the hand set**: 5, plus any slice 03 quiz already live |
| quizzes withheld (`noindex, follow`, out of sitemap and listings, no ad code, playable by link) | 0 of the curated 66 | 61 |
| guides in Search | 6 | **1**, the merged one from slice 02 |
| `/login`, `/register`, `/premium`, `/profile/*` | no robots tag; `/register` and `/premium` indexed | `noindex, follow` |
| `/explore/<category>` with fewer than 3 kept quizzes | indexed | `noindex, follow`, out of sitemap (0 kept still answers 404, as today) |
| `<loc>` in `sitemap.xml` | 84 | **about 15**. Read the build's own number, not this one |

What changes:

| where | change |
|---|---|
| D1 | `UPDATE quizzes SET ads_eligible = 0 WHERE ads_eligible = 1 AND slug NOT IN (<hand-set.csv>)`, in `scripts/recovery/withhold.sql`, generated from `hand-set.csv` |
| `apps/web/src/content/config.ts` | guides gain `noindex: z.boolean().default(false)` |
| `apps/web/src/content/guides/pt/*.md` | `noindex: true` on the four guides outside the merged one |
| `apps/web/src/pages/guides/[slug].astro` | pass `noindex` to `Layout` |
| `apps/web/src/pages/sitemap.xml.ts` | drop guides with `noindex`; drop categories under the 3-quiz bar |
| `apps/web/src/pages/explore/[category].astro` | `noindex` under 3 kept quizzes, next to the existing empty-category 404 |
| `login.astro`, `register.astro`, `premium.astro`, `profile/[handle].astro`, `profile/me.astro` | `noindex` on `Layout` |

**Undo:** `scripts/recovery/restore.sql` sets the flag back on the 61 slugs, written and dry-run
in the same PR. Then one revert commit for the code.

## Needs

- Slice 00's outcome is not "recovered". Slice 02 is done and deployed. 0 min.
- **Backup before the write:** export + restore + count + Time Travel bookmark, as in slice 02.
  10 min.
- **Dry run** of `withhold.sql` and `restore.sql` on the restored backup, with counts. 10 min.
- Lucas's go in chat for the D1 write. It changes production, as on 10-18. 0 min.

## Tests

Each must fail with the change removed. Revert by hand once, run the check, paste the red result.

- **D1 = sitemap.** `SELECT slug FROM quizzes WHERE status='PUBLISHED' AND ads_eligible=1` against
  the quiz `<loc>` in the live `sitemap.xml`: equal sets, `diff` empty. Both equal `hand-set.csv`.
- **The crawl, again.** `crawl.py` then `uniqueness.py` over the live site. The indexable set is
  exactly: home, `/explore`, the categories with ≥ 3 kept quizzes, `/guides`, the merged guide, four
  trust pages, the hand set. No page outside that list serves 200 without `noindex`.
- **Per page, both kinds.** 5 hand-set and 10 withheld quizzes: hand-set pages have no robots tag
  and do have `adsbygoogle`. Withheld pages have `noindex, follow` and no `adsbygoogle`, and
  `/quiz/<slug>/play` still works. Report 15/15 or which failed.
- **Mutation.** Flip one hand-set quiz to 0, and one withheld guide's `noindex` to false, then back.
  `noindex` and the sitemap follow both ways.
- **Listings.** Home, `/explore` and each category link only kept quizzes: 0 withheld slugs in
  their HTML.

## Done when

```
curl -s https://funsona.com/sitemap.xml | grep -c "<loc>"
```

prints the expected count from the build (about 15), and the D1 = sitemap `diff` is empty. The
Pages production record shows the deploy, and its UTC time is written into the pitch's read section
as the bet's start. The read date then follows from the pitch's rule.

## If stuck

- **A withheld quiz still shows up in a listing:** the listings read the flag through the API. Check
  that the API Worker deployed too, not only Pages. Then re-run the listings test.
- **A category falls under 3 and its link stays in the menu:** acceptable. The page itself carries
  `noindex`. Do not hand-edit the menu during the bet.
