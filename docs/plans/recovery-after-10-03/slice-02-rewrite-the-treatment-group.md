---
status: doing
---

# Slice 02 — Rewrite the treatment group for value, with an AI and no hand review

From [[recovery-after-10-03]] (pitch), move 2, rewritten on 2026-12-02. The first version had Lucas
edit five quizzes by hand. He retired that the same day ("eu não vou fazer porcaria nenhuma à mão
nesse site") and chose an AI rewrite aimed at value ("A, faz a reescrita por IA"). The rewrite runs
in a session of its own and lands as PR #24, unmerged until slice 00 is read. Production is
slice 04.

## Delivers

- `docs/plans/recovery-after-10-03/experiment-split.json`: the 66 quizzes and 6 guides, each with
  its group and pre-drop impressions. The read takes its pairs from it; nothing else edits it.
- The 33 treatment drafts under `scripts/adsense-core/experiment/`, with the export they replace.
- The measures below, per quiz, in the PR.

## Rules the drafts follow

From Lucas's decision, relayed on 2026-12-02:

- **Value for whoever lands on the page, not fooling a detector.**
- Shorter and specific. Concrete questions and outcomes, with examples. An outcome says something
  useful and actionable.
- Varied structure between quizzes.
- None of the AI clichés: "mergulhe", "jornada", "em um mundo onde", "desvende", lists of three
  adjectives.
- Own data only if real. D1 holds 38 `quiz_results` rows across 19 quizzes, 2025-11-03 →
  2026-10-22 (counted 2026-12-02): too few for any aggregate, so the pages carry no user statistic.
- No false human author, and nothing in Lucas's name that he did not write.
- Same slugs, same URLs. No 404.
- Only the treatment group changes, and it ships in one write (slice 04).

## Tests

- The gate (`scripts/adsense-core/rewrite/check.mjs`) on the 33 drafts: 33 ok.
- Per quiz, before and after: words, and the count of the banned clichés.
- The outcome keys of each draft equal the live quiz's keys, so every outcome image carries over.
- A local build of the web app passes.

## Done when

The PR shows, per quiz and summed over the group:

| measure | bar |
|---|---|
| words, after against before | lower ("shorter") |
| banned clichés after | 0 |
| gate | 33 of 33 ok |
| outcome keys | equal to the live quiz, 33 of 33 |
| `reviewed` | `false` on every draft. Nobody reviewed them, and the file must say so |

**As opened on 2026-12-02**, PR #24 reports words 51,724 → 51,436 (−0.6%) and clichés 23 → 20 over
the 33, against 0 asked. It also says four drafts were written without reading the full current
text and "need human review before deploy", which no one is set to do.

**Measured again on 2026-12-12, before the review below: the PR's "after" numbers are wrong.**
Its `measure.py` copies `content` from each draft, but a draft keeps `questions` and `outcomes` at the
top level. So the "after" columns counted the live questions and outcomes, and only the
description and intro of the rewrite. With the same counter on the whole draft:

| measure, 33 drafts | before | PR #24 says | measured 2026-12-12 | bar |
|---|---|---|---|---|
| words | 51,724 | 51,436 | **50,092** (−3.2%) | lower: met in the sum, **not in 5 quizzes** |
| banned clichés | 23 | 20 | **0** | met |
| "X, Y e Z" lists (a rough proxy) | 226 | 227 | **202** | no number was set |
| gate (`check.mjs`) | — | 33 of 33 | 33 of 33 | met |
| outcome keys, titles and weights equal to the live quiz | — | — | 33 of 33 | met |
| `reviewed: false` written in the file | — | — | **0 of 33**: the field is absent | not met |

### The four unread drafts, reviewed by an AI (2026-12-12)

Lucas decided it the same day (D7): "Sim, a IA revisa". The drafts were compared with the text served by
the production API, which equals the PR's "before" export on all four.

**What was wrong.** The rewrite had thrown the facts away. Names and numbers inside the outcomes,
live text → draft: anime roles 84 → 0, the vampire show 41 → 0, kindness 33 → 0, Saiki K. 32 → 6. The
three franchise intros still promised each character's story. The outcomes of a quiz
also shared one mould ("Como arquétipo", "Se você se parece com ele", "Esta semana"), and several
assumed a male reader.

**What changed, on PR #24's branch:**

- All 26 outcomes are written again: who the character is, with facts; what the reader shares with them;
  one specific thing to do. No two outcomes of a quiz open a paragraph the same way.
- Two fresh subagents then read them as hostile reviewers against sources. Their findings were applied:
  wrong facts, some of them from the live text (Kuboyasu led a biker gang; Matt only starts at the Grill
  after Vicki dies; Zoro did put Luffy's dream first), overstatements, a Bonnie answer built on distrust,
  and answers that did not fit the outcome they score. Fandom blocks automated reads, so some details rest on search excerpts of it.
- Safety text is back: 190 in the "justa" outcome, with the advice not to step in alone, and CVV 188 in
  "escuta".
- Unchanged and checked against the live quiz: slugs, titles, outcome keys and titles, weights. All 26
  outcome images and the 4 covers answer 200, and they are carried over by key.
- All 33 drafts now say `reviewed: false`. No person has read them.
- `measure.py` is fixed and its CSV regenerated.

| measure, 33 drafts, after the review | before | after |
|---|---|---|
| words | 51,724 | **50,329** (−2.7%) |
| banned clichés | 23 | **0** |
| "X, Y e Z" lists | 226 | **188** |
| gate | — | **33 of 33** |

### Still open before slice 04 can run

- **Two more drafts lost their facts the same way, which PR #24 had not noticed:** Sanrio (67 → 7 names and
  numbers, while its intro promises excerpts of the official profile) and Demon Slayer (25 → 2). They need
  the same review. The other 27 were counted, not read. Six of them keep fewer than half of the live
  names and numbers: Mushoku Tensei, the four horsemen, the cat quiz, and three that had eight or fewer
  to begin with (weapon, fantasy people, werewolf or vampire).
- Five drafts are not shorter than the live text: where to live (+8 words), US city (+2), Pokémon Unite
  (+21), NFL team (+5), ancient mythology (equal, and its `nordica` outcome is the live one word for word).

## If stuck

- **The 150-word floor per outcome keeps the drafts long.** The floor is the gate's, set in
  `lib.mjs` for the AdSense depth bar of 10-18. Shorter outcomes need that floor lowered, in the same
  PR, with the reason. Do not pad questions to compensate.
