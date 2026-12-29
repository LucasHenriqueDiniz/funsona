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

# Pitch — Recover from 10-03: rewrite half the quizzes for value, keep half as a control, and ask AdSense only after Search moves

> **Approved 2026-12-02, then changed the same day.** Lucas approved the plan (D1), then dropped all
> hand work: "eu não vou fazer porcaria nenhuma à mão nesse site". He chose an AI rewrite aimed at
> value instead ("A, faz a reescrita por IA"), knowing the chance of recovery is low. That retires
> D2, D3, D4 and the withholding of the 61 machine-written quizzes (move 4 as first written); the
> table under "Decisions" records each. The bet is now a **controlled experiment**: 33 quizzes
> rewritten, 33 left as they are, read against each other on a date fixed before the deploy.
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
Moves marked ~~struck~~ were retired on 2026-12-02 with the hand work; their slices say so.

0. **Read the November core update before changing anything** (2026-12-10). It is the last
   reading before the deploy. If the site recovered on its own, the rewrite waits for Lucas's call.
1. **Read the audience instruments that already exist.** Cloudflare Web Analytics and GA4, referrers
   and human visits a day from 2026-08-01. Lucas signs in to the dashboard once (2 min), the agent
   reads.
2. **The rewrite, on the treatment group only.** 33 of the 66 quizzes, split in
   `docs/plans/recovery-after-10-03/experiment-split.json`, rewritten by an AI in a session of its
   own (PR #24). Its rules, from Lucas's decision: value for whoever lands on the page, not fooling a detector; shorter and
   specific; concrete questions and outcomes, with examples; an outcome that says something useful
   and actionable; varied structure between quizzes; none of the AI clichés ("mergulhe", "jornada",
   "em um mundo onde", "desvende", three-adjective lists); real data only (D1 holds 38 answers in a
   year, so no user statistic at all); no false human author; same slugs and URLs. Slice 02 holds
   the acceptance criteria.
3. ~~New quizzes written by hand, one every 14 days.~~ Retired: no hand work.
4. **Deploy the rewrite in one write, after 2026-12-10.** Only the treatment group changes, in one
   D1 write after a backup, so the date is clean on the read. Nothing else in the site changes that
   week. ~~Withhold every machine-written page from Search~~: retired; the control group needs to
   stay indexed for the comparison to mean anything.
5. **Distribution outside Google, reduced to what costs no writing.** Bing Webmaster Tools and
   IndexNow, once, if Lucas spends the 10 minutes of sign-in. The heartopia.guide link and the
   community posts are retired: both depended on hand-written quizzes, and AI-written posts stay out
   of scope.
6. **Read the experiment** on the pre-registered date, below.
7. **AdSense, only when the criterion below holds.** Lucas clicks "Pedir revisão". The agent never
   does.

## The experiment

**Design.** The split is `docs/plans/recovery-after-10-03/experiment-split.json`, written by the
rewrite PR (#24) and not edited by this plan. Its rule, quoted from the file: quizzes sorted by impressions in the 30
days before the drop, ties by slug, and a serpentine ABBA over the list, so ranks 1–2, 3–4, …
each hold one treatment and one control quiz. Those are the experiment's 33 pairs: two quizzes with
about the same Search exposure, one rewritten. Six guides are split in the same file and not
rewritten.

| group | quizzes | pre-drop impressions (30 d), per the file | per week | ratio 10-20 → 11-30 (A/A) |
|---|---|---|---|---|
| treatment | 33 | 754 | 175.9 | 1.8% |
| control | 33 | 562 | 131.1 | 1.1% |

The gap is 14.6% of the 1,316 impressions, and most of it is one quiz: Mushoku Tensei held 388,
its pair partner 166. That is why the main test compares pairs, not group totals. **A/A check,
run 2026-12-02** on the six weeks before any rewrite: 5 pairs favour the treatment group, 4 the
control, 10 tie, and the read prints "inconclusive". It does not invent an effect where there is
none. The treatment group already sits at 1.6× the control's ratio with no change at all, which is
why "helps" needs the sign test as well as the 2× ratio.

**What changes in the treatment group:** the visible text (description, intro, questions, answers,
outcomes) and `updated_at`, so `lastmod` in the sitemap. URL, slug, cover, outcome images,
template, author card ("Equipe FunSona"), category and links stay; PR #24 also keeps titles,
outcome keys and scoring weights.

**What the control group keeps:** everything, including the 10-19 → 10-22 text.

**Changes that reached every quiz page after the write**, the same in both groups, so the read can
name them:

| date | change |
|---|---|
| 2026-12-22 | `og:image` and the JSON-LD `image` point at the quiz's cover instead of a generated SVG that no network draws (#59). Head only: no visible text, title or layout |
| 2026-12-23 | the Google Fonts stylesheet comes from a link in the head instead of an `@import` in the CSS (#87). Loads sooner; same fonts, no text or layout change |
| 2026-12-24 | the whole visual of the site (#91): layout, colours, type, header and footer of every page. Title, description, headings, JSON-LD and quiz text are the same on the 66. The header gains a link to `/leaderboard`, which stays `noindex`, and the interface gains a few words (like, report, the comment box) |
| 2026-12-27 | ten more quizzes in the lists and in the related quizzes, in both groups (below). The page's own head and text are the same |
| 2026-12-27 | a `Permissions-Policy` response header turns off camera, microphone and location (#47). Nothing in the HTML changes |
| 2026-12-27 | quizzes about brands enter the lists, seven of them new (below). The 66 pages are the same with and without them: 0 of 66 differ, related quizzes included |
| 2026-12-27 | the note about brands, at the end of the page and in the footer, has new words, and the footer gains a link to `/rights`, which stays `noindex`. The same on every page |
| 2026-12-27 | 32 more quizzes in the lists, and then 23 (below). A cover drawn in the sticker look has its own card in the lists and its own first screen; the covers of the 66 are photos and keep theirs. The 66 pages are the same after each write: 66 of 66 with the same head and text |
| 2026-12-27 | the home opens with the quizzes of the season and the newest drawn covers, and not with the five most liked. The 66 pages do not change, but four of them lose their link from the home: `qual-personagem-overwatch-e-voce`, `qual-classe-de-rpg-combina-melhor-com-voce-descubra-sua-classe-ideal` and `qual-jogo-de-pc-voce-deve-jogar-a-seguir` (control), and `que-tipo-de-queijo-malcheiroso-voce-e-descubra-agora` (treatment). The six of "Em alta" keep theirs |
| 2026-12-27 | the cards of drawn covers show their category again, and the 52 new quizzes about nobody else's work say "Oficial", on the card and beside the author. Not the 20 about brands, where the word would look like the brand's, nor the 66. On every card narrower than 192 px the category is a little smaller. "Trivia" and "Conhecimentos" take only quizzes with a right answer: eight personality tests left them. The 66 pages, and the 198 cards on them, say what they said |
| 2026-12-27 | 34 of the 66 are other quizzes at the same address (below, D10). On a computer, a long title on a drawn cover is smaller: Play was under the first screen of a 1366 x 768 laptop on 40 of 54 pages about brands, and now on none of 106. The other 32 pages do not change |
| 2026-12-27 | the site in English, under `/en`, with 89 quizzes of its own (below). The pages in Portuguese gain a link to the other language in the header and in the menu, and `hreflang` when the page exists in both. In a few places a space that the compiler dropped between two words is back. Title, description and text of the 32 other pages do not change |
| 2026-12-28 | the other 32 of the 66 are other quizzes at the same address too (below, D12), so no page of either group has a text of the experiment any more. The template does not change: in the site only the list with the colours of the covers does |
| 2026-12-28 | the 32 of the line above have a version in English (below, D13), so each of the 32 pages gains the link to it and `hreflang`. In `qual-e-o-meu-nome-de-super-heroi` three sentences change: the Brazilian hero in it was never electric, and the page no longer says that nobody else has those eight names. In `devo-terminar-com-meu-namorado-teste-para-ajudar-na-decisao` one emoji changes. Nothing else in the 32 does |

**New addresses, by the owner's decision of 2026-12-26.** Ten joke quizzes went in outside the 66 (`scripts/originals/`), closed:
`noindex`, no ads, out of the lists, the related quizzes and the sitemap, so the pages of both groups are the same as before.
Four of them redo a theme of the core with another idea, at another address.

**All ten were opened the same night**, by the owner's word and without waiting for the read: they are in the lists, in the sitemap
(94 addresses) and open to Google, and they enter the related quizzes of pages that share a tag, in both groups. Four pairs now
have a rival on the same theme, two on each side, so **the read gives Q2 twice: over the 19 pairs, and over the 15 without pairs
2, 3, 4 and 16**. If the two disagree, the 15 decide (14 since the seven below).

| pair | page of the core | group | new page on the theme |
|---|---|---|---|
| 2 | `quem-voce-teria-sido-na-idade-media-quiz-interativo` | control | `o-que-voce-seria-na-idade-media` |
| 3 | `voce-e-um-lobisomem-ou-um-vampiro-descubra-com-este-questionario` | treatment | `lobisomem-ou-vampiro-versao-brasileira` |
| 4 | `quem-sao-voces-entre-os-quatro-cavaleiros-do-apocalipse` | treatment | `quatro-cavaleiros-do-apocalipse-do-role` |
| 16 | `qual-pecado-mortal-voce-e-descubra-seu-lado-sombrio` | control | `qual-pecado-capital-voce-cometeu-essa-semana` |

**Seven more on 2026-12-27, about brands and with the brands' own pictures**, by the owner's decision of that day: AdSense waits
until the site has readers, and traffic comes first
([2026-12-27-brand-images](../research/2026-12-27-brand-images/research.md)). Their tags are in Portuguese, and the 66 have theirs
in English, so none of the seven enters the related quizzes of a page of the core. Three themes meet the core again:

| pair | page of the core | group | new page on the theme |
|---|---|---|---|
| 4 | `qual-personagem-de-naruto-seria-seu-arqui-inimigo-descubra-seu-rival-ninja` | control | `qual-personagem-de-naruto-voce-e` |
| 19 | `qual-personagem-de-naruto-e-a-sua-alma-gemea` | control | the same |
| 23, 32 | `qual-personagem-de-harry-potter-e-sua-alma-gemea-descubra-aqui`, `qual-personagem-de-harry-potter-e-o-seu-arqui-inimigo` | control | `qual-casa-de-hogwarts-voce-e`, `quiz-de-harry-potter` |
| 31 | `a-qual-divindade-voce-deve-rezar` | treatment | `qual-e-o-seu-pai-divino` |

Pairs 23, 31 and 32 were already out of the read, with fewer than 5 impressions in the baseline. Pair 19 is in it, so the second
reading of Q2 loses it too: **the 14 pairs without 2, 3, 4, 16 and 19 decide when the two disagree.**

The first ten were written on 2026-12-27 between 02:00 and 02:02 UTC with `publish.mjs insert --target remote`. The counts by `status` and
`ads_eligible` went from 698 / 14 / 66 to 698 / 24 / 66, as in the dry run. The ten rows equal the files, the ten pages answer
200 with `noindex`, the sitemap still has 84 addresses with none of them, and the 66 pages serve the same head and text as before
the deploy. The export before the write is `2026-12-26-before-original-quizzes.sql` on the owner's machine, restored and compared.
The bookmark is `0000c517-00000000-0000514e-068fbb89a4dba69e2978ef2618d21680`. The undo is in the header of `publish.mjs`.

They were opened on 2026-12-27 at 02:40 UTC with `publish.mjs open --target remote`: 698 / 24 / 66 became 698 / 14 / 76, as in the dry run,
and only the ten rows changed. The ten pages have no `noindex`, and the 66 serve the same head and text. The export before it is
`2026-12-26-before-open-originals.sql`, restored and compared, and the bookmark is
`0000c521-00000000-0000514e-c89b72a70ae4dae40061fb06ffd3d111`.

The seven went in closed on 2026-12-27 between 06:36 and 06:37 UTC, and were opened at 06:49, after the deploy of #135:
698 / 14 / 76 became 698 / 21 / 76 and then 698 / 14 / 83, as in the dry run, and only the seven rows changed. The seven rows equal
the ones of the dry run, and the 189 picture files on R2 equal the local ones. The seven pages have no `noindex`, no ads script and
no broken picture, and the 66 serve the same head and text as before the deploy. The exports are
`2026-12-27-before-brand-quizzes.sql` and `2026-12-27-before-open-brand-quizzes.sql`, both restored and compared. The bookmarks are
`0000c560-00000000-0000514e-e583a67275dd46ff2fd0af2f9baecf94` and `0000c560-0000002a-0000514e-80709b2a29fb8c91abf5a13a8e18ceef`.

The seven brought back two category pages that had no quiz and answered 404, `/explore/trivia` and `/explore/music`, with one quiz each
under a long text of ours. A category is offered to Google from three quizzes on: with fewer, visitors can open the page, and it is
`noindex` and out of the sitemap (101 addresses).

**55 more on the same day, to pull clicks**, by the owner's word ("pode fazer quiz a rodo que puxe clicks"): he is close to giving up on
AdSense and wants readers first. All have Portuguese tags, so none enters the related quizzes of a page of the core. They have one
look, the one he chose: an animal cut out with a white edge, rays, huge words, a picture in every question. The `new-quizzes` skill
has the look and the steps. Themes that meet the core again:

| pair | page of the core | group | new page on the theme |
|---|---|---|---|
| 5 | `ainda-amo-meu-ex-teste-para-descobrir-seus-sentimentos` | treatment | `que-tipo-de-ex-voce-e` |
| 6 | `qual-vingador-voce-e-descubra-seu-vingador-marvel` | treatment | `qual-personagem-da-marvel-voce-e` |
| 17 | `qual-pokemon-voce-deve-jogar-como` | treatment | `qual-pokemon-voce-e` |
| 25 | `qual-personagem-disney-e-sua-alma-gemea` | control | `qual-princesa-da-disney-voce-e` |
| 30 | `teste-de-personalidade-divertido-e-revelador-3` | control | `teste-de-personalidade`, `verdade-ou-desafio`, `que-tipo-de-pessoa-voce-e` |

Pairs 25 and 30 were already out of the read. Pairs 5, 6 and 17 leave the second reading of Q2, so **the 11 pairs without 2, 3, 4, 5, 6,
16, 17 and 19 decide when the two disagree.** A verdict asks for eight pairs that are not ties, so with 11 an inconclusive read is now
the most likely one.

The writes of that day, all with `publish.mjs`, each with an export restored and compared with production and a dry run that gave the
same counts:

| UTC | what | `ARCHIVED` / closed / open | export, on the owner's machine | bookmark |
|---|---|---|---|---|
| 12:22 | `qual-e-o-seu-pai-divino` gets the film's official GIFs | 698 / 14 / 83, no change | `2026-12-27-before-percy-gifs.sql` | `0000c5bb-00000000-0000514e-fe405e7c2c4f705562085a99c6ef8157` |
| 14:38–14:42 | 32 quizzes in, and then open | 698 / 14 / 83 → 698 / 46 / 83 → 698 / 14 / 115 | `2026-12-27-before-32-quizzes.sql` | `0000c5dc-00000000-0000514e-7daba2280d95eeb4bae67e6b37575c21` |
| 15:41–15:46 | the 17 older quizzes of `scripts/originals/` get the new look (the words stay, and the credits say where the pictures are from now), and 23 quizzes go in and open | 698 / 14 / 115 → 698 / 37 / 115 → 698 / 14 / 138 | `2026-12-27-before-second-wave.sql` | `0000c5eb-00000000-0000514e-1f5abd273a90a8ec98628144ae93d2eb` |
| 16:01 | three quizzes get the tag `Ano Novo`, which the home looks for | 698 / 14 / 138, no change | `2026-12-27-before-new-year-tag.sql` | `0000c5f2-00000000-0000514e-8ab0b14c9dad1f56530f5ac951d727b4` |
| 18:26 | the 34 quizzes of the core about brands (above, D10), after the deploy of #143 | 698 / 14 / 138, no change; `others_work` goes from 66 empty / 52 no / 20 yes to 32 / 52 / 54 | `2026-12-27-before-34-brand-quizzes.sql` | `0000c613-00000000-0000514e-f1422d152e3672451e2fc6ba0902a2a5` |
| 20:15–20:17 | 89 quizzes in English go in closed, and open after the deploy of #144. The 89 in Portuguese they come from say where their version is (`settings.versions`) | 698 / 14 / 138 → 698 / 103 / 138 → 698 / 14 / 227 | `2026-12-27-before-89-english-quizzes.sql` | `0000c632-00000000-0000514e-f90db85eac1c063b5943e719a7e004d2` |

After them every row equals its file, the pages answer 200 with no `noindex` and no broken picture, the pages about brands have no ads
script, the sitemap has the 138 quizzes of the database, and Bing was told of the new addresses. To undo a look, write the row back
from the export.

**The site in English, since 2026-12-27 (#144).** The owner: "a ideia inicial era tipo o site ter várias línguas e daí o quiz define a
língua do quiz". So a quiz has one language, and the English one is another quiz with the same pictures. 89 of the 106 in
`scripts/originals/` have one; the other 17 only make sense in Brazil. After the write 195 of 195 rows equal their files, the 355
addresses of the site in English answer 200 with no Portuguese in them but what users wrote, the 638 new pictures answer, and no list
in Portuguese has an English quiz. Six agents wrote them. The titles and covers of all 89 were read again after
them, every right answer of the six trivia quizzes, and the whole text of six others. The risk: Google may take 89 pages written in one day for bulk content, and in English there is much more
competition. To close it: `UPDATE quizzes SET ads_eligible = 0 WHERE language = 'en'`. The sitemap drops `/en` by itself.

**32 more in English on 2026-12-28.** The 32 quizzes of D12 have a version too, so 121 of the 138 open in Portuguese have one, all but the 17 that only
make sense in Brazil. The pictures, the points and the emoji are the ones of the Portuguese quiz. The words are written for the United
States: the Texas heat, Black Friday, a sushi bar in Little Tokyo. The five about a relationship keep no result and have no ads there
either, and say where to call in the United States: 911, the National Domestic Violence Hotline, love is respect for teens, and 988.
One agent wrote all of them. Four others read them as American readers would, every line twice, and about 170 lines that sounded
translated were written again. A fifth looked up 30 statements, most of them not in the Portuguese texts: 24 were right, and the other
six were corrected. The risk is the one of the 89 of the day before: many pages in two days.

The write was on 2026-12-28, after the deploy of #148: in and closed at 23:06 UTC, open at 23:07, with `publish.mjs`. The counts go from
698 / 14 / 227 to 698 / 46 / 227 and then 698 / 14 / 259, as in the dry run. After it the 64 rows of the 32 pairs equal their files, no other
row changed, the 64 pages answer 200 with the right language, texts and link to each other and no broken picture, the five about a
relationship have no ads script and the other 27 have it, and no list in Portuguese has one of them. The sitemap goes from 263 addresses to
295, with nothing lost, and Bing was told. To undo it: `UPDATE quizzes SET ads_eligible = 0` on the 32 slugs in English, and the two texts in
Portuguese from the export, `2026-12-28-before-32-english-quizzes.sql` on the owner's machine, which had the same rows as production in its
28 tables right before the write. The bookmark is `0000c7b4-00000000-0000514f-a7b39440aa2c1c2df7ae69d3ced71ee3`.

**The 89 of the day before were read again the same night.** Four agents read them once, at low effort, by the owner's choice. 90 pieces of
text changed in 54 quizzes. Two pairs, Sanrio and The Vampire Diaries, had 18 emoji beside the wrong answer in both languages; the answers
and their points were in the right order. And 20 pages about brands said "GIFs, by undefined" at the end, with a dead link, since the day
they went in. All those GIFs are from official channels, and the credit names them now. `publish.mjs check` refuses a quiz with that word,
and `compile.mjs` a GIF whose channel is not known.

| UTC | what | `ARCHIVED` / closed / open | export, on the owner's machine | bookmark |
|---|---|---|---|---|
| 23:25 | the texts of 54 quizzes, and the emoji in the Portuguese ones of the two pairs: 56 rows | 698 / 14 / 259, no change | `2026-12-28-before-second-reading.sql` | `0000c7b7-00000000-0000514f-9a141c30800d17a94f8f91944308a67f` |
| 23:30 | the credits of 20 | 698 / 14 / 259, no change | `2026-12-28-before-gif-credits.sql` | `0000c7b8-00000000-0000514f-be6c22690f86ae02d90e38ebf8e61b47` |

Each export restored with the same rows as production, and each dry run gave the same counts. After them only those rows had changed, each
equals its file, and the 73 pages answer with no broken picture. To undo it, write the rows back from the export.

**Google was asked for the pages on 2026-12-29**, by the owner's word. That matters to the read: from this day on Google knows of the whole
site. It had last read the sitemap on 12-25, with 84 addresses. Sent again in Search Console at 11:28 UTC, it was read two seconds later, with 295.
Then 11 pages were requested by hand, which is all that Google takes in a day: the five quizzes about the turn of the year, `/en` and `/en/explore`, which it
still had as 404, the home, and three quizzes that people look for. By URL Inspection, of the 295 addresses:

| | before | an hour later |
|---|---|---|
| indexed | 63 | 66 |
| read and left out | 16 | 16 |
| known and not read | 10 | 120 |
| unknown | 201 | 88 |
| 404 from August | 5 | 5 |

Four of the 11 were read within minutes: the home again, and three quizzes for the first time, all three indexed. There is no manual
action and no security problem. The January 2027 core update, from 12-16, had not ended.

**34 of the 66 are written again on 2026-12-27, the ones about brands.** The owner, told that the 66 were frozen until the read: "os que
a gente já tem, que são de marca, assim, tinha que ter" (the brand's own pictures). So text, pictures and cover change at the same
address: 14 of the treatment group and 20 of the control. They are in `scripts/originals/quizzes/`, with scenes of the owners' official
channels on GIPHY and YouTube, and with `others_work = 1`, so they carry no ads any more. What it does to the read:

- **Q2 is over.** Of the 19 pairs it uses, 15 lose a page. The four whole ones with no rival (9, 10, 13 and 18) are fewer than the eight
  that a verdict asks for, so it reads "inconclusive" whatever the numbers. Whether a rewrite for value helps will not be known.
- **Q1, the site, can still be read**, over the 66 addresses. The 34 had 803 of the 1,316 impressions of the baseline month, so a return
  would be of the new pages as much as of the old.
- The other 32 pages say what they said (until the next day, below), but for one card of their related quizzes: the 34 have their tags in
  Portuguese now, and left it.
- Ten results are gone, most of them for another character, because no official picture of the first one was found. A count kept under an
  old key is not shown (`outcomesOf` in `quiz-counts.ts` lists the results that the quiz has now).

**The other 32 are written again on 2026-12-28.** Asked whether the old ones that are not about a brand get the new look too, the owner said
yes. Same address and same result keys, and all the rest is new: title, questions, answers and results, a drawn cover, and a picture in every
question and result. 19 were of the treatment group and 13 of the control. So the 66 are in `scripts/originals/quizzes/`, and none has the
text of October nor the one of 2026-12-12. What it does to the read, and to the pages:

- **Q2** was over since the day before. The two groups mean nothing now.
- **Q1 can still be read**, over the same 66 addresses. A return would say that the site is back with new pages, and nothing about the old
  text. The 32 had 513 of the 1,316 impressions of the baseline month.
- **Five have no ads and keep no result** (`private_result`): the ones about an ex, a boyfriend, a husband, a girlfriend, and love or
  friendship. In them one answer about fear, threat or control decides the result alone, and every result says where to call (190, 180, 100).
- The pages about superheroes, RPG classes and anime name somebody else's work in the text and show no picture of it. They say at the end that
  the quiz has no link with the owners, and keep their ads.
- No result is gone, and one is new: the golden lion tamarin (`mico_leao`) in the quiz about primates.
- An agent looked up 387 statements of the texts on the web, from what each god does to the season of the cruises. Nine were wrong and
  twelve doubtful, and all 21 were written again before the write.

The write was on 2026-12-28 at 19:21 UTC, after the deploy of #146, with `publish.mjs update`. The counts stay 698 / 14 / 227, as in the dry
run, and `others_work` goes from 32 empty / 88 no / 107 yes to 0 / 120 / 107, so the 32 say "Oficial" too. After it the 32 rows equal their
files and no other row changed, the 32 pages answer 200 with the new title, description and results and no broken picture, the five about a
relationship have no ads script and the other 27 have it, and the sitemap has the same 263 addresses, with a new date on the 32. To undo it, write the
rows back from the export, `2026-12-28-before-32-core-quizzes.sql` on the owner's machine. Its 28 tables had the same number of rows as
production right before the write. The bookmark is `0000c778-00000000-0000514f-840a3380afa58d7ae47aab4edf6806d4`.

**Guides:** split in the file, not rewritten, and outside the read. Six guides held 6 impressions
in the baseline month, and three have never been fetched: no split of them can be read.

**What this can and cannot tell (inference):**

- If only the rewritten quizzes come back, value-focused rewriting moves pages even under the
  site-level demotion. That would be the useful answer.
- If both groups come back together, the read cannot separate a site-wide lift caused by the
  rewrite from a core update lifting everything. It shows recovery, not its cause.
- The rewrite is, mechanically, the thing Google's scaled-content policy names ("Using generative AI
  tools … to generate many pages without adding value"). The variable under test is the value. The
  most likely outcome, by Lucas's own estimate and this research's, is that neither group moves.
- The new `lastmod` invites a recrawl of the treatment pages only. A faster recrawl is part of the
  treatment, not a confound to remove, but it means "helps" could partly be "re-evaluated sooner".

## Architecture

No new component.

| change | where | already exists? |
|---|---|---|
| the split | `docs/plans/recovery-after-10-03/experiment-split.json` (PR #24) | no |
| the drafts and their measures | `scripts/adsense-core/experiment/` (PR #24) | no |
| the write | `scripts/adsense-core/rewrite/apply.mjs`. It refuses any draft without `reviewed: true`, and these drafts are unreviewed by decision. `--unreviewed-experiment` (PR #24) takes the 33 together, only while they say `reviewed: false`; marking them reviewed would repeat the 10-19 → 10-22 record | pipeline yes, unreviewed path in PR #24 |
| `lastmod` | `sitemap.xml.ts` already prints `updated_at`, and `apply.mjs` sets it | yes |
| the read | `docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py`, live from Search Console, reading the split file | no |

## Scope

### In scope

- [x] The November core update read, recorded with the number (2026-12-12: still demoted, 1.0 a week against 307.1)
- [ ] Web Analytics and GA4 read once, with a referrer table from 2026-08-01
- [ ] The 33 treatment quizzes rewritten, gated and measured, in one PR (#24, its own session)
- [ ] One production write of the 33 after 2026-12-10, measured on the live site
- [ ] Bing Webmaster Tools and IndexNow, if Lucas signs in
- [ ] The read on its date, with both verdicts
- [ ] The AdSense request, only when every line of the criterion holds

### Out of scope

- ~~**Any change to the control group** until the read. A fix to a control quiz ends the experiment
  for its pair.~~ Changed by D10 for the 34 quizzes about brands.
- **Hand work of any kind.** Lucas's decision of 2026-12-02.
- **Withholding, deleting or archiving quizzes.** The control needs to stay in Search.
- **Renamed slugs, renamed outcome keys, new URLs in the core.** A move throws away the September baseline; a
  renamed key loses its image. The original quizzes of 2026-12-26 are outside the core (above).
- **User statistics on the pages.** D1 holds 38 answers across 19 quizzes in a year; no aggregate of
  that is honest.
- **Link building, paid traffic, link exchanges, mass posting, AI-written social posts.**
- **Bot Fight Mode, CSP, ad layout, app-page `noindex`.** None bears on the read, and each would be a
  second change on the date. App-page `noindex` can follow the read.
- **Revenue work of any kind.** See the ceiling.

## Pre-registered read

⚠️ Copy this section into the rewrite deploy's PR, and do not edit the thresholds after the deploy.
`docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py` holds the same numbers.

**Metric:** Search Console impressions per week per quiz, `www.` and apex merged by path, divided by
the same quiz's impressions per week in the baseline (2026-09-03 → 10-02). The read window is the two
full Monday-to-Sunday weeks ending on or before the read date.

**Q1, the site.** All 66 quizzes together. **Recovered** at ≥ 25% of the baseline week (≥ 76.8 /
week), **still demoted** under 5% (< 15.4 / week), **partial** between.

**Q2, the rewrite.** The pairs are ranks 1–2, 3–4, … of the split file. The read uses the 19
pairs where both quizzes had ≥ 5 baseline impressions. A pair is a win
when the rewritten quiz has the higher ratio, a loss when the control does, a tie when equal (both 0,
mostly); ties are dropped. Group ratios R_T and R_C are over all 33 quizzes each.

| verdict | rule |
|---|---|
| **helps** | ≥ 8 non-tied pairs, one-sided sign test on wins p < 0.05, **and** R_T ≥ 2 × R_C |
| **hurts** | ≥ 8 non-tied pairs, sign test on losses p < 0.05, **and** R_C ≥ 2 × R_T |
| **no effect** | ≥ 8 non-tied pairs, wins ≤ losses, **and** R_T < 1.25 × R_C |
| **inconclusive** | anything else, including fewer than 8 non-tied pairs |

The verdicts were checked on synthetic data over the real split before this was written: 30% /
3% reads "helps" (18 wins, 0 losses), 1% / 20% reads "hurts" (0 / 17), 40% / 40% reads
"recovered" and "no effect", and 2% / 2% reads "inconclusive". The A/A run on the real six weeks
before the rewrite reads "inconclusive".

**The experiment started on 2026-12-12 at 22:50 UTC**, the time of the write (slice 04). Eight weeks
later is 2027-02-06.

**When:** 14 days after the end of the first **core** update that **begins after** the rewrite's
production write, plus the 2-day Search Console lag. Never earlier than the write + 8 weeks. The
December 2026 core update (begun 2026-11-24) does **not** count. Hard stop **2027-06-30**: with no
qualifying update by then, the result is "not tested".

| Q1 \ Q2 | action |
|---|---|
| any, Q2 **helps** | rewrite the control group the same way, in one write, and read again at the next core update |
| recovered, Q2 no effect or inconclusive | keep both as they are; the AdSense criterion becomes the next gate |
| still demoted or partial, Q2 **no effect** or **hurts** | stop. Park the site: online, no AdSense request, no more time. If "hurts", restoring the 33 from the before export is Lucas's call |
| still demoted or partial, Q2 inconclusive | keep, read again at the next qualifying core update, inside the hard stop |
| not tested | Lucas decides: keep waiting, or park |

**Slice 00 uses Q1.** If the site reads "recovered" on 2026-12-10 with no change at all, the
rewrite waits for Lucas's call before it ships.

## AdSense: do not ask again until all of this holds

Measured on one day, and pasted into slice 07 with the numbers. Every line must pass.

| # | criterion | today (2026-12-02) |
|---|---|---|
| 1 | The read says Q1 **recovered**, or Q2 **helps** with R_T ≥ 25% | not read |
| 2 | Search Console, last 28 days, whole property: **≥ 40 clicks and ≥ 800 impressions**, and brand queries ("funsona") **≤ half** of the clicks that have a query row. Before the drop, 28 days held about 72 clicks and 2,290 impressions | 2 clicks, 25 impressions, all brand |
| 3 | Readers outside Google: Web Analytics `bot = 0` **≥ 10 visits a day**, 28-day average, or **twice slice 01's 08-01 → 10-02 baseline** if that is higher. At least one referrer host other than a Google search with **≥ 30 visits** in the 28 days | not read |
| 4 | ~~≥ 12 indexable quizzes made or edited by Lucas by hand~~ **Retired 2026-12-02** with the hand work. This removes the only human-curation signal the plan had; AdSense's "manual review or curation" wording makes a request on lines 1–3, 5–6 weaker than the one first planned (inference) | — |
| 5 | `adsense-site-auditor` full run with **0 Blockers**, and SERP overlap measured on 10 treatment quizzes, each under 60% | 0 Blockers on 11-05 ([audit](../plans/adsense-low-value-content/audit-2026-11-05.md)); overlap never measured |
| 6 | **≥ 90 days since the last rejection** (2026-11-25), so not before **2027-02-23** | 7 days |

Line 1 cannot pass before a core update begins and ends after the rewrite's write, so the earliest
realistic request is **spring 2027** (inference: it depends on Google's update calendar).

**Why these lines.** AdSense names three things: substantial unique value (line 5), a consistent web
presence (line 6), and genuine user interest (lines 2 and 3). Line 1 is there because the rejection
links the Search spam policies. An application while Search still withholds the site repeats 11-15.
Each failed review costs 2–4 weeks and one more "no" on record.

## Proposed for the homelab (not implemented)

The homelab already collects Search Console daily (`jobs/sites.diario.yaml`, 08:23) and posts a
weekly card (`jobs/sites.semanal.yaml`, Wednesday 08:48). Both read the same `sites.db`. One small
addition would carry the read without anyone remembering it:

| job | what | cost | proposal |
|---|---|---|---|
| `sites.semanal` | one funsona line: treatment and control impressions this week against their baselines (R_T, R_C), and the site's Q1 band | a `SELECT` on the existing database, plus the split file | extend the card. The split file is the only new input |

The monthly URL Inspection job first proposed here is dropped: with no hand set, it watches nothing
the weekly line does not. Neither is built here. If Lucas wants it, it is a homelab change of its
own.

## Decisions

| # | question | answer |
|---|---|---|
| D1 | Approve the plan? | **Yes, 2026-12-02.** |
| D2 | Which five quizzes form the hand set? | **Retired 2026-12-02**: "eu não vou fazer porcaria nenhuma à mão nesse site". No hand set |
| D3 | One new hand-written quiz every 14 days? | **Retired 2026-12-02**, same reason |
| D4 | Guides: merge two and keep one, or withhold all six? | **Retired 2026-12-02**: the merge was hand work. Guides stay unchanged and outside the experiment (6 baseline impressions, nothing to read) |
| move 4 | Withhold the 61 machine-written quizzes? | **Retired 2026-12-02**: Lucas chose "A, faz a reescrita por IA". The control group must stay indexed |
| D5 | Deploy the rewrite after slice 00's read (2026-12-10)? | the plan's default: yes, unless slice 00 reads "recovered". **Read 2026-12-12: "still demoted", so yes**, once slices 02 and 04 meet what they list |
| D7 | Four of the 33 drafts were written without reading the full live text, and PR #24 asks for a human review. Who does it? | **An AI, 2026-12-12**: "Sim, a IA revisa". Done the same day, recorded in slice 02. The drafts stay marked as unreviewed by a person |
| D8 | May the write script accept texts no person has reviewed, marked as such? Without it slice 04 cannot run | **Yes, for these 33 only, 2026-12-12**: "pode liberar o script para esses 33". `apply.mjs --unreviewed-experiment`, in PR #24. Any other draft is still refused |
| D9 | 22 of the 33 drafts are light edits of the live text (slice 02). Run the experiment as it is, or rewrite those further first? | **Rewrite first, 2026-12-12.** The agent's recommendation, taken under Lucas's "vai fazendo automático o que precisa". He was not asked this one directly. Done the same day: 51% → 6% of the live wording on average, 18% at most. Limit and numbers in slice 02 |
| D10 | Redo now the quizzes of the 66 that are about brands, with the brands' own pictures, and lose Q2? | **Yes, 2026-12-27**, after hearing that they were frozen for the read. 34 quizzes, both groups (above) |
| D11 | One language to a quiz, and the site in English with quizzes of its own, instead of a translation of each quiz? | **Yes, 2026-12-27**, his own idea: "acho que isso seria bom para aumentar o tráfego". Out the same day (above) |
| D12 | Redo the other 32 of the 66 too, the ones about no brand, in the look of the new covers? | **Yes, 2026-12-28.** 32 quizzes, both groups (above). Q2 was already over, and Q1 reads the site and not a text |
| D13 | A version in English of those 32 too? | **Yes, 2026-12-28.** 32 quizzes with addresses of their own (above) |
| D6 | Sign in to Cloudflare (2 min) and Bing Webmaster Tools (10 min)? | optional. Without Cloudflare, AdSense line 3 cannot be measured |

**Lucas's time:** nothing until the read. Optional: 2 minutes of
Cloudflare dashboard sign-in, 10 minutes of Bing.

## Research needed

Answered in [[2026-12-02-recovery-inventory/research|2026-12-02-recovery-inventory]]. Still open,
and none blocks the plan:

- [ ] Referrers and human visits a day, 08-01 → today (slice 01 answers it)
- [ ] SERP overlap of 10 treatment quizzes (`ADS-CONTENT-OVERLAP`), before the AdSense request
- [ ] Why `/register` and `/premium` are indexed while `/login` and `/profile/admin` are not

## Testing strategy

The live site and the live database, measured at both ends. A green suite says nothing here.

- **The drafts, in PR #24:** the gate (`check.mjs`) on all 33; words and cliché counts per quiz,
  before and after; a local build. Slice 02 sets the bar.
- **Production, after the write:** D1 `updated_at` changed on exactly the 33 treatment slugs and on
  none of the control; every treatment URL answers 200 on funsona.com; the sitemap's quiz URL set is
  identical before and after (`diff` empty); `lastmod` moved on the 33 and only on them.
- **The read:** `read_experiment.py`, which takes its oracle from Google's data, not from this repo.
  Checked on synthetic data and on an A/A window over the real split (above).

## Success criteria

- [x] The November update read and recorded before the rewrite ships (2026-12-12)
- [x] The rewrite ships in one write, with this read in its record, and the production checks above pass (2026-12-12, slice 04)
- [ ] The read happens on its date with both verdicts and the numbers
- [ ] No AdSense request is made while any line of the criterion fails
