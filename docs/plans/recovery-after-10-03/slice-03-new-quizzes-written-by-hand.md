---
status: todo
---

# Slice 03 — New quizzes written by hand, one every 14 days

From [[recovery-after-10-03]] (pitch), move 3, decision D3. AdSense asks for a "consistent web
presence" and "ongoing curation" (research, finding 9). Six weeks after 10-22, the site's newest
URLs are still not fetched (finding 5). A steady trickle of pages a person wrote is the only
version of "consistent" one person can keep up.

## Delivers

| | today | after 8 weeks of the bet |
|---|---|---|
| quizzes with `origin = hand-written` in `hand-set.csv` | 0 | **≥ 4** |
| the first one | — | a Heartopia quiz, which Lucas knows first-hand from heartopia.guide |
| each one | — | published under Lucas's profile, `ads_eligible = 1`, in the sitemap |

Each quiz is written by Lucas: questions, weights, outcomes and intro. An LLM may check facts or
spelling on his text if he asks. It does not draft. The existing gate still applies: 8+ questions,
every outcome reachable, no third-party image. Images follow the `quiz-authoring` skill's licence
rule.

## Needs

- Lucas's time: ~3 h a quiz (inference).
- The same draft → gate → apply path as slice 02, with `edited_by: owner` and `origin:
  hand-written`. `words-changed` does not apply, since there is no previous text.

## Tests

- After each publish: the URL is in `sitemap.xml`, it answers 200 with no robots tag, and the
  AdSense loader is present.
- **14 days after each publish:** `sitestats inspect funsona <url>`. Record the state in
  `hand-set.csv`. "Discovered – currently not indexed" after 14 days is a data point for the read,
  not a failure of the slice.

## Done when

`hand-set.csv` has ≥ 4 `hand-written` rows. Their `edited_on` dates are no more than 14 days apart,
and the first falls within 14 days of slice 04's deploy. Each has a 14-day inspection result.

## If stuck

- **A two-week slot is missed:** record it in the CSV as a missing row with the date. AdSense line 4
  counts the last 8 weeks, so a gap delays the request rather than ending the plan.
