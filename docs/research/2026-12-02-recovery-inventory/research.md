---
tags: [research, area/seo, area/monetization, 2026-12-02-recovery-inventory]
status: active
decided:
---

# What funsona.com asks Google to judge on 2026-12-02, and how each page has fared since 10-03

> Eight weeks after the drop, nothing has come back: 1.0–1.6 impressions a day against 81.6 before,
> through the archive, the rewrite, the `/404` fix and the November core update. The 88 indexable
> pages are **not** thin: a quiz page carries a median of 1,168 words found on no other page of the
> site. What they are is machine-written. Every quiz and guide Google can index was drafted by an
> LLM in the week of 10-19, and the review flag on every quiz was set by the agent with no owner
> edits. No measured reader comes from anywhere but a search for the brand.
>
> **2026-12-12:** the November core update was read and the site is still demoted, at 0.3% of its
> baseline. See "Outcome — November core update", before the appendix.

Inventory for the recovery pitch [[recovery-after-10-03]]. Builds on
[[2026-11-17-search-cliff-2026-10-03/research|2026-11-17-search-cliff-2026-10-03]] (the cause) and
copies the method of `heartopia-vite/docs/research/recovery-after-16-08` (unique text per page,
pre-registered read). All numbers are **measured** on 2026-12-02 unless marked otherwise.

## Method

| step | what ran | output |
|---|---|---|
| crawl | `queries/crawl.py`: every URL in the live `sitemap.xml` (84), plus every internal link on those pages, `GET` with a browser `User-Agent` and `Accept: text/html` | 157 responses: 89 indexable 200s, 67 `noindex` 200s, 1 302. Raw HTML kept outside the repo |
| unique text | `queries/uniqueness.py`: a text segment that appears on any other indexable page is template | `measurements/uniqueness-2026-12-02.csv` |
| index state | `sitestats inspect funsona --file measurements/url-inspection-input-2026-12-02.txt --json` (URL Inspection API, 88 URLs) | `measurements/url-inspection-2026-12-02.json` |
| impressions | `sitestats gsc funsona --dim page` for 09-03..10-02 and 10-20..11-30; `--dim date` 08-01..11-30; `--dim query` 10-20..11-30. Hosts merged by path | `measurements/gsc-*.json` |
| origin | read-only `SELECT` on remote D1 (`funsona-db`): dates, counters; the plan slices of `adsense-low-value-content` for who wrote what | `measurements/d1-published-quizzes-2026-12-02.json` |
| join | `queries/inventory.py measurements csv` | **`measurements/inventory-2026-12-02.csv`**, one row per indexable page |
| updates | `status.search.google.com/incidents.json` | `fetches/google-search-status-incidents-2026-12-02.json` |
| AdSense | `sitestats adsense-sites`, `sitestats adsense --dim DOMAIN_NAME,MONTH` and `,COUNTRY_NAME`; the Sites page in Chrome | `fetches/adsense-site-detail-2026-12-02.md` |

To re-run: `python3 -I docs/research/2026-12-02-recovery-inventory/queries/inventory.py docs/research/2026-12-02-recovery-inventory/measurements summary`.

## Findings

### 1. Nothing has moved since 10-03, the November core update included

Search Console, whole property, web (`measurements/gsc-daily-2026-08-01-to-11-30.json`):

| window | what happened in it | days | clicks | impressions | impressions/day |
|---|---|---|---|---|---|
| 09-03 → 10-02 | before the drop | 30 | 77 | 2,449 | **81.6** |
| 10-03 → 10-19 | drop; `/404` defect from 10-08; archive of 680 quizzes 10-18/19 | 17 | 7 | 27 | 1.6 |
| 10-20 → 11-09 | defect fixed 10-19; core rewritten 10-19 → 10-22 | 21 | 8 | 34 | 1.6 |
| 11-10 → 11-24 | November 2026 core update (11-10 18:06 → 11-24 14:03 UTC) | 15 | 2 | 16 | 1.1 |
| 11-25 → 11-30 | after it; December core update running | 6 | 0 | 6 | 1.0 |

Per week since the fix: **9.3 impressions** (56 in 42 days), against **571** before the drop.

The incident feed on 2026-12-02 lists the **December 2026 core update as begun 2026-11-24 15:02 UTC
with no end**, one hour after the November one ended. Six days of data after the November update is
too few to call. Its 14-days-after read falls on **2026-12-10** (end + 14 days + the 2-day Search
Console lag), and that read will sit inside the December rollout.

