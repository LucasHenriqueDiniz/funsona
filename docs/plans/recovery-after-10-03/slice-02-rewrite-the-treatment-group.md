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

### The other 29 drafts, read one by one (2026-12-12)

Every outcome, question and intro was read against the live text. The counts alone had not shown these:

- **Lost facts, in most of them.** The rewrite dropped a date, a name or a number and filled the space with a
  generic sentence. The fact went back in from the live text, which was checked against sources in October,
  and the filler went out.
- **Sanrio and Demon Slayer** are written again, all 14 outcomes, with their intros and some answers. So are
  the fantasy quiz (6), the four horsemen (4), part of every Mushoku Tensei outcome, and the `nordica` outcome of
  ancient mythology, which was the live one word for word.
- **Two fresh subagents** read those as hostile reviewers against sources, and their findings were applied.
  Among them: the horsemen intro named all four riders while the text of Revelation names only Death; the Eris
  and Sylphie outcomes went past the early story the intro promises, and Roxy did not learn magic away from
  home; the Sanrio intro credited invented preferences to the official profiles; a few answers scored an outcome
  that says the opposite. The other 24 drafts got the line-by-line read and no outside reviewer.
- **The marriage quiz** has its safety wording back, and text that assumed a male reader was made neutral
  in a dozen quizzes.
- **The five that were not shorter now are**, without losing a fact: where to live 1,817 → 1,795, US city
  1,644 → 1,592, Pokémon Unite 2,181 → 2,159, NFL team 1,752 → 1,733, ancient mythology 1,497 → 1,480.

| measure, 33 drafts, after this read | before | after | bar |
|---|---|---|---|
| words | 51,724 | **50,355** (−2.6%) | lower: met in the sum and **in 33 of 33** |
| banned clichés | 23 | **0** | met |
| "X, Y e Z" lists | 226 | **170** | no number was set |
| gate (`check.mjs`, without the review flag) | — | **33 of 33** | met |
| outcome keys, titles, slugs and weights equal to the live quiz | — | **33 of 33** | met |
| `reviewed: false` in the file | — | **33 of 33** | met |

**The bar is met.** No person has read the drafts, and the files say so.

### What the drafts can and cannot show

⚠️ **22 of the 33 drafts are light edits of the live text.** In the outcomes, the share of 5-word sequences that
already exist in the live quiz is 51% on average. It is over 50% in 22 quizzes (93% in "do I still love my
ex", 87% in the PS4 quiz) and under 40% in 11. This was so before the review too (also 51%).

So a null read would say little about what a real rewrite does. D9 in the pitch settles it: they are rewritten
further first.

### The similarity limit, fixed before the second rewrite (2026-12-12)

| measure, on the outcomes | limit |
|---|---|
| share of a quiz's 5-word sequences that exist in the live quiz | **20%** |
| the same, in its most similar outcome | **30%** |

- `measure.py` prints both per quiz (`same5`, `same5_max`) and exits 1 when a draft is over.
- The quizzes that were written again sit between 0% and 9%. The limit leaves room for what should stay the
  same: names, official terms, emergency numbers.
- **24 drafts were over it on the day**: the 22 above, plus the weapon quiz (27%) and werewolf or vampire (38%).
- **No fact may be traded for a generic sentence to get under it.** Names and numbers are compared outcome by
  outcome with the text being replaced.
- The limit does not move after the rewrite. A draft that cannot meet it is reported, not excused.

### The second rewrite and its fact check (2026-12-12)

The 24 drafts over the limit are written again: 148 outcomes and their intros, from a blank page and the same facts.
They are the same 24 that had no outside reviewer, so each one now has had a separate AI check its facts against sources.

| measure, 33 drafts, final | live | before this rewrite | now | bar |
|---|---|---|---|---|
| 5-word sequences already live, mean of the quizzes | — | 51% | **6%** | — |
| the same, most similar quiz | — | 93% | **18%** | 20% |
| the same, most similar outcome | — | 100% | **22%** | 30% |
| words | 51,724 | 50,355 | **50,793** (−1.8%), each quiz below its live one | lower |
| banned clichés | 23 | 0 | **0** | 0 |
| "X, Y e Z" lists | 226 | 170 | **144** | — |
| gate, without the review flag | — | 33 of 33 | **33 of 33** | 33 |
| slugs, titles, question and answer ids, weights, outcome keys and titles equal to live | — | 33 of 33 | **33 of 33** | 33 |
| `reviewed: false` in the file | — | 33 of 33 | **33 of 33** | 33 |

- **No fact was cut to get under the limit.** Names and numbers were compared outcome by outcome with the live text and with the
  draft being replaced. What left was wrong, out of date or an opinion.
- **The reviewers reported 69 findings.** All were applied but one optional. The ones that matter:
  - *Wrong, and already in the live text:* claims that newer data reverse (Austin and Denver rents, Canadian mustard seed
    in Dijon), the number of Brazilians in Portugal, Genshin titles that are not the game's own, free rabies campaigns
    "in every city".
  - *Broken by the rewrite:* two facts merged into a false one (Uraraka's hero name, the first ketchup), the wrong Flash as the one
    created in 1956.
  - *Advice that could hurt:* a waterfall trail in the rain, 180 and 188 offered as alternatives to 190, an ex's return with no
    exception for violence, a foster cat for a home without window screens.
- **The largest overlap left is the safety wording** of the two relationship quizzes, which should not vary.
- **33 question and answer labels are reworded**, most because they assumed a male reader. Their scores did not change.

**Known and left alone:**

- **Some answers give a point to an outcome that does not match them**, as they do live. "Clima fresco e chuvoso" gives one to Cidade
  do Cabo, "Partidas rápidas e competitivas" one to Spider-Man. Weights stay equal to live during the experiment.
- **Pokémon Unite closes on 2027-03-22** (Brasília time, [notice](https://unite.pokemon.com/pt-br/news/unite-end-of-service/)). The
  intro says so. The outcomes speak of the game in the present, so the quiz needs a new text or a retirement after the read.
- **The cocktail quiz is for adults.** Lei 15.211/2025 asks for age checks on content forbidden to minors. Whether a quiz that sells
  nothing falls under it is a legal question nobody has answered. It applies to the live page too.
- **These facts expire:** the Japan visa waiver (2029-09-29), the populations, the rankings, the titles won.

## If stuck

- **The 150-word floor per outcome keeps the drafts long.** The floor is the gate's, set in
  `lib.mjs` for the AdSense depth bar of 10-18. Shorter outcomes need that floor lowered, in the same
  PR, with the reason. Do not pad questions to compensate.
