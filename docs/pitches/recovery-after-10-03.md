---
tags:
  - pitch
  - area/seo
  - area/content
  - area/monetization
status: active
epic: seo-10-03
kanban:
---

# Pitch — Recover from 10-03 with a few pages a person made, and ask AdSense only after Search moves

> **Approved by Lucas on 2026-12-02 (D1).** D2–D4 are still open; the table under "Decisions for
> Lucas" records each answer as it comes. The plan's own order still holds: nothing in the site
> changes before slice 00's read on 2026-12-10, and slice 04 ships only after slice 02.
> Built on [[2026-12-02-recovery-inventory/research|2026-12-02-recovery-inventory]] (what is
> indexable and how each page fared) and
> [[2026-11-17-search-cliff-2026-10-03/research|2026-11-17-search-cliff-2026-10-03]] (the cause).
> The method copies `heartopia-vite/docs/pitches/recovery-after-16-08.md`: read first, one
> site-level bet, a read written down before the deploy.

## Problem

On 2026-10-03, day 9 of Google's September 2026 spam update, funsona.com dropped from **81.6 Google
impressions a day to 1–2**, and it has not moved since. The fixes that followed did not move it:
the `/404` defect fix (10-19), the archive of 680 seed quizzes (10-18/19), the rewrite of the 66
kept quizzes (10-19 → 10-22), and the November core update (11-10 → 11-24). AdSense rejected the
site again on 2026-11-25 as "Conteúdo de baixo valor". The rejection notice links Google's Search
spam policies.

What the inventory measured on 2026-12-02:

| | measured |
|---|---|
| impressions per week, whole site | **9.3** since the fix, against **571** in the 30 days before the drop |
| indexable pages | 88: 66 quizzes, 6 guides, 16 listing, trust and app pages |
| unique words per quiz page (median) | **1,168**, 83% of the page. Not thin, not templated within the site |
| who wrote the 66 quizzes and 6 guides | **an LLM, 10-19 → 10-22.** The review flag on every quiz was set by the agent, with no owner edits |
| quizzes Google re-crawled after the rewrite | 44 of 66; 42 of them indexed, earning 27 impressions in 42 days |
| top 5 quizzes before the drop | **813 impressions in 30 days → 5 in 42**, all indexed and re-crawled |
| guides published 10-22 | 3 of 3 "discovered, not indexed": not fetched in six weeks |
| queries with impressions since 10-20 | the brand ("funsona", 22 impressions, 9 clicks) and five stray ones |
| readers outside Google | **not measured.** Cloudflare Web Analytics and GA4 collect, and nobody has read them |
| plays, comments | 0 `quiz_results` in November; 0 comments ever |

Two things are wrong, for different people:

1. **For Google, the whole indexable site is one batch of machine-written pages.** The batch was
   scraped and translated before 10-03. It was rewritten by an LLM after. The URLs, the template,
   the single author and the four-day window are the same. Google's own remedy for scaled content
   is: "If you're hosting such content on your site, exclude it from Search." The 10-18 decision
   meant to put a person in the loop. The batch records show none.
2. **For AdSense, there is no evidence of anyone.** It asks for substantial unique value, a
   consistent web presence and genuine user interest. The site has no measured reader beyond a brand
   search, and no page a person wrote.

**The ceiling, stated up front.** Before the drop the site had 77 clicks a month, and AdSense paid
nothing on it in any month. At heartopia.guide's November RPM (US$0.59), a full return to September
is worth **under US$0.10 a month**. This plan is not about revenue. It keeps funsona.com alive and
seen, at a cost Lucas sets. "Park it" stays a legitimate answer at every read.

## Solution

Seven moves, each a slice in [[recovery-after-10-03]]'s plan. Each has a measurable done line.

0. **Read the November core update before changing anything** (2026-12-10). If the site recovered
   on its own, the bet (move 4) is cancelled.
1. **Read the audience instruments that already exist.** Cloudflare Web Analytics (beacon on every
   page) and GA4 (`G-Y988WVVQFH`). Get referrers and human visits a day from 2026-08-01 to now. This
   gives the "genuine user interest" bar a baseline. Lucas signs in once, since the dashboard asked
   for a login.
2. **Five quizzes, edited by Lucas by hand** (the "hand set"), and one guide. Lucas picks five he
   knows from the ten with the most impressions before the drop. He edits the live text himself,
   with no LLM pass, and adds a short note in his own voice. The byline moves from "Equipe FunSona"
   to his profile. The two scoring guides merge into one he edits. A script measures how much of the
   10-22 text changed; at least 30% must.