### 2. 88 pages are indexable

| group | pages | in sitemap | unique words/page (median) | unique share | indexed |
|---|---|---|---|---|---|
| quiz landing `/quiz/<slug>` | 66 | 66 | **1,168** (min 639, max 1,719) | 83% | 44 |
| guide `/guides/<slug>` | 6 | 6 | **1,237** (998–1,355) | 85% | 3 |
| explore (index + 5 categories) | 6 | 6 | 199 | 20% | 5 |
| home | 1 | 1 | 389 | 33% | 1 |
| guides index | 1 | 1 | 266 | 43% | 1 |
| trust pages (about, contact, privacy, terms) | 4 | 4 | 116–489 | 53–81% | 4 |
| app pages with no robots tag: `/login`, `/register`, `/premium`, `/profile/admin` | 4 | **0** | 25–73 | 7–80% | 2 (`/register`, `/premium`) |

Outside that set, and correctly `noindex, follow`: the 66 `/quiz/<slug>/play` pages, `/search`,
`/leaderboard`. The 14 published community quizzes carry `ads_eligible = 0` and so `noindex` by the
slice 2 rule; nothing public links them, so this crawl did not fetch them.

The four app pages are the only defect of the indexable set: they are linked from every page, carry
no robots tag, and two of them (`/register`, `/premium`) are indexed. `/profile/admin` is a listing
of the seed account's quizzes, 7% unique.

### 3. The pages are not thin, and not templated within the site

The quiz landing page renders its intro, scoring note and every outcome in the served HTML. Its
median of **1,168 unique words** compares with heartopia.guide's item pages at **15–46** when that
site's bet was made. Guides are the same. The template parts (header, menu, footer, "Mais para
jogar" cards, labels) are 17% of a quiz page.

So heartopia's bet, "withhold the pages with no unique text", has nothing to bite on here.
`uniqueness.py` only measures within the site. Whether the text exists elsewhere on the web
(`ADS-CONTENT-OVERLAP`) is **still unmeasured**, as it was on 11-05.

### 4. All of it was written by an LLM, in one week, and no person edited it

| group | pages | origin | dated by |
|---|---|---|---|
| quizzes | 66 | Seed quizzes created 2025-10-24 → 11-03 (scraped from quizpanda.com, translated, LLM-rewritten on 06-30), then **rewritten whole by an LLM**: 18 on 10-19, 40 on 10-20, 8 on 10-22 | D1 `updated_at`; `adsense-low-value-content` slices 4 and 5 |
| guides | 6 | Drafted in a session, owner approved in chat on 10-22 (#19). 3 of the 6 new that day | slice 6 |
| explore, home, guides index | 8 | Listings generated from the quiz rows | code |
| trust and app pages | 8 | Edited across sessions; not content pages | git |

The 10-18 decision was "an LLM drafts, **the owner reviews and edits every outcome**". Every batch
record says the opposite happened: "the agent set `reviewed: true`, with no owner edits"
(`slice-05-rewrite-rest-of-core.md`, lines 53, 167, 283, 405, 519, 604, 710; slice 4 line 99).
The gate that was meant to prove a human act recorded none.

Google's scaled-content policy (re-fetched 2026-12-02, last updated 2026-11-23,
`fetches/google-spam-policies-scaled-content-2026-12-02.md`) names this pattern first, ahead of the
one the seed catalogue matched: "Using generative AI tools or other similar tools to
generate many pages without adding value for users". And it names the remedy: "If you're hosting
such content on your site, exclude it from Search."

**Inference:** the rewrite replaced a scraped-and-translated catalogue with an LLM-written one,
on the same 66 URLs, in four days. From the outside that is the same profile: many pages, one
template, one author, a short window. The fact-checking the batches did is real work, but it does
not show on the page. The rewrite may be good and still not be a change Google can score as one.

### 5. Google re-read most of it and still shows none of it

Quiz landing pages, URL Inspection on 2026-12-02:

| index state | quizzes | last crawl | impressions 09-03..10-02 | 10-20..11-30 |
|---|---|---|---|---|
| indexed | 44 | 09-23 → 12-02 | 1,195 | 27 |
| crawled, currently not indexed | 7 | 08-20 → 11-24 | 52 | 0 |
| discovered, currently not indexed | 6 | never | 37 | 0 |
| "Not found (404)", from a crawl on 10-10 → 10-19 (all answer 200 today) | 6 | 10-10 → 10-19 | 15 | 0 |
| unknown to Google | 3 | — | 17 | 1 |

