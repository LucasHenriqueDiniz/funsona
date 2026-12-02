"""The first pre-registered read of the recovery bet: impressions per week on the hand set.

Superseded on 2026-12-02, when the hand set was retired: the bet is now treatment × control, read by
`read_experiment.py`, next to this file. Kept because slice 00 prints the default hand
set for continuity with the inventory.

Run from the repo root:

    python3 -I docs/research/2026-12-02-recovery-inventory/queries/bet.py [--hand-set FILE] [--end YYYY-MM-DD]

`--hand-set` is a CSV with a `slug` column (`docs/plans/recovery-after-10-03/hand-set.csv` once
slice 02 writes it). Without it, the default hand set is the five quizzes with the most impressions
in the 30 days before the drop. The read is defined in `docs/pitches/recovery-after-10-03.md`,
"Pre-registered read for the bet". Do not change the thresholds here without changing them there,
and do not change them there after slice 04 ships.

Calls the Search Console API live through `sitestats gsc funsona --dim date,page`, so it reads the
same data wherever it runs. Rows for `www.funsona.com` and `funsona.com` are merged by path. Weeks
run Monday to Sunday.
"""
import csv
import datetime as dt
import json
import os
import subprocess
import sys
from collections import defaultdict
from urllib.parse import urlparse

SITESTATS = os.path.expanduser("~/.claude/skills/site-stats/bin/sitestats")
BASELINE = ("2026-09-03", "2026-10-02")   # the 30 days before the drop
AFTER_FIX = ("2026-10-20", "2026-11-30")  # from the /404 fix to the inventory
DEFAULT_HAND_SET = [
    "reencarnacao-sem-emprego-sou-eu",
    "qual-personagem-de-rick-e-morty-voce-e-descubra-com-este-quiz",
    "quem-voce-teria-sido-na-idade-media-quiz-interativo",
    "que-arma-voce-tem-descubra-sua-arma-interior",
    "voce-e-um-lobisomem-ou-um-vampiro-descubra-com-este-questionario",
]
SUPPORTED_SHARE, FALSIFIED_SHARE, SUPPORTED_PAGES = 0.25, 0.05, 3


def gsc(dims, start, end):
    out = subprocess.run([SITESTATS, "gsc", "funsona", "--dim", dims, "--start", start, "--end", end,
                          "--lag", "0", "--limit", "25000", "--json"],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)["rows"]


def days(start, end):
    return (dt.date.fromisoformat(end) - dt.date.fromisoformat(start)).days + 1


def monday(day):
    d = dt.date.fromisoformat(day)
    return (d - dt.timedelta(days=d.weekday())).isoformat()


def main():
    args = sys.argv[1:]
    hand_file = args[args.index("--hand-set") + 1] if "--hand-set" in args else None
    end = args[args.index("--end") + 1] if "--end" in args else (dt.date.today() - dt.timedelta(days=2)).isoformat()
    slugs = [r["slug"] for r in csv.DictReader(open(hand_file))] if hand_file else DEFAULT_HAND_SET
    paths = {f"/quiz/{s}" for s in slugs}

    rows = gsc("date,page", BASELINE[0], end)
    totals = {r["keys"][0]: r["impressions"] for r in gsc("date", BASELINE[0], end)}
    hand = defaultdict(int)
    hand_pages = defaultdict(set)
    for r in rows:
        day, url = r["keys"]
        path = urlparse(url).path.rstrip("/")
        if path in paths:
            hand[day] += r["impressions"]
            if r["impressions"]:
                hand_pages[monday(day)].add(path)

    def window(a, b):
        return sum(v for d, v in hand.items() if a <= d <= b)

    base_week = window(*BASELINE) / days(*BASELINE) * 7
    after_week = window(*AFTER_FIX) / days(*AFTER_FIX) * 7
    print(f"hand set: {len(paths)} URLs ({'default' if not hand_file else hand_file})")
    print(f"baseline {BASELINE[0]}..{BASELINE[1]}: {window(*BASELINE)} impressions = {base_week:.1f}/week")
    print(f"after fix {AFTER_FIX[0]}..{AFTER_FIX[1]}: {window(*AFTER_FIX)} impressions = {after_week:.1f}/week")
    print(f"supported: >= {SUPPORTED_SHARE * base_week:.1f}/week and >= {SUPPORTED_PAGES} hand URLs with impressions; "
          f"falsified: < {FALSIFIED_SHARE * base_week:.1f}/week")
    print()

    weeks = sorted({monday(d) for d in totals} | {monday(d) for d in hand})
    weekly = defaultdict(lambda: [0, 0])
    for d, v in hand.items():
        weekly[monday(d)][0] += v
    for d, v in totals.items():
        weekly[monday(d)][1] += v
    print(f"{'week of':10} {'hand imp':>8} {'2-wk avg':>8} {'% base':>7} {'hand URLs':>9} {'site imp':>8}")
    prev = None
    for w in weeks:
        h, t = weekly[w]
        avg = (h + weekly[prev][0]) / 2 if prev else h
        print(f"{w:10} {h:8d} {avg:8.1f} {100 * avg / base_week:6.1f}% {len(hand_pages[w]):9d} {t:8d}")
        prev = w


if __name__ == "__main__":
    main()
