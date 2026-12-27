---
tags: [research, area/seo, area/content, 2026-12-26-quiz-demand]
status: active
decided:
---

# Which 100 quizzes do Brazilians look for on Google that FunSona can make as its own?

> The 100 are in [quiz-themes.csv](quiz-themes.csv), in ten batches of ten, each with a title, the search it answers and
> what makes it useful. Google suggests every one of the 100 searches word for word. 28 have high interest in Brazil and
> 47 have little competition. None is about somebody else's work, so all can carry ads and be listed.
>
> **They are a stock of themes, not a publishing queue.** New addresses are out of scope until the recovery experiment
> is read, never before 2027-02-06, and one of its outcomes is to stop working on the site.
>
> **2026-12-27:** the owner chose not to wait. Ten joke quizzes are open, and none came from this list
> ([pitch](../../pitches/recovery-after-10-03.md)).

## What was blocking

The owner asked on 2026-12-26 to look into the quizzes that fell in Google search, and for about 100 quizzes for the
site. The catalogue was translated from another site
([2026-10-18-catalogue-origin](../2026-10-18-catalogue-origin/research.md)), and no note here had measured what
Brazilians type.

## Method

All of it ran on 2026-12-26. "Measured" below means one of these rows.

| step | what ran | output |
|---|---|---|
| themes | Google's suggestions for pt-BR and Brazil, 2,301 prefixes, 0 errors (`queries/suggest.py`, `queries/seeds.txt`) | 181 candidates |
| interest | Google Trends, Brazil, 12 months, each theme beside "quiz de conhecimentos gerais" (`queries/trends.py`) | `trends_rel` in [candidates.tsv](measurements/candidates.tsv) |
| competition, portals | one web search per theme, and the quizzes in Portuguese that it showed | [competition.jsonl](measurements/competition.jsonl) |
| competition, Quizur | the addresses of the 1,452,189 quizzes in its public sitemap, matched by theme (`queries/quizur.py`) | `quizur_total` in candidates.tsv |
| the site's own past | Search Console, pages and searches, 2026-05-16 → 10-02 against 10-03 → 12-24 | `own_*` in candidates.tsv, [gsc-weekly.tsv](measurements/gsc-weekly.tsv) |
| index | URL Inspection of the 84 addresses of the sitemap | [url-inspection-2026-12-26.json](measurements/url-inspection-2026-12-26.json) |

`python3 -I docs/research/2026-12-26-quiz-demand/queries/score.py` grades the candidates again from the raw numbers and
checks the list. Its header has the thresholds.

## Findings

### 1. What fell, and where it stands

| | 2026-05-16 → 10-02 (140 days) | 2026-10-03 → 12-24 (83 days) |
|---|---|---|
| impressions | 4,093 | 147 |
| clicks | 160 | 30 |
| pages with an impression | 569 | 52 |

The best week was 2026-09-21, with 671 impressions. Every week since the drop has had between 5 and 35, and
"funsona" is the only search with clicks that Search Console names. The cause is in
[2026-11-17-search-cliff-2026-10-03](../2026-11-17-search-cliff-2026-10-03/research.md): the drop came during the
September spam update, and a verdict on a catalogue copied and translated in bulk is the inference, not a measurement.

### 2. Google is not reading new pages from the site

The three guides published on 2026-10-22 had never been fetched on 2026-12-26: two are "discovered, currently not
indexed" and one is "unknown to Google". It does come back to the old pages: 35 of the 66 quizzes were crawled in
December. A quiz published today would most likely wait too.

### 3. The biggest searches are about other people's works, and what is left is still wide

For "quiz" plus one letter, Google suggests mostly series, anime, games and bands: Harry Potter, Naruto, Jujutsu Kaisen,
K-pop, Marvel. A quiz about them carries no ads and stays out of the lists and of Google until AdSense accepts the site
(`packages/shared/src/listing.ts`), so none is on the list. What is left are ordinary choices, typed as the theme plus
"combina comigo", "eu seria" or "eu sou": hobby, haircut, tattoo, sport, saint, precious stone, what kind of mother or
father.