- **44 of 66** were crawled after their rewrite day, and 42 of those are indexed. Google has seen
  the new text on most of the site.
- The top five pages before the drop, all indexed and re-crawled after the rewrite, went from
  **813 impressions in 30 days to 5 in 42**.
- The six stale 404s were caught by the `/404` defect and have not been re-crawled in seven weeks.
- **The three guides published on 10-22 are "Discovered – currently not indexed" six weeks later.**
  Google knows the URLs and has not fetched them. Its help text attributes this state to avoiding
  overload. A site that gets 60-odd Googlebot requests a day is not overloaded. **Inference:** Google
  is not spending crawl on new URLs from this site, which fits a low site-level assessment.

### 6. The only queries left are the brand

Queries with rows, 10-20 → 11-30 (`measurements/gsc-query-2026-10-20-to-11-30.json`):

| query | clicks | impressions | position |
|---|---|---|---|
| funsona | 9 | 22 | 1.8 |
| quiz | 0 | 5 | 47.8 |
| (4 others) | 0 | 6 | 32–88 |

Page-level impressions in the same window add up to 192, above the property's 56, because one brand
search lists the home page and its sitelinks (`/explore`, `/about`, `/premium`, …) and the page table
counts each URL. So the 47 impressions on explore pages and 58 on static pages are the brand
showing, not those pages ranking.

### 7. No measured reader beyond the brand search

| instrument | reading | what it can say |
|---|---|---|
| D1 `quiz_results` | 24 rows in 2026-10, **0 in 2026-11** | plays by signed-in users only. October's are not separable from test plays |
| D1 `quiz_comments` | **0, ever** | |
| D1 `attempts_count`, 66 quizzes | 165 lifetime, `completions_count` 0 | counter with no dates; includes tests |
| AdSense page views, funsona.com | Aug 4, Sep 89, Oct 347, Nov 34. 11-03 → 11-30: 25, of them **12 Brazil, 13 China** | the loader's page views. October is the month of the rewrite and its browser checks (inference) |
| Cloudflare Web Analytics | beacon present on all 155 crawled pages | **not read**: the dashboard asked for a login in Chrome |
| Google Analytics 4 | tag `G-Y988WVVQFH` on every page | **not read**: no access from here |

So "genuine user interest", in AdSense's words, has **no instrument that has been read**. The only
measured interest is about 10 brand clicks in six weeks.

### 8. The ceiling

Before the drop the site earned **77 clicks and 2,449 impressions in 30 days**. AdSense paid nothing
on funsona.com in any month. heartopia.guide, the account's only earning site, made US$1.29 on 2,198
page views from 11-03 to 11-30, an RPM of US$0.59. At that rate, a full return to September is worth
**under US$0.10 a month**. Even ten times September is under a dollar.

The recovery's value is that the site exists and is seen. It is not revenue. Any step that costs
more than a few hours has to be weighed against that.

### 9. AdSense names the Search spam policies

The site detail page (`fetches/adsense-site-detail-2026-12-02.md`) gives "Conteúdo de baixo valor",
dated 25 Nov 2026 14:11 GMT-3. It asks for substantial unique value, a consistent web presence and
genuine user interest, and **it links the Search spam policies and the thin-content policy**.
**Inference:** the AdSense verdict and the Search demotion are one problem. Fixing the second is the
way to the first, and asking AdSense again before Search moves repeats 11-15.

## Verdict

| question | answer | how decided |
|---|---|---|
| Has anything recovered? | **No.** 1.0–1.6 impressions a day in every window since 10-03 | finding 1 |
| Is the indexable set thin or templated within the site? | **No.** Median 1,168 unique words per quiz | finding 3 |
| Who wrote it? | **An LLM, 10-19 → 10-22, no owner edits recorded** | finding 4 |
| Has Google seen the new text? | **Mostly.** 44 of 66 re-crawled after the rewrite, still unshown | finding 5 |
| Is there any audience outside Google? | **Not measured.** The two instruments that could say are unread | finding 7 |
| What is a full recovery worth? | under US$0.10 a month | finding 8 |

What this means for the plan:

- **Copy heartopia's method, not its rule.** The lever there was thin templates. Here it is
  provenance and scale. Every indexable content page is machine-written in one week. Google's own
  remedy for scaled content is to exclude it from Search.
