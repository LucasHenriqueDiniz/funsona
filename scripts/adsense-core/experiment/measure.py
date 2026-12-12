"""Measure words and AI-cliché hits per quiz, before (D1 export) and after (drafts).

Usage: python3 scripts/adsense-core/experiment/measure.py <d1-export.json> <split.json> <treatment-drafts-dir>
Prints one CSV row per quiz: slug,group,changed,words_before,words_after,cliche_before,cliche_after,trio_before,trio_after,same5,same5_max

same5 is how much of a draft's outcomes is still the live text: the share of its 5-word sequences that
exist in the live quiz's outcomes, in percent. same5_max is the same for its most similar outcome. The limits
were fixed on 2026-12-12, before the second rewrite (docs/plans/recovery-after-10-03/slice-02-*.md). The script exits 1
when a draft is over one.
"""
import csv, json, os, re, sys

CLICHE = re.compile(r"mergulh\w*|jornada|em um mundo onde|desvend\w*|explor\w*", re.I)
# rough proxy for "lists of 3 adjectives": "X, Y e Z" with single words, no nested commas
TRIO = re.compile(r"\b[^\s,.;:!?()]+, [^\s,.;:!?()]+ e [^\s,.;:!?()]+\b")
MAX_SAME5 = 20
MAX_SAME5_OUTCOME = 30


def fives(text):
    w = re.findall(r"\w+", text.lower())
    return [tuple(w[i : i + 5]) for i in range(len(w) - 4)]


def similarity(live_outcomes, outcomes):
    """Percent of 5-word sequences already live: over all the outcomes, and in the most similar one."""
    live = {f for o in live_outcomes for f in fives(o["description"])}
    counts = [(sum(f in live for f in fives(o["description"])), len(fives(o["description"]))) for o in outcomes]
    return 100 * sum(h for h, _ in counts) / sum(n for _, n in counts), max(100 * h / n for h, n in counts)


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
    before = {r["slug"]: r for r in json.load(open(sys.argv[1], encoding="utf-8"))}
    split = json.load(open(sys.argv[2], encoding="utf-8"))
    drafts_dir = sys.argv[3]
    w = csv.writer(sys.stdout)
    w.writerow(["slug", "group", "changed", "words_before", "words_after", "cliche_before", "cliche_after", "trio_before", "trio_after", "same5", "same5_max"])
    totals = {}
    over = []
    for item in split["quizzes"]:
        slug, group = item["slug"], item["group"]
        b = before[slug]
        wb, cb, tb = measure(b)
        path = os.path.join(drafts_dir, slug + ".json")
        if group == "treatment" and os.path.exists(path):
            draft = json.load(open(path, encoding="utf-8"))
            # A draft keeps questions and outcomes at the top level; a D1 row keeps them in content.
            wa, ca, ta = measure({**draft, "content": {k: draft[k] for k in ("questions", "outcomes")}})
            changed = "yes"
            live = b["content"] if isinstance(b["content"], dict) else json.loads(b["content"])
            same = similarity(live["outcomes"], draft["outcomes"])
            if same[0] > MAX_SAME5 or same[1] > MAX_SAME5_OUTCOME:
                over.append(slug)
            same = [f"{v:.0f}" for v in same]
        else:
            wa, ca, ta = wb, cb, tb
            changed = "no"
            same = ["", ""]
        w.writerow([slug, group, changed, wb, wa, cb, ca, tb, ta, *same])
        t = totals.setdefault(group, [0, 0, 0, 0, 0, 0])
        for i, v in enumerate([wb, wa, cb, ca, tb, ta]):
            t[i] += v
    for g, t in sorted(totals.items()):
        print(f"# {g}: words {t[0]} -> {t[1]}, cliche {t[2]} -> {t[3]}, trio {t[4]} -> {t[5]}", file=sys.stderr)
    print(f"# over the similarity limit ({MAX_SAME5}% per quiz, {MAX_SAME5_OUTCOME}% per outcome): {len(over)} {' '.join(over)}", file=sys.stderr)
    sys.exit(1 if over else 0)


if __name__ == "__main__":
    main()
