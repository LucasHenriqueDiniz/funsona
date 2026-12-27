#!/usr/bin/env python3
"""Grade the candidates again from the raw numbers and check the list of 100 against them.

Usage: python3 -I score.py

demand       Trends, 1.0 = "quiz de conhecimentos gerais": high from 2, medium from 0.3, low below, and "not
             measured" for the themes added after Trends stopped answering.
competition  points for Brazilian portals (open 0, light 1, contested 2, crowded 3) plus points for Quizur (0 under
             60 quizzes, 1 under 300, 2 under 1,000, 3 from there): low up to 1, medium up to 3, high above.
score        demand 3/2/1 + room 3/2/1, plus 1 when a page of the site on the theme had at least 5 impressions at an
             average position of 11 or better between 2026-05-16 and 2026-10-02.
"""
import collections, csv, pathlib

here = pathlib.Path(__file__).resolve().parent.parent
rows = {r["id"]: r for r in csv.DictReader(open(here / "measurements/candidates.tsv", encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE)}
themes = list(csv.DictReader(open(here / "quiz-themes.csv", encoding="utf-8")))
PORTALS = {"open": 0, "light": 1, "contested": 2, "crowded": 3}

for k, r in rows.items():
    rel = float(r["trends_rel"]) if r["trends_rel"] else None
    demand = "not measured" if rel is None else "high" if rel >= 2 else "medium" if rel >= 0.3 else "low"
    assert demand == r["demand"], k
    if not r["portals"]:
        assert r["kept"] == "no", k
        continue
    n = int(r["quizur_total"])
    points = PORTALS[r["portals"]] + (n >= 60) + (n >= 300) + (n >= 1000)
    room = "low" if points <= 1 else "medium" if points <= 3 else "high"
    seen = r["own_impressions"] and int(r["own_impressions"]) >= 5 and float(r["own_position"]) <= 11
    score = {"high": 3, "medium": 2}.get(demand, 1) + {"low": 3, "medium": 2, "high": 1}[room] + bool(seen)
    assert (room, str(score)) == (r["competition"], r["score"]), k

assert len(themes) == len({t["id"] for t in themes}) == len({t["title_pt"] for t in themes}) == 100
assert {t["id"] for t in themes} == {k for k, r in rows.items() if r["kept"] == "yes"}
assert all((r["kept"] == "no") == bool(r["why_left_out"]) for r in rows.values())
for t in themes:
    r = rows[t["id"]]
    assert (t["main_query_pt"], t["demand"], t["competition"], t["score"]) == (r["main_query"], r["demand"], r["competition"], r["score"]), t["id"]

print(len(rows), "candidates, 100 kept, every grade matches the raw numbers")
for column in ("demand", "competition", "score", "format", "theme"):
    print(column, dict(collections.Counter(t[column] for t in themes).most_common()))
