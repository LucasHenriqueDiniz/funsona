#!/usr/bin/env python3
"""Relative search interest in Brazil, last 12 months, from Google Trends.

Usage: python3 -I trends.py <terms.txt> <out.json> <anchor> [time]

<terms.txt> holds one expression per line, up to 100 characters: longer ones answer HTTP 400. Several runs in a
row answer HTTP 429, for more than twenty minutes on 2026-12-26. The expressions of 2026-12-26 are in
measurements/candidates.tsv, and the anchor was "quiz de conhecimentos gerais".

Terms go four at a time beside one anchor, so every group shares a scale. The value of a term is its
average over the period divided by the anchor's average in the same group: 1.0 = as searched as the anchor.
Trends rounds to whole numbers of 0-100, so a term far smaller than the anchor reads 0.
"""
import http.cookiejar, json, sys, time, urllib.parse, urllib.request
terms = [l.strip() for l in open(sys.argv[1], encoding="utf-8") if l.strip() and not l.startswith("#")]
out, anchor = sys.argv[2], sys.argv[3]
when = sys.argv[4] if len(sys.argv) > 4 else "today 12-m"
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [("User-Agent", "Mozilla/5.0"), ("Accept-Language", "pt-BR,pt;q=0.9")]
op.open("https://trends.google.com/trends/?geo=BR", timeout=20).read()
def get(url, params):
    for i in range(4):
        try:
            with op.open(url + "?" + urllib.parse.urlencode(params), timeout=25) as r:
                t = r.read().decode("utf-8")
            return json.loads(t[t.index("{"):])
        except urllib.error.HTTPError as e:
            if e.code == 429 and i < 3: time.sleep(8 * (i + 1)); continue
            raise
res = {}
groups = [terms[i:i + 4] for i in range(0, len(terms), 4)]
for n, g in enumerate(groups):
    kw = [anchor] + g
    try:
        ex = get("https://trends.google.com/trends/api/explore", {"hl": "pt-BR", "tz": "180", "req": json.dumps({"comparisonItem": [{"keyword": k, "geo": "BR", "time": when} for k in kw], "category": 0, "property": ""})})
        w = next(x for x in ex["widgets"] if x["id"] == "TIMESERIES")
        d = get("https://trends.google.com/trends/api/widgetdata/multiline", {"hl": "pt-BR", "tz": "180", "req": json.dumps(w["request"]), "token": w["token"]})
        tl = d["default"]["timelineData"]
        vals = [[p["value"][j] for p in tl] for j in range(len(kw))]
        base = sum(vals[0]) / len(tl)
        for j, k in enumerate(kw[1:], 1):
            a = sum(vals[j]) / len(tl)
            peak = max(range(len(tl)), key=lambda x: vals[j][x])
            res[k] = {"avg": round(a, 2), "anchor_avg": round(base, 2), "rel": round(a / base, 4) if base else None, "weeks_nonzero": sum(v > 0 for v in vals[j]), "weeks": len(tl), "peak": tl[peak]["formattedTime"] if vals[j][peak] else None}
        print(n + 1, "/", len(groups), g, [res[k]["rel"] for k in g], flush=True)
    except Exception as e:
        print(n + 1, "/", len(groups), "ERROR", g, repr(e)[:120], flush=True)
        for k in g: res[k] = {"error": repr(e)[:120]}
    time.sleep(1.2)
json.dump({"anchor": anchor, "time": when, "geo": "BR", "terms": res}, open(out, "w"), ensure_ascii=False, indent=1)
