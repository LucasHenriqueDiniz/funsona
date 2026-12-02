---
status: todo
---

# Slice 01 — Read who visits, from the instruments already collecting

From [[recovery-after-10-03]] (pitch), move 1. Research, finding 7: Cloudflare Web Analytics has a
beacon on all 155 crawled pages, and GA4 (`G-Y988WVVQFH`) is tagged on every page. Neither has been
read. "Genuine user interest" is half of the AdSense verdict, and it has no number.

## Delivers

A fetch file `docs/research/2026-12-02-recovery-inventory/fetches/cloudflare-web-analytics-<date>.md`
and a section in the research with:

| | per day, 08-01 → 10-02 | per day, 10-20 → read date |
|---|---|---|
| visits, `bot = 0` | | |
| by referrer host (top 10, each Google host apart) | | |
| by country (top 5) | | |
| by path group (quiz, guide, home, other) | | |

The 08-01 → 10-02 average is the baseline that the AdSense criterion's line 3 doubles, if it is
above 10 a day.

## Needs

- **Lucas signs in to the Cloudflare dashboard once** in Chrome. On 2026-12-02 the API call from
  the dashboard returned "Authentication error, please login". 2 min, Lucas.
- `rum/site_info/list` for the site tag of funsona.com, then `rumPageloadEventsAdaptiveGroups`
  filtered on that `siteTag` and `bot: 0`. Same query as
  `heartopia-vite/docs/research/recovery-after-16-08/fetches/cloudflare-web-analytics-2026-11-16.md`.
  30 min.
- GA4, optional: Lucas opens Acquisition → Traffic acquisition for the same two windows and pastes
  the table. Use it as a cross-check only; GA4 and the beacon count differently. 10 min, Lucas.

## Tests

- **Positive control:** the same query for heartopia.guide, 10-17 → 11-13, has to reproduce that
  fetch's ~238 a day with no referrer and ~6.1 a day from Google, within sampling. If it does not,
  the query is wrong, not the site.
- **Cross-check:** the Web Analytics Google rows for funsona.com have to sit within a few percent of
  Search Console clicks for the same days.

## Done when

The fetch file exists with both windows filled, and the research quotes the baseline visits a day.
The AdSense line 3 bar is recomputed by its rule (10 a day, or twice the baseline if higher) and
written into the pitch with the date.

## If stuck

- **funsona.com is not in `rum/site_info`** (the beacon belongs to a site tag that is off, or to
  another account): record that. Then switch it on at the zone and start the baseline from that
  day. The AdSense criterion's line 3 then cannot be checked before 28 days of data exist.
