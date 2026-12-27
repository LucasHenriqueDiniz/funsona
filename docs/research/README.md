# Research

Investigations and benchmarks already done. Do not repeat research listed here unless the data has gone stale.

## SEO Benchmarks (2025-01)

| Competitor | Lighthouse Perf | Lighthouse SEO | Notes |
|---|---|---|---|
| QuizPanda | 45 | 85 | Heavy JS, slow LCP |
| Quizur | 55 | 80 | Decent, but dated UX |
| Sporcle | 60 | 90 | Good SEO, lots of ads |
| Kahoot | 70 | 95 | Excellent, but not UGC |

**FunSona's target**: 80+ Performance, 95+ SEO, 100 Best Practices.

## Astro vs Next.js for SEO

- Astro emits less JS by default (0kb with no islands).
- `output: "server"` with the Cloudflare adapter gives SSR on the edge.
- `client:*` directives control hydration precisely.
- **Decision**: Astro is better for content-heavy, SEO-first apps. Do not revisit unless we need something exclusive to Next.js.

## Cloudflare KV Limits

- Max key: 512 bytes
- Max value: 25 MB
- Max read: 120,000 req/min (free tier)
- Good for: trending quizzes, leaderboard snapshots, search suggestions
- Bad for: user sessions (use cookies), relational data, consistent data
- **Decision**: KV replaces the Postgres cache tables. Do not revisit.

## Stripe on Workers

- The `stripe` package runs on Workers without the Node.js compat flag, on `fetch` and Web Crypto.
- Webhook verification needs the raw body (`c.req.raw.text()` in Hono) and `constructEventAsync`.
  Web Crypto has no synchronous API, so `constructEvent` throws on Workers before it reads the
  signature: found on 2026-12-13, when the live endpoint answered 400 to every event.
- Checkout sessions are created in the Worker, redirecting to the Stripe hosted page.
- **Decision**: keep Stripe in the Worker. Do not revisit.

## Alternatives Evaluated and Rejected

### Remix instead of Astro
- Rejected: Remix hydrates the whole page. Astro is leaner for content.
- **Status**: do not revisit unless we need something exclusive to Remix.


## Open Research Notes

- **OG Image Generation**: evaluate the `@vercel/og` equivalent for Cloudflare (likely `@cloudflare/pages-plugin-vercel-og`, or generating SVG → PNG with resvg-wasm).
- **AdSense Approval**: requires real content, a privacy policy, terms of use, and CLS < 0.1.
  Rejected 2026-08-16 for "low value content"; see [[adsense-low-value-content]].

## AdSense: does `noindex` hide a page from the review? (2026-10-18)

- No. `noindex` binds search crawlers. A page leaves AdSense's view by carrying no ad code (no slot
  and no `adsbygoogle.js` loader) and by being unlinked. 404/410 is the fallback.
- Full note and sources: `2026-10-18-adsense-noindex-review/research.md`.

## AdSense: why production rendered no ad slot on curated quizzes (2026-10-20)

- The slot ids were in the deployed bundle with a leading U+FEFF: Cloudflare Pages' build injects the
  project's variables with a BOM, Vite lets that copy win over `.env.production`, and `AdSlot` rejects
  a non-numeric id. Fixed by sanitizing every `PUBLIC_*` variable in `apps/web/astro.config.mjs`.
- Full note, the live chunk and the sources: `2026-10-20-adsense-slot-missing-in-production/research.md`.

- **i18n SEO**: hreflang tags, one sitemap per locale, translated content (not just the UI).

## Search: why the quizzes vanished from Google on 2026-10-03 (2026-11-17)

- Not the Bot Fight Mode → `/404` defect (#14, #15): it first reached Googlebot on 10-06 → 10-08,
  after the drop. Nothing was deployed 09-03 → 10-18. Google moved pages it had fetched with a 200
  into "crawled, currently not indexed", and still indexes top quizzes it does not show. The drop
  came on day 9 of the September 2026 spam update. A verdict on the catalogue is the inference.
- Full note and sources: `2026-11-17-search-cliff-2026-10-03/research.md`.

## Search: what the site asks Google to judge, eight weeks after the drop (2026-12-02)

- Nothing has recovered: 1.0–1.6 impressions a day in every window since 10-03, through the fix,
  the rewrite and the November core update. The 88 indexable pages are not thin (a quiz page has a
  median of 1,168 unique words) but every quiz and guide was written by an LLM between 10-19 and
  10-22, with no owner edits recorded. No reader outside a brand search has been measured.
- Read again on 2026-12-12 for the November core update: still demoted, 1.0 impression a week on the
  66 quizzes against 307.1 before the drop.
- Full note, the per-page inventory and the bet's read script: `2026-12-02-recovery-inventory/research.md`.
  The pitch it feeds is `../pitches/recovery-after-10-03.md`.

## Search: which quizzes Brazilians look for, and 100 the site can make as its own (2026-12-26)

- 181 themes measured with Google's suggestions, Trends for Brazil, one search each and Quizur's sitemap. The 100 kept are
  in `2026-12-26-quiz-demand/quiz-themes.csv`, in ten batches; none is about somebody else's work.
- They wait for the read of the recovery experiment, never before 2027-02-06. The three guides of 10-22 had still not been
  fetched by Google on 12-26, so a new page would most likely wait too.
- "Quiz sobre mim" is searched more than most themes, and the friends mode that answers it is closed to Google.
- Full note, the scores and the scripts: `2026-12-26-quiz-demand/research.md`.

## Does our quiz text read as written by AI? (2026-12-26)

- Yes. Blind judges put people at 2 to 42 and the model at 49 to 96, in 319 scores with no overlap. No style of the model
  passed. A person's words, tidied by the model, did: 6 of 6.
- Four ready-made detectors do no better than a coin flip on quiz results in Portuguese.
- It says nothing about Google, whose policy is on value and volume, not on who wrote.
- Full note and the scores: `2026-12-26-does-it-read-as-ai/research.md`.

## Quiz page: can the outcomes be folded? (2026-10-20)

- For Search, yes, if the text is in the server HTML: Google documents accordions as indexed and as
  not hidden-text spam. Text fetched on click is not indexed. No source covers the AdSense reviewer.
- Full note and sources: `2026-10-20-folded-content-indexing/research.md`.

## Superseded

Decisions that the July 2026 move to D1, R2 and Clerk reversed. Kept as history; the stack on disk is
in `../architecture/ARCHITECTURE.md`.

### D1 (Cloudflare) instead of Supabase Postgres
- Rejected at first: SQLite has no native full-text search, limited JSONB, no complex triggers,
  single-writer.
- Reversed in July 2026: the database is D1 `funsona-db`, and the XP and streak triggers became code
  in `apps/api/src/db/client.ts`.

### Clerk instead of Supabase Auth
- Rejected at first: Clerk is paid and adds another vendor. Supabase Auth is free and integrated.
- Reversed in July 2026: auth is Clerk, verified by the Worker (`apps/api/src/middleware/auth.ts`).

### Supabase Auth on Workers
- `supabase-js` ran on Workers; the Worker handled the OAuth callback, set an httpOnly cookie and
  verified JWTs with `jose`. Retired with the move to Clerk.
