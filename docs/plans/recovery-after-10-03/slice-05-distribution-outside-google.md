---
status: doing
---

# Slice 05 — Readers from outside Google, only what one person keeps up

From [[recovery-after-10-03]] (pitch), move 5. AdSense asks for "genuine user interest"
(research, finding 9), and the site has no measured reader beyond a brand search (finding 7).

> **2026-12-02: reduced to Bing.** The heartopia.guide link and the community posts both hung on
> hand-written quizzes (slice 03), retired with all hand work the same day. AI-written posts stay
> out of scope. What is left costs Lucas one 10-minute sign-in, and he may skip it.

> **2026-12-23:** the sitemap is in Bing Webmaster Tools, and `.github/workflows/indexnow.yml` sends the
> new and changed pages to IndexNow once a day. The first run sends every page of the sitemap, not only
> the 33 treatment quizzes. Left: the referrer table after 14 and 28 days.

## Delivers

| channel | what | cost | measured by |
|---|---|---|---|
| Bing | funsona.com verified in Bing Webmaster Tools (import from Search Console), sitemap submitted, an IndexNow key file at the site root, the 33 treatment quizzes submitted after slice 04 | ~45 min once, 10 of them Lucas's | Bing WMT "URLs submitted" and "indexed"; Web Analytics referrer `www.bing.com` |
| ~~heartopia.guide~~ | retired 2026-12-02 | — | — |
| ~~communities~~ | retired 2026-12-02 | — | — |

**Not in this slice, on purpose:** posting in communities Lucas is not part of, posting the
withheld quizzes, any automated or AI-written post, link exchanges, paid traffic. The research's
case against them: they are the same scaled pattern pointed at another audience.

## Needs

- Slice 01 done, so referrers are readable, with a "before". 0 min.
- Slice 04 written, so the IndexNow submission carries the rewritten pages.
- Bing WMT sign-in and import: Lucas. It is an account action. 10 min. Without it, this slice is
  skipped and recorded as skipped.

## Tests

- `curl -s https://funsona.com/<key>.txt` returns the key. An IndexNow submission of the 33 treatment
  URLs answers 200 or 202.
- 14 days after each channel starts: the Web Analytics referrer table, filtered on that host, shows
  the visits, or shows 0. Record either number. A 0 is a result.

## Done when

The research has a table: channel, start date, visits from that referrer in the first 14 and
28 days. Bing WMT shows the sitemap processed.

## If stuck

- **Lucas skips the sign-in:** record "skipped" with the date. AdSense line 3 then rests on
  Google and direct visits alone.
