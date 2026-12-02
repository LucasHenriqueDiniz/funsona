---
status: todo
---

# Slice 05 — Readers from outside Google, only what one person keeps up

From [[recovery-after-10-03]] (pitch), move 5. AdSense asks for "genuine user interest"
(research, finding 9), and the site has no measured reader beyond a brand search (finding 7). Three
channels, chosen because each costs under an hour to set up and has a referrer to measure it by.

## Delivers

| channel | what | cost | measured by |
|---|---|---|---|
| Bing | funsona.com verified in Bing Webmaster Tools (import from Search Console), sitemap submitted, an IndexNow key file at the site root, the hand set submitted | ~45 min once | Bing WMT "URLs submitted" and "indexed"; Web Analytics referrer `www.bing.com` |
| heartopia.guide | one editorial link from the relevant pt-BR page of heartopia.guide to the Heartopia quiz (slice 03). One link, where a reader of that page would want it | ~20 min, a heartopia-vite PR of its own | referrer `heartopia.guide` |
| communities | one post per new hand quiz in a community Lucas already takes part in (a subreddit, a Discord server), within its self-promotion rules | ~15 min a post, Lucas | the community's referrer host |

**Not in this slice, on purpose:** posting in communities Lucas is not part of, posting the
withheld quizzes, any automated or AI-written post, link exchanges, paid traffic. The research's
case against them: they are the same scaled pattern pointed at another audience.

**Inference:** one link between two of Lucas's sites, editorial and on topic, is not a link scheme.
The 11-17 research found no links between his sites today, so this would be the first. If Lucas
prefers no tie between the two sites while both are demoted, drop the heartopia row. Nothing else
in this slice depends on it.

## Needs

- Slice 01 done, so referrers are readable, with a "before". 0 min.
- Slice 03's first quiz live for the heartopia link and the first community post.
- Bing WMT sign-in and import: Lucas. It is an account action. 10 min.

## Tests

- `curl -s https://funsona.com/<key>.txt` returns the key. An IndexNow submission of the hand set
  answers 200 or 202.
- 14 days after each channel starts: the Web Analytics referrer table, filtered on that host, shows
  the visits, or shows 0. Record either number. A 0 is a result.

## Done when

The research has a table: channel, start date, visits from that referrer in the first 14 and
28 days. Bing WMT shows the sitemap processed.

## If stuck

- **A community removes the post:** record it and do not repost. A community where a post is not
  welcome is not a channel.