Before the drop the site did better on long searches than on short ones: average position 14.9 for six to nine words and
38.6 for one to three, brand excluded. That is 121 searches and 345 impressions, so it is a hint. It is why each quiz
aims at a whole sentence and not at "quiz".

### 4. Competition: the first measure was wrong

The search tool answers from the United States and never showed Quizur, so 55 of 150 themes looked free. A search
limited to quizur.com found several quizzes on themes marked free. Counting its sitemap corrected the grades: "Será que
ele gosta de mim" has no portal and 1,158 quizzes on Quizur. Among portals, Legião dos Heróis is the one to beat, with
the same theme in 34 of the 150 searches.

### 5. The site already has something people look for, and hides it

| search, Brazil, 12 months | interest (1.0 = "quiz de conhecimentos gerais") |
|---|---|
| perguntas para amigos | 3.71 |
| quiz sobre mim | 2.95 |
| quiz para amigos, quiz sobre mim para amigos | 1.58 |
| quiz você me conhece | 0.36 |

"Quiz sobre mim" and "quiz sobre mim para amigos" are the first two suggestions for "quiz s", and the first alone beats
78 of the 96 themes with a Trends number. The mode "Quanto meus amigos me conhecem" does this since #120, and every page
of it is `noindex`: `/amigos/novo` asks for a login before it shows anything. One public page that explains the mode and
opens it would answer the search with something that works. It is a new address too, so it waits for the same read.

## Verdict

- **The list is [quiz-themes.csv](quiz-themes.csv).** The order puts the best scores first, then moves a theme forward so
  that it is ready for its date, and mixes the formats. 181 candidates were measured; the 81 left out and the reason for
  each are in candidates.tsv.
- **When:** after the read of the experiment ([recovery-after-10-03](../../pitches/recovery-after-10-03.md)). The January
  2027 core update began on 2026-12-16 and had no end on 2026-12-26; the read is 14 days after it ends, plus two.
- **How many at a time:** ten at most, which is the limit of the `quiz-authoring` skill, and each text read by the owner
  before it is marked as reviewed. A hundred at once is the example that Google's policy gives.
- **Titles and ideas are drafts.** Every fact in them is checked when the quiz is written.
- **Left out on purpose:** works and brands of others, health and diagnosis, sexuality, politics, how attractive somebody
  is, fortune-telling, and anything a live quiz already answers.

## The strongest case against

- **More pages may do nothing.** The site is demoted as a whole, and its 66 quizzes, rewritten or not, barely show. If
  the read says "still demoted" and "no effect", the plan already agreed is to park the site, and this list is not used.
- **There is no money in it by itself.** The pitch puts a full return to September under US$0.10 a month of ads.
- **The plan retired new quizzes written by hand.** Making new ones is a decision for the owner to take again, with the
  read in hand.

## What this does not establish

- **How many searches a month.** Trends compares themes with each other. "Low" means that Google suggests the search but
  Trends has little or no data. Some themes are wider than the quiz: "o que é o que é" (89.8) is mostly people after
  riddles.
- **Who is on the first page in Brazil.** The portals come from one search per theme made from the United States, and
  Quizur's number counts quizzes, not positions.
- **The interest of four themes** (`salgado`, `urso`, `perfeccionista`, `solteira`): Trends answered HTTP 429 three times.
- **Whether Brazil looks for fewer quizzes than before.** The ten-year comparison failed with the same error.
- **That a page in the past means a page in the future.** `own_impressions` comes from the catalogue that fell.

## Sources

- [Spam policies for Google web search](https://developers.google.com/search/docs/essentials/spam-policies?hl=en):
  `fetches/google-spam-policies-scaled-content-2026-12-26.md`. What "scaled content abuse" is.
- [Google Search Status Dashboard, incidents](https://status.search.google.com/incidents.json):
  `fetches/google-search-status-incidents-2026-12-26.json`. The January core update has no end.
- [Quizur, robots and sitemap](https://pt.quizur.com/sitemap.xml): `fetches/quizur-robots-and-sitemap-2026-12-26.md`.
  How many quizzes it lists, and by year.
