"""Measure words and AI-cliché hits per quiz, before (D1 export) and after (drafts).

Usage: python3 scripts/adsense-core/experiment/measure.py <d1-export.json> <split.json> <treatment-drafts-dir>
Prints one CSV row per quiz: slug,group,changed,words_before,words_after,cliche_before,cliche_after,trio_before,trio_after
"""
import csv, json, os, re, sys

CLICHE = re.compile(r"mergulh\w*|jornada|em um mundo onde|desvend\w*|explor\w*", re.I)
# rough proxy for "lists of 3 adjectives": "X, Y e Z" with single words, no nested commas
TRIO = re.compile(r"\b[^\s,.;:!?()]+, [^\s,.;:!?()]+ e [^\s,.;:!?()]+\b")


def texts(q):
    """All reader-facing text of a quiz, as one list of strings."""
    out = [q.get("title", ""), q.get("description", "")]
    intro = q.get("intro_content") or {}
    if isinstance(intro, str):
        intro = json.loads(intro)
    out += [intro.get(k, "") for k in ("context", "what_youll_learn", "how_scoring_works")]
    content = q["content"] if isinstance(q["content"], dict) else json.loads(q["content"])
    for question in content.get("questions", []):
        out.append(question.get("title", ""))
        out += [a.get("label", "") for a in question.get("answers", [])]
    for o in content.get("outcomes", []):
        out += [o.get("title", ""), o.get("description", "")]
    return out


def measure(q):
    blob = texts(q)
    text = " ".join(blob)
    return len(text.split()), len(CLICHE.findall(text)), len(TRIO.findall(text))


def main():
    before = {r["slug"]: r for r in json.load(open(sys.argv[1]))}
    split = json.load(open(sys.argv[2]))
    drafts_dir = sys.argv[3]
    w = csv.writer(sys.stdout)
    w.writerow(["slug", "group", "changed", "words_before", "words_after", "cliche_before", "cliche_after", "trio_before", "trio_after"])
    totals = {}
    for item in split["quizzes"]:
        slug, group = item["slug"], item["group"]
        b = before[slug]
        wb, cb, tb = measure(b)
        path = os.path.join(drafts_dir, slug + ".json")
        if group == "treatment" and os.path.exists(path):
            after = json.load(open(path))
            merged = dict(b)
            merged.update({k: after[k] for k in ("description", "intro_content", "content") if k in after})
            # content of a draft holds only questions and outcomes; title stays the same
            wa, ca, ta = measure(merged)
            changed = "yes"
        else:
            wa, ca, ta = wb, cb, tb
            changed = "no"
        w.writerow([slug, group, changed, wb, wa, cb, ca, tb, ta])
        t = totals.setdefault(group, [0, 0, 0, 0, 0, 0])
        for i, v in enumerate([wb, wa, cb, ca, tb, ta]):
            t[i] += v
    for g, t in sorted(totals.items()):
        print(f"# {g}: words {t[0]} -> {t[1]}, cliche {t[2]} -> {t[3]}, trio {t[4]} -> {t[5]}", file=sys.stderr)


if __name__ == "__main__":
    main()
