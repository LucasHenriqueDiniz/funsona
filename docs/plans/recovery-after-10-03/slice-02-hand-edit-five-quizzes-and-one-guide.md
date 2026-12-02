---
status: todo
---

# Slice 02 — Five quizzes and one guide, edited by Lucas by hand

From [[recovery-after-10-03]] (pitch), move 2, decisions D2 and D4. Research, finding 4: every
indexable quiz was rewritten by an LLM between 10-19 and 10-22, and the review flag was set by the
agent "with no owner edits". This slice is the human act that the gate was meant to record.

## Delivers

| | today | after |
|---|---|---|
| quizzes in `hand-set.csv` | 0 | **5**, picked by Lucas from rows 1–10 of the research appendix |
| words changed per hand-set quiz, against the pre-edit export (intro + outcomes) | 0% | **≥ 30%** each |
| byline of the hand set | "Equipe FunSona" (`@admin`) | Lucas's own profile |
| scoring guides | 2 (`como-funciona-a-pontuacao-dos-quizzes`, `as-contas-por-tras-de-um-resultado`) | **1**, edited by hand. The other answers 301 to it |
| pre-registered baseline in the pitch | the default five | recomputed for Lucas's five, written before slice 04 ships |

Each hand-set quiz also gets a short note in Lucas's voice, saying why the quiz exists and what he
thinks of the result, signed. The URL does not change. The read compares each page with its own
September.

`docs/plans/recovery-after-10-03/hand-set.csv`, one row per quiz:
`slug,origin,edited_on,words_changed`. Here `origin` is `hand-edited` (this slice) or `hand-written`
(slice 03).

## Needs

- **Lucas's pick of five** (D2). The default, if he has no preference, is rows 1–5 of the
  appendix. Only choose quizzes he can edit from his own knowledge. 10 min, Lucas.
- **Backup before any write:** `wrangler d1 export funsona-db --remote --table quizzes` to a dated
  file outside the repo, restored into a scratch sqlite and counted, plus the D1 Time Travel
  bookmark, as in `adsense-low-value-content/slice-03`. 10 min.
- **Drafts exported from production**, one per quiz, into the gitignored
  `scripts/adsense-core/drafts/`. Lucas edits them. **The agent does not write text into them and
  does not set `reviewed` or `edited_by`.** This was the failure of 10-19 → 10-22. ~1.5 h per quiz,
  Lucas.
- **`words-changed` in `scripts/adsense-core/rewrite/`:** a word-level diff ratio of a draft against
  the export (`difflib`-style longest match over words, `1 − ratio`). The gate refuses a draft
  without `edited_by: owner` or below 30%. 30 min.
- **The guide merge:** Lucas writes one guide from the two. The dropped slug answers 301 to the kept
  one. `apps/web/public/` has no `_redirects` today. Use Astro's `redirects` in `astro.config.mjs`,
  or add the file. Check whichever one is chosen against the deployed site, not `astro dev`. ~2 h,
  Lucas.
- **The byline:** `author_id` of the five set to Lucas's profile id, with `ads_eligible` kept at 1.
  Check `naming` first if any handle or URL changes. It should not; only the row's author does.

## Tests

- `words-changed` on each of the five prints ≥ 30%. On one untouched quiz it prints ~0%. A gate
  that passes the untouched quiz is not gating.
- The gate refuses a draft with `edited_by` missing, and refuses one at 29%. Show the refusal.
- `apply.mjs --target local` first, then `report.mjs --target local` and `render.mjs` on the five.
  Only then `--target remote`.
- After the write, the five live pages show the new text, Lucas's byline and the note.
  `curl -s https://funsona.com/quiz/<slug> | grep -c "<a phrase from Lucas's note>"` prints 1 for
  each.
- The dropped guide slug answers 301 to the kept one. The kept guide is in `sitemap.xml`.

## Done when

```
python3 -I docs/research/2026-12-02-recovery-inventory/queries/bet.py --hand-set docs/plans/recovery-after-10-03/hand-set.csv --end <today-2>
```

prints the hand set's own baseline (impressions per week, 09-03 → 10-02). The pitch's
pre-registered table shows those numbers with the date, and `hand-set.csv` has five rows, each with
`words_changed` ≥ 0.30.

## If stuck

- **Lucas can edit fewer than five in the time he has:** three is the floor. Below three, the
  "≥ 3 URLs with impressions" rule cannot be met, and the bet is not worth shipping.
- **A pick has no September impressions:** swap it for the next row. The read needs a baseline per
  page.
