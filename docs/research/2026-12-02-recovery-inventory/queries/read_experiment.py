"""The pre-registered read of the recovery experiment: rewritten quizzes against untouched ones.

Run from the repo root:

    python3 -I docs/research/2026-12-02-recovery-inventory/queries/read_experiment.py \
        [--split FILE] [--end YYYY-MM-DD] [--window START END] [--db FILE]

The rules are in `docs/pitches/recovery-after-10-03.md`, "Pre-registered read". Do not change a
threshold here without changing it there, and do not change either after the rewrite ships.

- Groups come from `docs/plans/recovery-after-10-03/experiment-split.json`, written by the rewrite
  PR and never edited here. Its `quizzes` list is in rank order (pre-drop impressions, descending)
  with an ABBA pattern, so ranks 1–2, 3–4, … each hold one treatment and one control quiz. Those
  are the 33 pairs. The script refuses a split where a pair does not hold one of each.
- Baseline: impressions in 2026-09-03..10-02, per week. Read window: the two full Monday-to-Sunday
  weeks that end on or before `--end` (default: today minus the 2-day Search Console lag), or any
  `--window`. Per quiz, ratio = impressions per week in the window / baseline per week.
- Q1, the site: all 66 quizzes together. Recovered at >= 25% of the baseline, still demoted under 5%.
- Q2, the rewrite: the pairs where both quizzes had >= MIN_BASE impressions in the baseline. A pair
  is a win when the rewritten quiz has the higher ratio, a loss when the control has it, a tie when
  equal (both 0, mostly); ties are dropped. One-sided sign test on wins, plus the group ratios
  R_T and R_C over all 33 quizzes each.

Calls the Search Console API live through `sitestats gsc funsona --dim date,page`. Rows for
`www.funsona.com` and `funsona.com` are merged by path. Where `sitestats` is not installed, `--db` reads the
same rows from a copy of the homelab's `sites.db`, which its `sites.diario` job collects daily.
"""
import datetime as dt
import json
import os
import sqlite3
import subprocess
import sys
from collections import defaultdict
from math import comb
from pathlib import Path
from urllib.parse import urlparse

SITESTATS = os.path.expanduser("~/.claude/skills/site-stats/bin/sitestats")
SPLIT = "docs/plans/recovery-after-10-03/experiment-split.json"
BASELINE = ("2026-09-03", "2026-10-02")
MIN_BASE = 5            # baseline impressions both quizzes of a pair need to enter the sign test
MIN_PAIRS = 8           # fewer non-tied pairs than this: inconclusive whatever the numbers
ALPHA = 0.05
EFFECT = 2.0            # R_T >= EFFECT * R_C for "helps" (and the mirror for "hurts")
NULL_BAND = 1.25        # R_T < NULL_BAND * R_C, with wins <= losses, for "no effect"
RECOVERED, DEMOTED = 0.25, 0.05


def gsc(start, end):
    out = subprocess.run([SITESTATS, "gsc", "funsona", "--dim", "date,page", "--start", start, "--end", end,
                          "--lag", "0", "--limit", "25000", "--json"], capture_output=True, text=True, check=True).stdout
    return json.loads(out)["rows"]


def gsc_from_db(db, start, end):
    con = sqlite3.connect(Path(db).resolve().as_uri() + "?mode=ro", uri=True)
    span = ("sc-domain:funsona.com", start, end)
    # gsc_total has one row per collected day, zeros included, so a gap here is missing data, not zero.
    collected = con.execute("SELECT count(*) FROM gsc_total WHERE site = ? AND data BETWEEN ? AND ?", span).fetchone()[0]
    if collected != days(start, end):
        sys.exit(f"{db} holds {collected} of the {days(start, end)} days in {start}..{end}")
    rows = con.execute("SELECT data, pagina, impressoes FROM gsc_pagina WHERE site = ? AND data BETWEEN ? AND ?", span)
    return [{"keys": [day, url], "impressions": int(n)} for day, url, n in rows]


