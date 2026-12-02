"""How much of each indexable page is text that appears on no other indexable page.

Run from the repo root, after crawl.py:

    python3 -I docs/research/2026-12-02-recovery-inventory/queries/uniqueness.py <crawl-dir> [--csv]

Same idea as heartopia-vite's `recovery-after-16-08/queries/uniqueness.py`, adapted to a live crawl
of 88 pages instead of a 9,000-page build. Each page's text is split into segments at tags. After
the page's own <h1> is replaced by a placeholder and every number by `#`, a segment that appears on
**any other** indexable page is template: header, footer, category menu, "Mais para jogar" cards
(they repeat another quiz's title), labels such as "Como a pontuação funciona". What is left is the
text a reader can only read on this page: its **unique words**.

The threshold is "on more than one page" rather than heartopia's "on ten or more" because this
site has 88 indexable pages, and a "Mais para jogar" card sits on a handful of them.

This says nothing about whether the text is good, or whether it exists elsewhere on the web.
"""
import json
import re
import sys
from collections import Counter, defaultdict

WORD = re.compile(r"[^\W\d_]+", re.UNICODE)


def group(path):
    if path == "/":
        return "home"
    head = path.split("/")[1]
    if head == "quiz":
        return "quiz landing"
    if head == "guides":
        return "guide" if path.count("/") > 1 else "guides index"
    if head == "explore":
        return "explore"
    return "static"


def normalized(rec):
    name = rec["h1"] or ""
    out = []
    for seg in rec["segments"]:
        norm = seg.replace(name, "§") if name else seg
        out.append((re.sub(r"\d[\d.,]*", "#", norm), len(WORD.findall(seg))))
    return out


def main(crawl_dir, as_csv):
    pages = [r for r in json.load(open(f"{crawl_dir}/pages.json"))
             if r["status"] == 200 and not (r["robots"] or "").startswith("noindex")
             and not r["url"].endswith(".webmanifest")]
    segs = {r["url"]: normalized(r) for r in pages}
    seen = Counter()
    for items in segs.values():
        for norm in {n for n, _ in items}:
            seen[norm] += 1
    rows = []
    for rec in pages:
        items = segs[rec["url"]]
        total = sum(n for _, n in items)
        unique = sum(n for norm, n in items if seen[norm] == 1)
        path = rec["url"].replace("https://funsona.com", "") or "/"
        rows.append((group(path), path, total, unique, rec["in_sitemap"]))
    if as_csv:
        print("group,path,words,unique_words,unique_share,in_sitemap")
        for g, path, total, unique, sm in sorted(rows):
            print(f"{g},{path},{total},{unique},{unique / total:.3f},{int(sm)}")
        return
    agg = defaultdict(list)
    for g, _path, total, unique, _sm in rows:
        agg[g].append((total, unique))
    print(f"{len(pages)} indexable pages; a segment on more than one page is template")
    print(f"{'group':14} {'pages':>5} {'words/page':>10} {'unique/page':>11} {'share':>6} "
          f"{'median unique':>13} {'min':>5} {'max':>5}")
    for g, vals in sorted(agg.items(), key=lambda kv: -len(kv[1])):
        uniq = sorted(u for _, u in vals)
        total = sum(t for t, _ in vals)
        print(f"{g:14} {len(vals):5d} {total / len(vals):10.0f} {sum(uniq) / len(vals):11.0f} "
              f"{100 * sum(uniq) / total:5.0f}% {uniq[len(uniq) // 2]:13d} {uniq[0]:5d} {uniq[-1]:5d}")


if __name__ == "__main__":
    main(sys.argv[1], "--csv" in sys.argv)
