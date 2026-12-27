---
tags: [fetch, 2026-12-26-quiz-demand]
source: https://pt.quizur.com/robots.txt, https://pt.quizur.com/sitemap.xml
fetched: 2026-12-26
kind: primary
---

# Quizur: what its robots file allows and what its sitemap lists

> Fetched 2026-12-26 with `curl` and `queries/quizur.py`. Quizur is the largest quiz site in Portuguese that this
> research met, and the search tool used for competition never showed it.

## What it says

`robots.txt`, whole:

```
user-agent: *
Allow: /
Disallow: /studio/
Disallow: /partials/
Disallow: /busca
Disallow: /embedded
Sitemap: https://pt.quizur.com/sitemap.xml
```

The sitemap index points at one file per kind and month of creation: 253 of `trivia`, 208 of `quiz` (personality), 140 of
`list` and 7 of `duelo`. The 461 files of the first two list **1,452,189 quizzes**: 844,973 trivia and 607,216 personality.

| created in | quizzes | created in | quizzes |
|---|---|---|---|
| 2015 | 1,076 | 2021 | 238,061 |
| 2016 | 65,711 | 2022 | 187,947 |
| 2017 | 66,408 | 2023 | 169,403 |
| 2018 | 61,596 | 2024 | 54,668 |
| 2019 | 170,651 | 2025 | 38,179 |
| 2020 | 372,246 | 2026, to 26 December | 26,242 |

One more carries the year 1970. The addresses hold the words of each title, which is what `quizur_pattern` matches.

## What it does not say

- How many quizzes were removed. The table is what the site lists today, so older years may be short, and the fall since
  2020 is not proof that people make fewer quizzes.
- How many people play or search for each one.
