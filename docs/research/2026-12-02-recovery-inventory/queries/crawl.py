"""Fetch every URL in the live sitemap, plus every internal link those pages carry, and record
what a crawler sees: status, robots meta, canonical, title and the page's text segments.

Run from the repo root:

    python3 -I docs/research/2026-12-02-recovery-inventory/queries/crawl.py <out-dir>

Writes <out-dir>/pages.json (one record per URL) and <out-dir>/html/<n>.html (raw bodies, not
committed). Read-only: GET requests only, one at a time.
"""
import html
import json
import os
import re
import sys
import urllib.error
import urllib.request
from urllib.parse import urljoin, urlparse

SITE = "https://funsona.com"
HEADERS = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
           "(KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Accept": "text/html"}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


OPENER = urllib.request.build_opener(NoRedirect)


def fetch(url):
    request = urllib.request.Request(url, headers=HEADERS)
    try:
        with OPENER.open(request, timeout=30) as response:
            return response.status, response.headers.get("Location"), response.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", "replace") if error.fp else ""
        return error.code, error.headers.get("Location"), body


def meta(raw, name):
    match = re.search(rf'<meta[^>]+name="{name}"[^>]+content="([^"]*)"', raw, flags=re.I)
    return match.group(1) if match else None


def internal_links(raw, base):
    out = set()
    for href in re.findall(r'href="([^"#?]+)', raw):
        url = urljoin(base, href)
        parsed = urlparse(url)
        if parsed.netloc == "funsona.com" and not re.search(r"\.(css|js|png|jpe?g|webp|svg|ico|xml|txt|json)$", parsed.path):
            out.add(f"{SITE}{parsed.path.rstrip('/') or '/'}")
    return out


def record(url, status, location, raw):
    body = re.sub(r"<(script|style|noscript)\b.*?</\1>", " ", raw, flags=re.S | re.I)
    canonical = re.search(r'<link[^>]+rel="canonical"[^>]+href="([^"]*)"', raw)
    title = re.search(r"<title>(.*?)</title>", raw, flags=re.S)
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", body, flags=re.S)
    return {
        "url": url, "status": status, "location": location,
        "robots": meta(raw, "robots"),
        "canonical": canonical.group(1) if canonical else None,
        "title": html.unescape(title.group(1)).strip() if title else None,
        "h1": html.unescape(re.sub(r"<[^>]+>", "", h1.group(1))).strip() if h1 else None,
        "adsbygoogle": "adsbygoogle" in raw,
        "segments": [s for s in (re.sub(r"\s+", " ", html.unescape(p)).strip()
                                 for p in re.split(r"<[^>]+>", body)) if s],
    }


def main(out_dir):
    os.makedirs(f"{out_dir}/html", exist_ok=True)
    with open(f"{out_dir}/sitemap-urls.txt") as handle:
        sitemap = [line.strip() for line in handle if line.strip()]
    queue, seen, pages = list(sitemap), set(sitemap), []
    while queue:
        url = queue.pop(0)
        status, location, raw = fetch(url)
        with open(f"{out_dir}/html/{len(pages)}.html", "w") as handle:
            handle.write(raw)
        rec = record(url, status, location, raw)
        rec["in_sitemap"] = url in sitemap
        pages.append(rec)
        if url in sitemap and status == 200:
            for link in sorted(internal_links(raw, url) - seen):
                seen.add(link)
                queue.append(link)
        print(status, rec["robots"] or "-", url, file=sys.stderr)
    with open(f"{out_dir}/pages.json", "w") as handle:
        json.dump(pages, handle, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main(sys.argv[1])
