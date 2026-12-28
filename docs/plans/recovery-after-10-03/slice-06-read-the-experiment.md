---
status: todo
---

# Slice 06 — Read the experiment on its pre-registered date

From [[recovery-after-10-03]] (pitch), move 6, rewritten on 2026-12-02 for the treatment × control
design.

## Delivers

A dated `## Outcome` section in the pitch with both verdicts (Q1, the site; Q2, the rewrite), the
numbers behind them, and the action the pitch's table assigns to that pair of verdicts.

## Needs

- The read date, computed from the pitch's rule: 14 days after the end of the first **core** update
  that **begins after** slice 04's write, plus the 2-day lag; never before the write + 8 weeks; hard
  stop **2027-06-30**. The date is written here once the update ends. Slice 04 wrote on
  2026-12-12 22:50 UTC, so the read is **never before 2027-02-06**.
- 0 min of work until then. If the homelab weekly line is built (pitch, "Proposed for the
  homelab"), it shows R_T and R_C each week. It decides nothing.

- **Pokémon Unite closes on 2027-03-22**, and its quiz is in the treatment group. It was written again on 2026-12-27 and says the date.
- **Only Q1 can be read.** On 2026-12-27 the owner had the 34 quizzes about brands written again, in both groups (pitch, D10): four
  whole pairs were left, and Q2 asks for eight. On 2026-12-28 the other 32 followed (D12), so no pair is left. The script still runs. Ignore
  what it says of Q2, whatever the numbers.

## Tests

The read is the test, and its oracle is Search Console.

- `python3 -I docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py --end <read date − 2>`, pasted
  whole.
- The incident feed entry for the qualifying core update, pasted, with its start and end.
- URL Inspection on 10 treatment and 10 control quizzes: last crawl date and coverage, so the
  outcome can say whether Google saw the rewrite at all.

## Done when

The pitch has the outcome section with Q1, Q2, wins / losses / ties, the sign-test p, R_T and R_C,
and the next action taken or scheduled by Lucas.

## If stuck

- **No core update begins and ends before 2027-06-30:** the outcome is "not tested". Lucas decides:
  keep waiting, or park.
- **Google never re-crawled most treatment pages:** the read still runs, but the outcome says the
  treatment was not seen, and "no effect" then means "not seen", not "does not work".