3. **New quizzes written by hand, one every 14 days, while the bet runs.** The first is about
   Heartopia, a game Lucas knows first-hand from building heartopia.guide. Published under his own
   profile, on a topic the batch never touched.
4. **The bet: withhold every machine-written page from Search.** The 61 quizzes outside the hand set
   go to `ads_eligible = 0`. With that one flag they get `noindex, follow`, leave the sitemap and the
   listings, carry no ad code, and stay playable by link. The four guides outside the merged one get
   `noindex` and leave the sitemap. `/login`, `/register`, `/premium` and `/profile/*` get the
   `noindex` they should have had. A category listing fewer than three kept quizzes gets `noindex`.
   The read below goes into the PR before merge. The whole move is undone with one `UPDATE` and one
   revert.
5. **Distribution outside Google, only what one person keeps up.** Bing Webmaster Tools and
   IndexNow, once. One link from heartopia.guide's pt-BR pages to the Heartopia quiz. One post per
   new hand quiz in a community where Lucas already takes part, within its rules. Each is measured
   by its referrer.
6. **Read the bet** on the pre-registered date, below.
7. **AdSense, only when the criterion below holds.** Lucas clicks "Pedir revisão". The agent never
   does.

What Google sees after move 4, as an expectation to check against the build, not a literal: 5–6
quizzes, home, `/explore` and the categories with three or more kept quizzes, `/guides` and one
guide, and four trust pages. **About 15 URLs in the sitemap, down from 84.** Each new hand quiz adds
one.

### Why this bet and not heartopia's

heartopia.guide withheld item pages with 15–46 unique words. funsona's pages have 1,168, so
length is not the lever. What every indexable funsona page shares is **who made it, how, and how
fast**. The bet changes exactly that and nothing else. The URLs stay, the template stays, and the
topics of the hand set stay, so the read compares five pages against their own September.