def days(a, b):
    return (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days + 1


def two_weeks_before(end):
    e = dt.date.fromisoformat(end)
    sunday = e - dt.timedelta(days=(e.weekday() + 1) % 7)
    return (sunday - dt.timedelta(days=13)).isoformat(), sunday.isoformat()


def sign_test(wins, n):
    """P(X >= wins) for X ~ Binomial(n, 1/2)."""
    return sum(comb(n, k) for k in range(wins, n + 1)) / 2 ** n if n else 1.0


def main():
    args = sys.argv[1:]
    end = args[args.index("--end") + 1] if "--end" in args else (dt.date.today() - dt.timedelta(days=2)).isoformat()
    window = (args[args.index("--window") + 1], args[args.index("--window") + 2]) if "--window" in args else two_weeks_before(end)
    split = args[args.index("--split") + 1] if "--split" in args else SPLIT
    db = args[args.index("--db") + 1] if "--db" in args else None
    quizzes = json.load(open(split))["quizzes"]
    groups = [{"slug": q["slug"], "group": q["group"], "imp_before": q["imp_before"], "pair": i // 2 + 1}
              for i, q in enumerate(quizzes)]
    for i in range(0, len(groups), 2):
        pair = {g["group"] for g in groups[i:i + 2]}
        if pair != {"treatment", "control"}:
            sys.exit(f"ranks {i + 1}-{i + 2} are not one treatment and one control: {pair}")
    paths = {f"/quiz/{g['slug']}": g for g in groups}

    imp = defaultdict(lambda: defaultdict(int))  # path -> day -> impressions
    span = BASELINE[0], max(window[1], BASELINE[1])
    for r in gsc_from_db(db, *span) if db else gsc(*span):
        day, url = r["keys"]
        path = urlparse(url).path.rstrip("/")
        if path in paths:
            imp[path][day] += r["impressions"]

    def per_week(path, a, b):
        return sum(v for d, v in imp[path].items() if a <= d <= b) / days(a, b) * 7

    rows = []
    for path, g in paths.items():
        base, after = per_week(path, *BASELINE), per_week(path, *window)
        rows.append({**g, "base": base, "after": after, "ratio": after / base if base else 0.0})

    def ratio(sel):
        b = sum(r["base"] for r in sel)
        return sum(r["after"] for r in sel) / b if b else 0.0

    treat = [r for r in rows if r["group"] == "treatment"]
    ctrl = [r for r in rows if r["group"] == "control"]
    r_all, r_t, r_c = ratio(rows), ratio(treat), ratio(ctrl)

    by_pair = defaultdict(dict)
    for r in rows:
        by_pair[r["pair"]][r["group"]] = r
    wins = losses = ties = 0
    read_pairs = [p for p in by_pair.values() if min(int(p["treatment"]["imp_before"]), int(p["control"]["imp_before"])) >= MIN_BASE]
    for p in read_pairs:
        t, c = p["treatment"]["ratio"], p["control"]["ratio"]
        wins, losses, ties = wins + (t > c), losses + (t < c), ties + (t == c)
    n = wins + losses
    p_help, p_hurt = sign_test(wins, n), sign_test(losses, n)

    q1 = "recovered" if r_all >= RECOVERED else "still demoted" if r_all < DEMOTED else "partial"
    if n < MIN_PAIRS:
        q2 = f"inconclusive (only {n} non-tied pairs, need {MIN_PAIRS})"
    elif p_help < ALPHA and r_t >= EFFECT * r_c:
        q2 = "helps"
    elif p_hurt < ALPHA and r_c >= EFFECT * r_t:
        q2 = "hurts"
    elif wins <= losses and r_t < NULL_BAND * r_c:
        q2 = "no effect"
    else:
        q2 = "inconclusive"

    print(f"baseline {BASELINE[0]}..{BASELINE[1]}   window {window[0]}..{window[1]}")
    print(f"{'group':10} {'quizzes':>7} {'base/wk':>8} {'window/wk':>9} {'ratio':>7}")
    for name, sel, rr in (("treatment", treat, r_t), ("control", ctrl, r_c), ("all", rows, r_all)):
        print(f"{name:10} {len(sel):7d} {sum(r['base'] for r in sel):8.1f} {sum(r['after'] for r in sel):9.1f} {100 * rr:6.1f}%")
    print(f"pairs with both baselines >= {MIN_BASE}: {len(read_pairs)}   wins {wins}  losses {losses}  ties {ties}   "
          f"sign test p(helps) {p_help:.3f}  p(hurts) {p_hurt:.3f}")
    print(f"Q1 site: {q1}   (recovered >= {100 * RECOVERED:.0f}%, still demoted < {100 * DEMOTED:.0f}%)")
    print(f"Q2 rewrite: {q2}")


if __name__ == "__main__":
    main()
