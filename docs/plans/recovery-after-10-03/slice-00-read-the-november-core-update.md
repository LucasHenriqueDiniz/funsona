---
status: done
---

# Slice 00 — Read the November 2026 core update before changing anything

From [[recovery-after-10-03]] (pitch), move 0. The November 2026 core update ran **2026-11-10 18:06 →
2026-11-24 14:03 UTC**. It is the first core update since the drop and since the rewrite. Anything
shipped before it is read is confounded with it.

> **Read on 2026-12-12: still demoted.** 1.0 impression a week on the 66 quizzes against 307.1, 0.3%
> (treatment 0.3%, control 0.4%). By the table below, the next step is slice 04. The record, the source
> of the number and the updates around the window are in the research's "Outcome — November core update".

## Delivers

A dated `## Outcome — November core update` section in
`docs/research/2026-12-02-recovery-inventory/research.md`, saying whether the site moved by itself,
with the number. It is the last reading before the rewrite ships (slice 04), and it decides whether
slice 04 runs without asking Lucas first.

| | today (10-20 → 11-30) | recovered by itself |
|---|---|---|
| all 66 quizzes, impressions per week against their baseline (`read_experiment.py`, Q1) | 4.7 / 307.1 = 1.5% | **≥ 25%** (≥ 76.8 / week) |
| treatment and control ratios, printed beside (the last A/A reading) | 1.8% / 1.1% | not decided on |
| the old default hand set (`bet.py`), printed for continuity | 0.8 / week | not decided on |

## Needs

- **2026-12-10** or later: end + 14 days + the 2-day Search Console lag. 0 min.
- Nothing else. No site change ships before this read.

## Tests

No code. The read is the test, and its oracle is Search Console, not this repo.

- `python3 -I docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py --end 2026-12-08`, pasted whole.
  Until PR #24 merges, pass `--split` with the file from its branch.
- `python3 -I docs/research/2026-12-02-recovery-inventory/queries/bet.py --end 2026-12-08`, pasted.
- The incident feed's state for the December 2026 core update (begun 2026-11-24 15:02), pasted. The
  read falls inside that rollout, so the outcome says so.

## Done when

```
python3 -I docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py --end 2026-12-08
```

prints the window 2026-11-23 → 12-06, and the research has the outcome section quoting it with one
of:

| Q1 | next |
|---|---|
| **recovered** | slice 04 waits for Lucas's call. A rewrite on a recovered site risks what came back |
| **partial** | run slice 04. Write the ratios down: they are the experiment's last "before" |
| **still demoted** | run slice 04 |

## If stuck

- **Search Console has not filled 12-08 by 12-10**: read on the first day it has, and record the
  date.
- **The December update finishes first and moves the site**: record both. The rule above still
  decides, but name the update that moved it.
