#!/usr/bin/env python3
"""Count the quizzes that pt.quizur.com lists on each candidate theme.

Usage: python3 -I quizur.py list <out.tsv> [how many sitemap files]
       python3 -I quizur.py count <list.tsv> <candidates.tsv>

`list` reads the public sitemap (robots.txt allows it, and closes the site's own search) and keeps kind, month and
address of every quiz: 1.45 million lines, 72 MB, which stay out of the repo. `count` matches each candidate's
`quizur_pattern` against the addresses and prints id, total and the ones created since 2025.
"""
import collections, concurrent.futures as cf, csv, gzip, multiprocessing as mp, re, sys, time, urllib.request

# Themes that Quizur files under "trivia"; the others count only personality quizzes.
TRIVIA = set("""casal quem-mais pegadinha o-que-e conhecimentos verdadeiro-falso logica biblico biblico-quem bandeiras
bandeiras-estados capitais-brasil placas portugues girias ditado historia-brasil folclore festa-junina mitologia corpo
animais-vf futebol-vf curiosidades idioma-adivinhe natal isso-aquilo prefere prefere-casal eu-nunca tier-frutas
raca-adivinhe pais-adivinhe""".split())


def get(url):
    for i in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Encoding": "gzip"})
            with urllib.request.urlopen(req, timeout=40) as r:
                body = r.read()
                return (gzip.decompress(body) if r.headers.get("Content-Encoding") == "gzip" else body).decode("utf-8")
        except Exception as e:
            err = e
            time.sleep(2 * (i + 1))
    raise err


def one_map(url):
    kind, month = re.search(r"/content/(\w+)/(\d{4}-\d{2})", url).groups()
    return [(kind, month, s) for s in re.findall(r"<loc>https://pt\.quizur\.com/\w+/([^<]+)</loc>", get(url))]


def count(job):
    patterns, lines = job
    patterns = [(k, re.compile(p)) for k, p in patterns]
    total, recent = collections.Counter(), collections.Counter()
    for line in lines:
        kind, month, slug = line.rstrip("\n").split("\t", 2)
        for k, p in patterns:
            if (kind != "trivia" or k in TRIVIA) and p.search(slug):
                total[k] += 1
                recent[k] += month >= "2025-01"
    return total, recent


if __name__ == "__main__":
    if sys.argv[1] == "list":
        maps = [u for u in re.findall(r"<loc>([^<]+)</loc>", get("https://pt.quizur.com/sitemap.xml")) if re.search(r"/content/(quiz|trivia)/", u)]
        maps = maps[: int(sys.argv[3])] if len(sys.argv) > 3 else maps
        n = 0
        with cf.ThreadPoolExecutor(4) as pool, open(sys.argv[2], "w", encoding="utf-8") as f:
            for rows in pool.map(one_map, maps):
                n += len(rows)
                f.writelines("\t".join(r) + "\n" for r in rows)
        print(len(maps), "sitemap files,", n, "quizzes")
    else:
        rows = list(csv.DictReader(open(sys.argv[3], encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE))
        patterns = [(r["id"], r["quizur_pattern"]) for r in rows if r["quizur_pattern"]]
        lines = open(sys.argv[2], encoding="utf-8").readlines()
        total, recent = collections.Counter(), collections.Counter()
        with mp.get_context("fork").Pool(5) as pool:
            for t, r in pool.imap(count, [(patterns, lines[i : i + 40000]) for i in range(0, len(lines), 40000)]):
                total += t
                recent += r
        for k, _ in patterns:
            print(k, total[k], recent[k], sep="\t")