- **Wait first, briefly.** The November core update needs its 14 days (2026-12-10). It is the
  cheapest test there is.
- **Put people on the page.** The few pages kept in Search should be ones the owner wrote or truly
  edited. The bet should be measured on those pages, against their own September numbers.
- **Read the audience instruments before choosing a traffic bar.** Web Analytics has been
  collecting; nobody has looked.

## The strongest case against

**It just needs time.** Google says spam-update recovery comes "over a period of months", and the
archive and the rewrite are six weeks old. Withholding 61 pages that might have come back throws
away their recovery. Against it: the November core update passed with no movement. Google is not
even crawling new URLs (finding 5). And the change can be undone with one `UPDATE`. Waiting stays in
the plan as slice 00 and as the "recovered on its own" outcome.

**The verdict is on the domain, and no content change will move it.** Possible, and nothing here can
rule it out. If so, the bet reads "falsified" on its date, and the honest next step is to park the
site, not a third rewrite. The pitch says so up front.

**LLM text is not the problem; franchise personality quizzes are.** "Which Naruto character are you"
is a crowded genre. Large sites own it, and Google may simply prefer them for those queries. This
cannot be separated from provenance on this site, since every page is both. A hand-written quiz on
a topic the owner knows first-hand tests both at once. That is acceptable, because both lead to the
same remedy.

## What this does not establish

- **The cause, or which Google system holds the site down.** Search Console reports no algorithmic
  action.
- **Whether Google detects LLM text,** or scores it differently. Finding 4 is about process and
  scale, which are visible. Authorship is not.
- **Overlap with the web** (`ADS-CONTENT-OVERLAP`). Still not measured.
- **Human traffic.** Web Analytics and GA4 are unread. AdSense page views are too few and mixed with
  datacenter traffic.
- **Bing.** No Bing Webmaster data.
- **Why `/register` and `/premium` are indexed** while `/login` and `/profile/admin` are not.

## Outcome — November core update

**Still demoted. The site did not move by itself.** Read on 2026-12-12, window 2026-11-23 → 12-06:
the 66 quizzes got **2 impressions in 14 days, 1.0 a week against 307.1 before the drop (0.3%)**.
The bar for "recovered" was 76.8 a week, and "still demoted" starts under 15.4.

```
$ python3 -I docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py --end 2026-12-08 --split <file from PR #24> --db <copy of sites.db>
baseline 2026-09-03..2026-10-02   window 2026-11-23..2026-12-06
group      quizzes  base/wk window/wk   ratio
treatment       33    175.9       0.5    0.3%
control         33    131.1       0.5    0.4%
all             66    307.1       1.0    0.3%
pairs with both baselines >= 5: 19   wins 1  losses 1  ties 17   sign test p(helps) 0.750  p(hurts) 0.750
Q1 site: still demoted   (recovered >= 25%, still demoted < 5%)
Q2 rewrite: inconclusive (only 2 non-tied pairs, need 8)
```

These ratios are the experiment's last "before". Nothing separates the two groups.

- **The two impressions:** Sanrio on 11-25 at position 9, and the RPG class quiz on 12-05 at position
  44. No other `/quiz/` URL of the site had any, so the number does not depend on the split file.
- **The old hand set** (the five quizzes `bet.py` reads by default): 0 impressions in the window.
- **The whole property:** 19 impressions and 0 clicks in the 14 days.

**Where the number came from.** Not from the Search Console screen, and not from `sitestats`, which is
not installed on the machine that ran this. The homelab collects the same Search Console API rows
every morning into `sites.db`, and `read_experiment.py --db` reads a copy of it. Two checks on that
source: it equals the two page files already in `measurements/` on every page (2,491 impressions for
09-03 → 10-02, 213 for 10-20 → 11-30, 0 pages differing), and it reprints the A/A read of 12-02 to the
digit. The copy was collected on 2026-12-12 and Google marked only 12-11 onwards as incomplete, so the
window is final. The rows are in `measurements/gsc-date-page-2026-11-23-to-12-11.json`.

**Google updates around the window** (`fetches/google-search-status-incidents-2026-12-12.json`):

| update | begin (UTC) | end (UTC) | against the window |
|---|---|---|---|
| November 2026 core | 11-10 18:06 | 11-24 14:03 | the one this read was for |
| December 2026 core | 11-24 15:02 | **still open on 12-12** | the window sits inside its rollout |
| **December 2026 spam** | **12-08 08:29** | **12-09 12:45** | after the window, so this read says nothing about it |

