---
status: todo
---

# Slice 06 — Read the bet on its pre-registered date

From [[recovery-after-10-03]] (pitch), "Pre-registered read for the bet". This slice changes
nothing in the site. It reads, and it decides keep, stop or wait.

## Delivers

An `## Outcome` section in the pitch with:

- the read date, and the qualifying core update (name, `begin`, `end` from the incident feed);
- `bet.py --hand-set` output from slice 04's deploy onward;
- the two-week average against the bars;
- one verdict: **supported**, **falsified**, **inconclusive** or **not tested**.

## Needs

- The first core update that **begins after** slice 04's deploy, and ends. Then 14 days, plus the
  2-day lag. Never earlier than deploy + 8 weeks. Hard stop **2027-06-30**.
- 0 min of work until then. If the homelab weekly line is built (pitch, "Proposed for the
  homelab"), it shows the trend in the meantime. It decides nothing.

## Tests

The read is the test. Its oracle is Search Console, independent of this repo.

- `bet.py --hand-set docs/plans/recovery-after-10-03/hand-set.csv --end <read date − 2>`, pasted
  whole.
- `sitestats inspect funsona --file <hand-set URLs>`, pasted. A hand-set page that dropped out of
  the index explains a low number. It does not excuse one.

## Done when

The pitch's `## Outcome` quotes the numbers and one verdict, and the action in the same PR follows
the pitch's table:

| verdict | action |
|---|---|
| supported | keep. Status `done`. Slice 07's criterion becomes the next gate |
| falsified | stop. Park the site. Lucas decides on putting the withheld quizzes back. Write the postmortem of the 10-03 episode |
| inconclusive | keep. Set the next read at the following qualifying core update |
| not tested | Lucas's call: wait or park. Record which |

## If stuck

- **A seasonal swing lands in the window** (Brazilian school holidays, December–February): the
  hand-set metric compares pages with their own September, so it is not corrected for season. Say
  so in the outcome, and show the whole-property weekly series beside it.