**Inference, not measured:** this assumes Google's site-level verdict weighs the share of
machine-made pages, as the 2022 helpful-content note said of unhelpful content ("removing unhelpful
content could help the rankings of your other content"). If the verdict is fixed on the domain, the
bet reads falsified, and that is worth knowing too.

## Architecture

No new component.

| change | where | already exists? |
|---|---|---|
| withhold 61 quizzes | one `UPDATE quizzes SET ads_eligible = 0 WHERE …` (slice 2's flag drives noindex, sitemap, listings, ad code) | yes, since #11 |
| guide `noindex` | a boolean in the guides content schema, read by `guides/[slug].astro` (`Layout` `noindex` prop) and by `sitemap.xml.ts` | prop yes, field no |
| app pages `noindex` | `noindex` on `Layout` in `login.astro`, `register.astro`, `premium.astro`, `profile/*` | prop yes |
| thin category `noindex` | `explore/[category].astro`, beside the empty-category 404 that is already there | branch yes |
| hand-edit gate | `scripts/adsense-core/rewrite/`: a word-level change ratio against the pre-edit export; `edited_by: owner` in the draft | pipeline yes, ratio no |
| hand-set list | `docs/plans/recovery-after-10-03/hand-set.csv`: slug, origin (`hand-edited` / `hand-written`), date, change ratio | no |
| the read | `docs/research/2026-12-02-recovery-inventory/queries/bet.py`: weekly impressions on the hand set, from the `sitestats` history | no |

## Scope

### In scope

- [ ] The November core update read on 2026-12-10, recorded with the number
- [ ] Web Analytics and GA4 read once, with a referrer table from 2026-08-01
- [ ] Five hand-edited quizzes and one merged, hand-edited guide, each at ≥ 30% changed
- [ ] New hand-written quizzes at one per 14 days during the bet, the Heartopia one first
- [ ] The withholding (quizzes, guides, app pages, thin categories), with the read written first
- [ ] Bing Webmaster Tools and IndexNow; one heartopia.guide link; one community post per new quiz
- [ ] The read on its date, with a verdict
- [ ] The AdSense request, only when every line of the criterion holds

### Out of scope

- **Any LLM drafting for pages that stay in Search.** It is the thing under test. An LLM may still
  check facts or spelling on Lucas's text, if he asks. It must not write the text. The project skill
  `.claude/skills/quiz-authoring/` drafts with an LLM, so its drafting steps are off for the hand
  set and for new quizzes while the bet runs. Its gate, local proof and image licence rules still
  apply.
- **Deleting or archiving more quizzes.** Withholding is reversible. Archiving is not needed for the
  test.
- **New URLs or a new domain** for the hand set. A redirect carries the history. A move without one
  throws away the September baseline the read needs.
- **Bulk changes to withheld pages** during the bet. Hand-set edits and new hand quizzes are allowed
  and dated.
- **Link building, paid traffic, link exchanges, mass posting, AI-written social posts.** These are
  the same scaled pattern pointed at another audience.
- **Bot Fight Mode, CSP, ad layout.** None of them bears on the verdict, and changing them during the
  bet blurs the read.
- **Revenue work of any kind.** See the ceiling.

## Pre-registered read for the bet (move 4)

⚠️ Copy this table into slice 04's PR description before merge, and do not edit the thresholds
afterwards.

**Metric:** Search Console impressions per week on the **hand set**, the five URLs fixed in slice 02,
with `www.` and apex merged by path. Use a two-week average. Print beside it, without deciding on
them: whole-property impressions per week, hand-set URLs with at least one impression, and the index
state of each new hand quiz.

**Why this metric:** the hand set is the part the bet keeps and changes. Its own September numbers
are the baseline, so topic demand is held constant. No Trends correction is needed, since the topics
did not change. The whole-property number moves with every new quiz added, so it stays secondary.

**Baseline**, computed for the default hand set (the top five before the drop: Mushoku Tensei, Rick
and Morty, Idade Média, arma, lobisomem/vampiro). Slice 02 recomputes it for the five Lucas picks
and writes the numbers here before slice 04 ships:

| | value |
|---|---|
| before the drop, 09-03 → 10-02 | 813 impressions in 30 days = **189.7 / week** |
| after the fix, 10-20 → 11-30 | 5 impressions in 42 days = **0.8 / week** |

**When:** 14 days after the end of the first **core** update that **begins after** slice 04's
deploy, plus the 2-day Search Console lag. Never earlier than deploy + 8 weeks. The deploy time comes
from the Pages production record, not from git. The December 2026 core update (begun 2026-11-24)
does **not** count: it began before the bet. Hard stop **2027-06-30**: with no qualifying update by
then, the result is "not tested", not "falsified".

| outcome | rule (default hand set) |
|---|---|
| **supported** | hand-set impressions **≥ 25%** of its pre-drop week (≥ **47.4 / week**) on the two-week average, **and** ≥ 3 of the 5 hand URLs with impressions in those two weeks |
| **falsified** | the read date passes below **5%** of the pre-drop week (< **9.5 / week**) |
| **inconclusive** | anything between. Hold everything and read again at the next qualifying core update, still inside the hard stop |

25% is a quarter of September's reach for five pages. Brand searches and sitelinks do not reach
quiz pages (research, finding 6), so that level means the pages rank again. 9.5 a week is twelve
times today's 0.8. At today's rate, two weeks hold 1.6 impressions on average, and 19 in two weeks is
not a fluctuation.

`queries/bet.py` prints this table; its first run, on the default hand set through 2026-11-30, is
`measurements/bet-default-hand-set-2026-12-02.txt`. The four full weeks before the drop held 117–235
impressions each, so the baseline is an ordinary month, not one peak week.

| verdict | action |
|---|---|
| supported | keep. Add hand quizzes to the kept set as they are written. The AdSense criterion becomes the next gate |
| falsified | stop. Park the site: leave it online, ask AdSense nothing, spend no more time. Whether to put the withheld quizzes back is Lucas's call, and the data gives no reason either way |
| inconclusive | keep, read again |
| not tested | Lucas decides: keep waiting, or park |

**Slice 00 uses the same metric.** If the default hand set reaches the supported bar by 2026-12-10
with no change at all, move 4 is cancelled. Moves 2, 3 and 5 still stand, because AdSense needs them.

## AdSense: do not ask again until all of this holds

Measured on one day, and pasted into slice 07 with the numbers. Every line must pass.

| # | criterion | today (2026-12-02) |
|---|---|---|
| 1 | The bet's read is **supported**, or slice 00 found the site **recovered** | not read |
| 2 | Search Console, last 28 days, whole property: **≥ 40 clicks and ≥ 800 impressions**, and brand queries ("funsona") **≤ half** of the clicks that have a query row. Before the drop, 28 days held about 72 clicks and 2,290 impressions | 2 clicks, 25 impressions, all brand |
| 3 | Readers outside Google: Web Analytics `bot = 0` **≥ 10 visits a day**, 28-day average, or **twice slice 01's 08-01 → 10-02 baseline** if that is higher. At least one referrer host other than a Google search with **≥ 30 visits** in the 28 days | not read |
| 4 | **≥ 12 indexable quizzes made or edited by Lucas by hand** (`hand-set.csv`), **≥ 4 of them published in the last 8 weeks** | 0 |
| 5 | `adsense-site-auditor` full run with **0 Blockers**, and SERP overlap measured on the hand set, each quiz under 60% | 0 Blockers on 11-05; overlap never measured |
| 6 | **≥ 90 days since the last rejection** (2026-11-25), so not before **2027-02-23** | 7 days |

Line 1 cannot pass before a core update begins and ends after slice 04's deploy, so the earliest
realistic request is **spring 2027** (inference: it depends on Google's update calendar). Line 3's
number is written now. Slice 01 can only raise it, by the rule above, never lower it.

**Why these lines.** AdSense names three things: substantial unique value (lines 4 and 5), a
consistent web presence (line 4's cadence, line 6), and genuine user interest (lines 2 and 3). Line
1 is there because the rejection links the Search spam policies. An application while Search still
withholds the site repeats 11-15. Each failed review costs 2–4 weeks and one more "no" on record.

## Proposed for the homelab (not implemented)

The homelab already collects Search Console daily (`jobs/sites.diario.yaml`, 08:23) and posts a
weekly card (`jobs/sites.semanal.yaml`, Wednesday 08:48). Both read the same `sites.db`. Two small
additions would carry the read without anyone remembering it:

| job | what | cost | proposal |
|---|---|---|---|
| `sites.semanal` | one funsona line: hand-set impressions this week, the two-week average, and where it sits against the falsified and supported bars | a `SELECT` on the existing database, plus the hand-set list from `hand-set.csv` | extend the card. The hand-set list is the only new input |
| `sites.funsona-indice` (new, monthly) | URL Inspection on the hand set and every new hand quiz. Posts any URL that is not "Submitted and indexed" | ~10 calls a month, under the 2,000 a day quota | first Monday, at a free minute per `npm run colisoes`, never 09:00 |

Neither is built here. If Lucas wants them, they are a homelab change of their own.

## Decisions for Lucas

| # | question | recommendation | what it rules out |
|---|---|---|---|
| D1 | Approve the plan? | yes, or park now. Both are honest; the ceiling is cents. **Answered 2026-12-02: yes.** | — |
| D2 | Which five quizzes form the hand set? | the five you know best among the top ten before the drop (research appendix, rows 1–10) | quizzes you would have to research to edit; those come back as LLM work |
| D3 | One new hand-written quiz every 14 days during the bet? | yes if you can give ~3 h every two weeks. Without it the bet still runs, but AdSense line 4 never passes | — |
| D4 | Guides: merge the two scoring guides and keep one, or withhold all six? | merge and keep one. It explains how this site's own engine works, which no other site can write | keeping four LLM guides in Search during the bet |

**Lucas's time, estimated (inference):** five hand edits at ~1.5 h each, the merged guide ~2 h, a
new quiz ~3 h every two weeks, distribution ~1 h once plus 15 min a post. That is **~10 h before the
bet ships and ~2 h a week while it runs**. The minimum version (slices 00, 01, 02, 04, 06) is
~10 h in all, and leaves AdSense out of reach.

## Research needed

Answered in [[2026-12-02-recovery-inventory/research|2026-12-02-recovery-inventory]]. Still open,
and none blocks the plan:

- [ ] Referrers and human visits a day, 08-01 → today (slice 01 answers it)
- [ ] SERP overlap of the hand set (`ADS-CONTENT-OVERLAP`), before the AdSense request
- [ ] Why `/register` and `/premium` are indexed while `/login` and `/profile/admin` are not.
      Moot once slice 04 ships

## Testing strategy

The live site and the live database, measured at both ends. A green suite says nothing here.

- **The withholding:** before and after, D1
  `SELECT ads_eligible, count(*) FROM quizzes WHERE status='PUBLISHED' GROUP BY 1`, plus quiz
  `<loc>` in the live `sitemap.xml`. Both equal the hand set, and the `diff` of slugs is empty. Then
  `crawl.py` and `uniqueness.py` again. The indexable set has to match the expected list, page for
  page, and every withheld quiz must serve `noindex, follow` with no `adsbygoogle`.
- **Mutation check:** flip one hand-set quiz to 0 and back, and one withheld guide's flag off and
  back. `noindex` and the sitemap must follow both ways, or the check is not checking.
- **Hand edits:** the change ratio per quiz against the pre-edit export, printed. Each must be
  ≥ 30%. Run the ratio on an untouched quiz too: it must print ~0%.
- **The read:** `bet.py` over the `sitestats` history, printed weekly from the deploy. Its oracle
  is Google's own data, not this repo.

## Success criteria

- [ ] The November update read and recorded before anything ships
- [ ] A referrer table for funsona.com exists in the research, from 2026-08-01
- [ ] The bet ships with this read in its PR, and the read happens on its date with one of the four
      verdicts and the numbers
- [ ] No AdSense request is made while any line of the criterion fails