The spam update is new since the plan was written, and the drop itself came during a spam update. Two
days after it ended (12-10 and 12-11) there were still 0 quiz impressions. The property did go from 1
impression on 12-09 to 15 on 12-11, but the rows are the home page and its sitelinks on the query
"funsona": the brand, not the quizzes. Two days are too few to call. The read is one command, so run it
once more on the day of the production write.

## Appendix — every indexable quiz

From `measurements/inventory-2026-12-02.csv`, sorted by impressions before the drop. "Rewritten" is
D1 `updated_at` (2026). Impressions merge `www.` and apex rows by path.

| # | quiz (title today) | slug | unique words | index state | last crawl | rewritten | imp 09-03..10-02 | imp 10-20..11-30 |
|---|---|---|---|---|---|---|---|---|
| 1 | Qual personagem de Mushoku Tensei combina com você? | `reencarnacao-sem-emprego-sou-eu` | 1013 | indexed | 2026-11-19 | 10-19 | 388 | 1 |
| 2 | Qual personagem de Rick and Morty você seria no multiverso? | `qual-personagem-de-rick-e-morty-voce-e-descubra-com-este-quiz` | 1326 | indexed | 2026-11-25 | 10-19 | 166 | 0 |
| 3 | Quem você seria na Idade Média? | `quem-voce-teria-sido-na-idade-media-quiz-interativo` | 1218 | indexed | 2026-11-12 | 10-19 | 118 | 0 |
| 4 | Qual arma combina com a sua personalidade? | `que-arma-voce-tem-descubra-sua-arma-interior` | 1540 | indexed | 2026-11-19 | 10-19 | 72 | 1 |
| 5 | Lobisomem ou vampiro: qual criatura da noite vive em você? | `voce-e-um-lobisomem-ou-um-vampiro-descubra-com-este-questionario` | 639 | indexed | 2026-10-23 | 10-19 | 69 | 3 |
| 6 | Devo terminar meu namoro? Um teste para organizar o que você sente | `devo-terminar-com-meu-namorado-teste-para-ajudar-na-decisao` | 1145 | indexed | 2026-12-02 | 10-22 | 43 | 0 |
| 7 | Quem seria o seu arqui-inimigo em Naruto? | `qual-personagem-de-naruto-seria-seu-arqui-inimigo-descubra-seu-rival-ninja` | 1255 | crawled, not indexed | 2026-09-27 | 10-20 | 40 | 0 |
| 8 | Qual cavaleiro do Apocalipse combina com a sua personalidade? | `quem-sao-voces-entre-os-quatro-cavaleiros-do-apocalipse` | 863 | indexed | 2026-11-28 | 10-19 | 32 | 0 |
| 9 | Você ainda ama seu ex ou só sente saudade? | `ainda-amo-meu-ex-teste-para-descobrir-seus-sentimentos` | 1062 | indexed | 2026-11-22 | 10-19 | 25 | 0 |
| 10 | Qual cor de Magic: The Gathering combina com você? | `o-questionario-de-cores-do-gathering-qual-a-cor-do-mtg-que-eu-sou` | 1040 | indexed | 2026-11-28 | 10-19 | 24 | 0 |
| 11 | Qual personagem de Hunter x Hunter tem a mesma energia que você? | `qual-personagem-e-mais-parecido-com-voce` | 975 | indexed | 2026-11-19 | 10-19 | 24 | 0 |
| 12 | Qual Vingador da Marvel combina com você? | `qual-vingador-voce-e-descubra-seu-vingador-marvel` | 1168 | indexed | 2026-11-21 | 10-20 | 19 | 0 |
| 13 | Qual seria o seu nome japonês? | `qual-e-o-teu-nome-japones` | 1674 | indexed | 2026-11-29 | 10-20 | 18 | 0 |
| 14 | Qual personagem de That Time I Got Reincarnated as a Slime combina com você? | `o-que-e-o-personagem-aquela-vez-em-que-me-reencarnei-como-um-lodo` | 1187 | indexed | 2026-10-25 | 10-20 | 16 | 2 |
| 15 | Qual personagem de Peter Pan você seria na Terra do Nunca? | `qual-personagem-do-peter-pan-da-disney-voce-e` | 1111 | indexed | 2026-10-21 | 10-19 | 15 | 0 |
| 16 | Avalie 10 frases e descubra quem você seria num mundo de fantasia | `avalie-estas-10-declaracoes-e-nos-revelaremos-quem-voce-seria-em-um-mundo-de-fantasia` | 1143 | unknown | — | 10-19 | 13 | 1 |
| 17 | Devo terminar com a minha namorada? Um teste para pensar antes de decidir | `devo-terminar-com-minha-namorada-teste-para-tomar-a-decisao-certa` | 1056 | indexed | 2026-11-26 | 10-20 | 13 | 0 |
| 18 | Que primata combina com a sua personalidade? | `que-tipo-de-macaco-voce-e` | 1164 | indexed | 2026-11-10 | 10-19 | 12 | 0 |
| 19 | Você tem alma de zumbi, de vampiro ou é uma mistura dos dois? | `voce-e-mais-como-um-zumbi-ou-um-vampiro-quiz-divertido` | 764 | indexed | 2026-10-26 | 10-19 | 12 | 3 |
| 20 | Meu marido me ama? Um teste para enxergar os sinais do dia a dia | `meu-marido-me-ama-descubra-com-este-questionario` | 1097 | indexed | 2026-09-23 | 10-22 | 11 | 0 |
| 21 | Qual estudante da Classe 1-A de My Hero Academia combina com você? | `sera-que-conseguimos-adivinhar-seu-personagem-favorito-de-my-hero-academia` | 1385 | discovered, not indexed | — | 10-20 | 11 | 0 |
| 22 | Qual classe de RPG combina com a sua personalidade? | `qual-classe-de-rpg-combina-melhor-com-voce-descubra-sua-classe-ideal` | 1462 | indexed | 2026-11-20 | 10-20 | 10 | 1 |
| 23 | Qual personagem de Resident Evil 4 combina com você? | `qual-personagem-de-resident-evil-4-voce-e-teste-de-personalidade` | 1160 | discovered, not indexed | — | 10-20 | 10 | 0 |
| 24 | Qual personagem de Demon Slayer combina com você? | `que-personagem-do-demon-slayer-e-descubra-com-este-questionario` | 1153 | indexed | 2026-11-24 | 10-19 | 10 | 3 |
| 25 | Em qual cidade dos Estados Unidos você deveria morar? | `qual-cidade-dos-eua-voce-deveria-morar-descubra-sua-combinacao-metropolitana-ideal` | 1294 | indexed | 2026-11-27 | 10-19 | 9 | 0 |
| 26 | Qual seria o seu nome de super-herói? | `qual-e-o-meu-nome-de-super-heroi` | 1433 | indexed | 2026-11-07 | 10-20 | 9 | 0 |
| 27 | Qual personagem de JoJo's Bizarre Adventure você seria? | `qual-personagem-jojo-e-voce-descubra-com-nosso-quiz` | 1515 | indexed | 2026-11-10 | 10-20 | 9 | 0 |
| 28 | Que queijo fedido revela o lado mais forte da sua personalidade? | `que-tipo-de-queijo-malcheiroso-voce-e-descubra-agora` | 1127 | indexed | 2026-11-30 | 10-20 | 8 | 0 |
| 29 | Qual personagem de Star Wars revela o seu lado da Força? | `sera-que-conseguimos-adivinhar-seu-personagem-favorito-de-star-wars` | 1154 | indexed | 2026-11-08 | 10-20 | 8 | 0 |
| 30 | Qual console combina com a sua alma gamer? | `qual-console-de-jogos-e-voce-5` | 1019 | discovered, not indexed | — | 10-20 | 7 | 0 |
| 31 | Qual dos sete pecados capitais mora em você? | `qual-pecado-mortal-voce-e-descubra-seu-lado-sombrio` | 1428 | indexed | 2026-11-30 | 10-20 | 7 | 3 |
| 32 | Qual personagem da Sanrio combina com a sua personalidade? | `qual-personagem-sanrio-voce-e-descubra-seu-personagem-sanrio-favorito` | 1419 | indexed | 2026-11-25 | 10-20 | 7 | 1 |
| 33 | Qual Pokémon de Pokémon Unite combina com o seu estilo? | `qual-pokemon-voce-deve-jogar-como` | 1719 | crawled, not indexed | 2026-09-13 | 10-20 | 7 | 0 |
| 34 | Qual campeão de League of Legends combina com a sua personalidade? | `que-liga-das-lendas-sou-campeao-i` | 1410 | indexed | 2026-12-01 | 10-20 | 6 | 0 |
| 35 | É amor ou amizade? Entenda o que os seus sentimentos estão dizendo | `e-amor-ou-amizade-desvende-suas-verdadeiras-emocoes` | 857 | indexed | 2026-10-25 | 10-20 | 5 | 0 |
| 36 | Em qual lugar do mundo você deveria morar? | `onde-devo-viver-descubra-o-lugar-ideal-para-morar` | 1412 | indexed | 2026-11-12 | 10-20 | 5 | 0 |
| 37 | Qual condimento combina com o seu jeito de ser? | `qual-condimento-voce-e-descubra-seu-tempero-ideal` | 1479 | indexed | 2026-11-03 | 10-20 | 5 | 0 |
| 38 | Qual personagem de Naruto seria sua alma gêmea? | `qual-personagem-de-naruto-e-a-sua-alma-gemea` | 1121 | discovered, not indexed | — | 10-20 | 5 | 0 |
| 39 | Qual personagem de O Rei Leão combina com o seu jeito? | `sera-que-conseguimos-adivinhar-seu-personagem-favorito-de-o-rei-leao` | 1321 | 404 (stale) | 2026-10-11 | 10-20 | 5 | 0 |
| 40 | Que tipo de personagem de anime você seria? | `qual-e-o-seu-nome-de-anime` | 1461 | crawled, not indexed | 2026-08-20 | 10-20 | 4 | 0 |
| 41 | Qual clássico de PS4 você deveria jogar agora? | `qual-jogo-de-playstation-4-voce-deve-jogar-a-seguir` | 1083 | indexed | 2026-11-27 | 10-20 | 4 | 3 |
| 42 | Qual personagem de anime seria o seu rival perfeito? | `e-maluco-mas-essas-perguntas-podem-revelar-qual-personagem-de-anime-seria-seu-arqui-inimigo` | 1081 | indexed | 2026-11-25 | 10-20 | 3 | 0 |
| 43 | Qual classe de Diablo Immortal combina com o seu jeito de jogar? | `qual-classe-diablo-immortal-voce-deve-jogar` | 1440 | indexed | 2026-10-24 | 10-20 | 3 | 0 |
| 44 | Qual coquetel combina com a sua personalidade? | `qual-e-o-seu-coquetel-exclusivo-descubra-seu-drink-perfeito` | 1468 | 404 (stale) | 2026-10-17 | 10-20 | 3 | 0 |
| 45 | Qual personagem de Genshin Impact combina com a sua personalidade? | `qual-personagem-de-genshin-impact-e-voce-teste-divertido-e-rapido` | 1107 | indexed | 2026-11-01 | 10-19 | 3 | 3 |
| 46 | Quem seria sua alma gêmea no mundo de Harry Potter? | `qual-personagem-de-harry-potter-e-sua-alma-gemea-descubra-aqui` | 1205 | discovered, not indexed | — | 10-20 | 3 | 0 |
| 47 | Qual prato japonês combina com a sua personalidade? | `desvende-sua-personalidade-culinaria` | 1168 | 404 (stale) | 2026-10-11 | 10-20 | 2 | 0 |
| 48 | Qual personagem de Diários de um Vampiro combina com você? | `quais-personagens-de-diarios-de-vampiros-voce-e` | 1165 | 404 (stale) | 2026-10-10 | 10-20 | 2 | 0 |
| 49 | Qual mitologia antiga combina com você? | `qual-mitologia-de-civilizacao-antiga-combina-com-sua-personalidade` | 1181 | unknown | — | 10-20 | 2 | 0 |
| 50 | Qual personagem da Disney seria sua alma gêmea? | `qual-personagem-disney-e-sua-alma-gemea` | 1257 | unknown | — | 10-20 | 2 | 0 |
| 51 | Qual herói de Overwatch combina com o seu estilo? | `qual-personagem-overwatch-e-voce` | 1449 | indexed | 2026-11-22 | 10-20 | 2 | 0 |
| 52 | Qual herói da DC seria sua alma gêmea? | `qual-super-heroi-da-dc-e-sua-alma-gemea-descubra-seu-par-ideal` | 1096 | 404 (stale) | 2026-10-16 | 10-20 | 2 | 0 |
| 53 | Chegou a hora de adotar um gato? | `devo-adotar-um-gato-quiz-para-quem-ama-felinos` | 887 | 404 (stale) | 2026-10-19 | 10-20 | 1 | 0 |
| 54 | Escolha emojis e descubra o seu tipo de férias ideal | `posso-adivinhar-qual-e-o-seu-tipo-de-ferias-favorito-com-base-nos-emojis-que-voce-escolher-neste-quiz` | 1147 | indexed | 2026-11-03 | 10-22 | 1 | 0 |
| 55 | Qual jogo de PC você deveria jogar agora? | `qual-jogo-de-pc-voce-deve-jogar-a-seguir` | 1101 | indexed | 2026-12-01 | 10-22 | 1 | 0 |
| 56 | Que tipo de gentileza é a sua? | `quao-boa-pessoa-voce-e-quiz-interativo-de-autoconhecimento` | 1126 | indexed | 2026-11-23 | 10-22 | 1 | 3 |
| 57 | Qual carro icônico combina com a sua personalidade? | `que-carro-devo-comprar-baseado-na-minha-personalidade-descubra-aqui` | 1081 | indexed | 2026-11-24 | 10-22 | 1 | 0 |
| 58 | Qual sabor de batata chips combina com a sua personalidade? | `que-tipo-de-sabor-de-batata-frita-voce-tem-descubra-seu-sabor-ideal` | 1449 | crawled, not indexed | 2026-11-21 | 10-20 | 1 | 0 |
| 59 | Verdade ou desafio: qual traço da sua personalidade fala mais alto? | `teste-de-personalidade-divertido-e-revelador-3` | 955 | indexed | 2026-10-20 | 10-22 | 1 | 0 |
| 60 | Você tem alma de anjo, de demônio ou dos dois? | `voce-e-um-anjo-ou-um-demonio-descubra-com-este-questionario` | 669 | discovered, not indexed | — | 10-20 | 1 | 0 |
| 61 | Qual divindade mitológica combina com a sua energia? | `a-qual-divindade-voce-deve-rezar` | 1135 | crawled, not indexed | 2026-09-04 | 10-19 | 0 | 0 |
| 62 | Qual seria o seu nome e o seu papel em Star Wars? | `qual-e-o-meu-nome-star-wars` | 1430 | crawled, not indexed | 2026-11-24 | 10-22 | 0 | 0 |
| 63 | Qual personagem de Harry Potter seria o seu arqui-inimigo em Hogwarts? | `qual-personagem-de-harry-potter-e-o-seu-arqui-inimigo` | 1492 | indexed | 2026-10-23 | 10-20 | 0 | 0 |
| 64 | Qual personagem de Saiki K. você é? | `qual-personagem-de-saiki-k-voce-e` | 1191 | crawled, not indexed | 2026-09-18 | 10-20 | 0 | 0 |
| 65 | Qual time da NFL tem a mesma energia que você? | `qual-time-da-nfl-voce-e-descubra-seu-time-ideal-da-nfl` | 1417 | indexed | 2026-10-24 | 10-19 | 0 | 0 |
| 66 | Que chá combina com a sua personalidade? | `que-tipo-de-cha-voce-e-descubra-com-nosso-quiz-divertido` | 1340 | indexed | 2026-11-27 | 10-20 | 0 | 0 |

