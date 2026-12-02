---
status: todo
---

# Slice 00 — Read the November 2026 core update before changing anything

From [[recovery-after-10-03]] (pitch), move 0. The November 2026 core update ran **2026-11-10 18:06 →
2026-11-24 14:03 UTC**. It is the first core update since the drop and since the rewrite. Anything
shipped before it is read is confounded with it.

## Delivers

A dated `## Outcome — November core update` section in
`docs/research/2026-12-02-recovery-inventory/research.md`, saying whether the site moved by itself,
with the number. It decides whether slice 04 runs.

| | today (10-20 → 11-30) | recovered by itself |
|---|---|---|
| default hand set, impressions per week, two-week average (`bet.py`) | 0.8 | **≥ 47.4**, and ≥ 3 of the 5 URLs with impressions |
| whole property, impressions per week | 9.3 | printed beside, not decided on |

## Needs

- **2026-12-10** or later: end + 14 days + the 2-day Search Console lag. 0 min.
- Nothing else. No site change ships before this read.

## Tests

No code. The read is the test, and its oracle is Search Console, not this repo.

- `python3 -I docs/research/2026-12-02-recovery-inventory/queries/bet.py --end 2026-12-08`, pasted
  whole.
- The incident feed's state for the December 2026 core update (begun 2026-11-24 15:02), pasted. The
  read falls inside that rollout, so the outcome says so.

## Done when

```
python3 -I docs/research/2026-12-02-recovery-inventory/queries/bet.py --end 2026-12-08
```

prints the weeks through 2026-12-07, and the research has the outcome section quoting the last two
weeks with one of:

| outcome | rule | next |
|---|---|---|
| **recovered** | ≥ 47.4/week and ≥ 3 URLs | cancel slice 04; slices 01, 02, 03, 05 still run (AdSense needs them) |
| **moved** | 9.5 – 47.4 | run slice 04 as planned. Write the number down, since it is the bet's new "before" |
| **no change** | < 9.5 | run slice 04 as planned |

## If stuck

- **Search Console has not filled 12-08 by 12-10**: read on the first day it has, and record the
  date.
- **The December update finishes first and moves the site**: record both. The rule above still
  decides, but name the update that moved it.
