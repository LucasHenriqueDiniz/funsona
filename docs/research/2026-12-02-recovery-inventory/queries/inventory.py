"""Join the four measurements into one row per indexable page.

Run from the repo root:

    python3 -I docs/research/2026-12-02-recovery-inventory/queries/inventory.py <measurements-dir> [table|csv|summary]

Reads, from <measurements-dir> (the committed files are under ../measurements/):
- uniqueness-2026-12-02.csv              (uniqueness.py --csv over the 2026-12-02 crawl)
- url-inspection-2026-12-02.json         (sitestats inspect funsona --file ... --json)
- gsc-page-2026-09-03-to-10-02.json      (sitestats gsc funsona --dim page, the 30 days before the drop)
- gsc-page-2026-10-20-to-11-30.json      (sitestats gsc funsona --dim page, from the /404 fix on)
- d1-published-quizzes-2026-12-02.json   (read-only SELECT on remote D1, the 66 curated quizzes)

Search Console rows for `www.funsona.com` and `funsona.com` are merged by path. The before window
is the 30 days before the drop; the after window starts on 10-20, the day after the /404 fix.
"""
import csv
import json
import sys
from collections import Counter, defaultdict
from urllib.parse import urlparse

# What the deploy record and the plan slices say each group is. See research.md, "Origin".
ORIGIN = {
    "quiz landing": "seed (scraped + translated, 2025-10/11), rewritten whole by an LLM 2026-10-19..22, gate flag set by the agent, no owner edits",
    "guide": "LLM draft, owner approved in chat 2026-10-22 (#19); 3 of 6 new",
    "explore": "template: listing of quiz cards + category blurb",
    "guides index": "template: listing of guide cards",
    "home": "template: listing of quiz cards + hero",
    "static": "hand-maintained trust pages (about, contact, privacy, terms) and app pages (login, register, premium, profile)",
}


def path_of(url):
    return urlparse(url).path.rstrip("/") or "/"


def gsc(path):
    data = json.load(open(path))
    out = defaultdict(lambda: [0, 0])
    for row in data["rows"]:
        p = path_of(row["keys"][0])
        out[p][0] += row["clicks"]
        out[p][1] += row["impressions"]
    return out


def load(mdir):
    uniq = list(csv.DictReader(open(f"{mdir}/uniqueness-2026-12-02.csv")))
    insp = {path_of(r["url"]): r for r in json.load(open(f"{mdir}/url-inspection-2026-12-02.json"))}
    before, after = gsc(f"{mdir}/gsc-page-2026-09-03-to-10-02.json"), gsc(f"{mdir}/gsc-page-2026-10-20-to-11-30.json")
    d1 = {f"/quiz/{r['slug']}": r for r in json.load(open(f"{mdir}/d1-published-quizzes-2026-12-02.json"))}
    rows = []
    for u in uniq:
        p = u["path"]
        i = insp.get(p, {})
        q = d1.get(p, {})
        rows.append({
            "group": u["group"], "origin": ORIGIN[u["group"]], "path": p, "in_sitemap": u["in_sitemap"] == "1",
            "words": int(u["words"]), "unique_words": int(u["unique_words"]),
            "coverage": i.get("coverageState", "?"),
            "last_crawl": (i.get("lastCrawlTime") or "")[:10],
            "google_canonical_differs": bool(i.get("googleCanonical")) and i.get("googleCanonical") != i.get("userCanonical"),
            "clicks_before": before[p][0], "imp_before": before[p][1],
            "clicks_after": after[p][0], "imp_after": after[p][1],
            "attempts": q.get("attempts_count"), "rewritten_on": (q.get("updated_at") or "")[:10],
        })
    return rows


def main(mdir, mode):
    rows = load(mdir)
    if mode == "csv":
        writer = csv.DictWriter(sys.stdout, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(sorted(rows, key=lambda r: (r["group"], -r["imp_before"])))
        return
    if mode == "summary":
        by = defaultdict(list)
        for r in rows:
            by[r["group"]].append(r)
        print(f"{'group':14} {'pages':>5} {'indexed':>7} {'imp 09-03..10-02':>16} {'imp 10-20..11-30':>16} "
              f"{'pages w/ imp after':>18} {'median unique words':>19}")
        for g, rs in sorted(by.items(), key=lambda kv: -len(kv[1])):
            uw = sorted(r["unique_words"] for r in rs)
            print(f"{g:14} {len(rs):5d} {sum(r['coverage'] == 'Submitted and indexed' or r['coverage'] == 'Indexed, not submitted in sitemap' for r in rs):7d} "
                  f"{sum(r['imp_before'] for r in rs):16d} {sum(r['imp_after'] for r in rs):16d} "
                  f"{sum(r['imp_after'] > 0 for r in rs):18d} {uw[len(uw) // 2]:19d}")
        print()
        print("coverage states:", dict(Counter(r["coverage"] for r in rows)))
        q = [r for r in rows if r["group"] == "quiz landing"]
        print("quiz coverage:", dict(Counter(r["coverage"] for r in q)))
        print("quiz last crawl after rewrite day:", sum(r["last_crawl"] > r["rewritten_on"] for r in q if r["rewritten_on"]), "of", len(q))
        print("google canonical differs:", [r["path"] for r in rows if r["google_canonical_differs"]])
        return
    print("| path | unique words | index state | last crawl | imp before | imp after | clicks before | clicks after |")
    print("|---|---|---|---|---|---|---|---|")
    for r in sorted(rows, key=lambda r: (r["group"], -r["imp_before"])):
        print(f"| `{r['path']}` | {r['unique_words']} | {r['coverage']} | {r['last_crawl']} | "
              f"{r['imp_before']} | {r['imp_after']} | {r['clicks_before']} | {r['clicks_after']} |")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "summary")