The other 22 indexable pages are in the CSV with the same columns.

## Sources

- Search Console API via `sitestats gsc` and `sitestats inspect`. `measurements/gsc-*.json`,
  `measurements/url-inspection-2026-12-02.json`.
- Live crawl of funsona.com, 2026-12-02. `queries/crawl.py`, `measurements/uniqueness-2026-12-02.csv`.
- D1 `funsona-db`, read-only `SELECT` via `wrangler d1 execute --remote`.
  `measurements/d1-published-quizzes-2026-12-02.json`, which keeps the 66 curated quizzes only.
- [Google Search Status incident feed](https://status.search.google.com/incidents.json).
  `fetches/google-search-status-incidents-2026-12-02.json`.
- AdSense Sites page. `fetches/adsense-site-detail-2026-12-02.md`.
- [Spam policies — scaled content abuse](https://developers.google.com/search/docs/essentials/spam-policies),
  `fetches/google-spam-policies-scaled-content-2026-12-02.md` (earlier copy:
  `../2026-10-18-adsense-noindex-review/fetches/search-spam-policies-scaled-content.md`).
- [Spam updates](https://developers.google.com/search/docs/appearance/spam-updates), stored as
  `../2026-11-17-search-cliff-2026-10-03/fetches/google-spam-updates.md`.
- `docs/plans/adsense-low-value-content/slice-04-*.md`, `slice-05-*.md`, `slice-06-*.md` for who
  wrote and who approved.
