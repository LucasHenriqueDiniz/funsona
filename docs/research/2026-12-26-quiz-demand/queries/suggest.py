#!/usr/bin/env python3
"""Harvest Google Autocomplete (pt-BR, Brazil) for quiz-shaped searches.

Usage: python3 -I suggest.py <seeds.txt> <out.jsonl>

A seed is one prefix per line. `|` marks the cursor inside the phrase, so `qual | combina comigo`
asks what people put in the gap. `{az}` expands to the 26 letters.
One JSON line per request: seed, cursor, suggestions in Google's order.
"""
import concurrent.futures as cf, json, string, sys, time, urllib.parse, urllib.request

def expand(line):
    if "{az}" in line:
        return [line.replace("{az}", c) for c in string.ascii_lowercase]
    return [line]

def ask(seed):
    cur = seed.find("|")
    q = seed.replace("|", "")
    p = {"client": "chrome", "hl": "pt-BR", "gl": "br", "ie": "utf-8", "oe": "utf-8", "q": q}
    if cur >= 0:
        p["cp"] = cur
    url = "https://suggestqueries.google.com/complete/search?" + urllib.parse.urlencode(p)
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=15) as r:
                d = json.loads(r.read().decode("utf-8"))
            return {"seed": seed, "suggestions": d[1]}
        except Exception as e:
            err = repr(e)
            time.sleep(1.5 * (i + 1))
    return {"seed": seed, "error": err}

seeds = []
for l in open(sys.argv[1], encoding="utf-8"):
    l = l.rstrip("\n")
    if l.strip() and not l.startswith("#"):
        seeds += expand(l)
seeds = list(dict.fromkeys(seeds))
t = time.time()
with cf.ThreadPoolExecutor(6) as ex, open(sys.argv[2], "w", encoding="utf-8") as f:
    n = e = 0
    for r in ex.map(ask, seeds):
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
        n += 1; e += "error" in r
print(f"{n} requests, {e} errors, {time.time()-t:.0f}s")
