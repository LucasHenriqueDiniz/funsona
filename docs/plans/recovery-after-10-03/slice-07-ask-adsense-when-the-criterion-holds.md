---
status: todo
---

# Slice 07 — Ask AdSense again, only when every line of the criterion holds

From [[recovery-after-10-03]] (pitch), "AdSense: do not ask again until all of this holds".
Replaces the trigger of [[adsense-low-value-content]]'s slice 07, which asked again once Google
had re-crawled the smaller site. That was tried on 2026-11-15 and refused on 2026-11-25.

## Delivers

A review request sent on evidence, and its outcome recorded. Or, as long as any line fails, a dated
row saying which line failed and by how much. That row is the deliverable as well.

## Needs

Every line, measured on one day, pasted here with the numbers:

| # | criterion | command or source |
|---|---|---|
| 1 | slice 06 reads Q1 **recovered**, or Q2 **helps** with R_T ≥ 25%; or slice 00 read Q1 **recovered** | the pitch's `## Outcome` |
| 2 | last 28 days: ≥ 40 clicks, ≥ 800 impressions, brand ≤ half of clicks with a query row | `sitestats summary --site funsona --days 28`; `sitestats gsc funsona --dim query --days 28` |
| 3 | Web Analytics `bot = 0` ≥ 10 visits a day (or twice slice 01's baseline, if higher), 28-day average, and one non-Google referrer host ≥ 30 visits | slice 01's query |
| 4 | ~~≥ 12 indexable hand quizzes~~ retired 2026-12-02 with the hand work; the request then rests on five lines | — |
| 5 | `adsense-site-auditor` full run, 0 Blockers; SERP overlap on 10 treatment quizzes, each < 60% | the auditor's report, saved next to this slice |
| 6 | ≥ 90 days since 2026-11-25, so on or after 2027-02-23 | the calendar |

Then **Lucas** clicks Request review in AdSense. It is an account action and a form, so the agent
never does it.

## Tests

- The table, dated, with a pass or fail per line. Any fail means no request.
- After a request: `sitestats adsense-sites funsona` each week until it changes, and the status text
  from the Sites page.

## Done when

`sitestats adsense-sites funsona` prints `READY`, and the date goes here. Or the review is refused,
and the refusal is recorded with the six numbers that were true on the request day.

## If stuck

- **Refused with every line passing:** do not ask a third time on the same evidence. Write the
  postmortem (`hexagram:postmortem`) of the AdSense track first. The research already holds that
  AdSense and Search are one verdict; a refusal on a site Search has accepted would contradict that,
  and that contradiction needs its own research before any next step.
