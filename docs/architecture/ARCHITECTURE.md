# Architecture

Technical decisions and system structure. Read this file before changing the stack or adding integrations.

## Diagram

```
Browser → Cloudflare CDN → Cloudflare Pages (Astro SSR) ──── Clerk (auth)
                                    │
                                    │ service binding `API`
                                    ▼
                           Cloudflare Worker (Hono API, api.funsona.com)
                                    │
               ┌──────────────┬─────┴────────┬──────────────┐
               ▼              ▼              ▼              ▼
          D1 funsona-db   R2 (2 buckets)  KV FUNSONA_CACHE  Stripe
          (data)          (images)        (Clerk id map)    (payments)
```

The stack before July 2026, and why it changed, is in `docs/research/README.md` under **Superseded**.

## Decisions

### 2026-10-20 — Quiz landing page: one job above the fold, the reading folded under it

- **Context.** `/quiz/<slug>` printed the whole quiz: 18.3 screens on a 375×812 phone, comments at
  screen 15.5, and 74% of Search clicks come from mobile. The outcomes are also the hand-reviewed
  text the AdSense review reads, so they cannot leave the HTML.
- **Decision.** The hero is the quiz (banner, title, description, meta line, one Play). "Sobre este
  quiz" shows its first part. Outcomes fold into one `<details>` each, full text server-rendered.
  The questions list leaves the landing. The player stays on `/quiz/<slug>/play`. The play-screen ad
  is a sticky sidebar unit of at most 300 px on desktop and an inline, non-sticky unit under the
  answers on mobile. Related quizzes come from a shared tag, curated only, falling back to the most
  played. Pitch: `docs/pitches/quiz-page-redesign.md`. Research:
  `docs/research/2026-10-20-folded-content-indexing/`.
- **Rules out.** Outcome text fetched on click (Google does not load it). The player opening over
  the indexed landing page. A mobile ad pinned to the screen (only an Auto ads anchor can be, and
  Auto ads is off). One indexable page per outcome, until after the AdSense approval.

### Astro + Cloudflare Pages (Frontend)

- **Why Astro**: it emits static HTML by default. React islands (`client:load`) only where interactivity is needed. Better for SEO than Next.js or Remix.
- **Adapter**: `@astrojs/cloudflare` with `output: "server"` for SSR on the edge.
- **Data**: only through the API. Server-rendered pages call it through the `API` service binding (`apps/web/src/lib/api-transport.ts`), not over the internet, where Bot Fight Mode challenged them.
- **Images**: uploaded to the API (`POST /media/quiz-images/upload`, `POST /api/users/me/media`), which stores them in R2 and serves them from `/media/*`. No transforms.
- **Languages**: Portuguese with no prefix and English under `/en`, since 2026-12-27. A quiz has one language (`quizzes.language`) and one address, `/quiz/<slug>`; the lists, the search and the home of a language show only its quizzes.
  - One file makes both pages. `pages/en/[...page].astro` rewrites `/en/explore` to `/explore`, and `lib/speaking.ts` keeps the language of each request in an `AsyncLocalStorage`, so two visitors at the same time do not mix.
  - A text is written in Portuguese where it is used, `say("Jogar agora")`, and `lib/words/en/` has the English by that text: `islands.ts` goes to the browser as `/words/en.js`, only on English pages, and `pages.ts` stays on the server. Not Astro's i18n: it routes, and it translates nothing.
  - The same quiz in English is another row with the same pictures on R2. `settings.versions` has the addresses of the two, for the `hreflang` and for the switch of language. A quiz with no version sends the reader to the home of the other language.
  - A page that exists in both has `hreflang` for each and `x-default` for the English one. Nobody is redirected by the language of the browser: a note offers the other page.
  - The daily challenge is only in Portuguese.

### Hono + Cloudflare Worker (API)

- **Why Hono**: ultralight (<20kb), runs natively on Workers, familiar middleware pattern, type-safe.
- **Auth**: Clerk. The browser signs in with Clerk directly; `authMiddleware` (`apps/api/src/middleware/auth.ts`) verifies the Clerk session, from a Bearer token or Clerk's `__session` cookie, and maps the Clerk user to the internal `profiles.id`. Users from before July 2026 keep their old UUID as `profiles.id`, with the Clerk id in `profiles.clerk_user_id`. The `user.created`, `user.updated` and `user.deleted` webhooks (`apps/api/src/routes/webhooks/clerk.ts`) keep the row in step. Clerk's name only starts a profile off: after that `display_name` is the person's, and the webhooks bring over the email and the photo.
- **Deleting an account**: `DELETE /api/users/me`, from Settings. It cancels the person's subscriptions at Stripe, deletes the Clerk user, and then deletes the files and the profile, whose cascade takes the quizzes. It stops at the first step that fails. The `user.deleted` webhook does the same work, so it also finishes a deletion that stopped halfway. Admins and the seed account are refused in both. Uploads are found by the `<profile id>/` prefix (`apps/api/src/lib/delete-account.ts`).
- **CORS**: one allowlist in `apps/api/src/lib/origins.ts`, shared with Clerk's `authorizedParties` check. Dev allows the localhost origins; production allows `funsona.com` and its subdomains, and no `pages.dev` host.
- **A play with no account**: nothing about it is stored except counts and, for 40 days, its random code. The API answers with a
  ticket, signed with a key only it has (`apps/api/src/lib/play-ticket.ts`), and the browser hands it in after the sign-up.
- **A play that is not saved at once**: the browser keeps each finished play until the API takes it, and sends it again by itself
  (`apps/web/src/lib/pending-plays.ts`, `send-plays.ts`).
  - The code of the play makes it count once: `quiz_results.play_id` with an account, `visitor_plays` without one.
  - It counts on the day that it was played only when the API saw it start: `GET /api/quizzes/:id/start` signs the moment, and the
    play has to end up to 2 hours after that and to arrive within 7 days. Any other play counts on the day that it arrives.
    Whoever starts a quiz on a day can still finish it later and say that it was then, but a day with no start cannot be made up.
- **Newer quiz types**: `quizzes.type` has a `CHECK` with two values, and SQLite changes a `CHECK` only by making the table
  again. A newer type is in `quizzes.game`, with the old type that counts points like it in `type`. `readQuiz()` in
  `apps/api/src/db/client.ts` puts them together, so everything above the database sees one `type`.
- **Quizzes for friends** (`apps/api/src/routes/friends.ts`): rows of `quizzes` with `audience = 'friends'` and a random code as the
  slug. What serves everybody asks for `audience IS NULL`, so a new query over `quizzes` needs that too. The answers are in
  `friend_plays`, with a nickname and a hash of a random code that the browser keeps. The daily cron deletes them after 90 days.
- **Challenge of the day** (`apps/api/src/routes/daily.ts`): the first request of a day writes the quiz of that day in
  `daily_quizzes`. `quiz_results.daily` has the day that a play was the challenge of, and the insert itself decides if it is the first,
  so two plays at once cannot both pay twice. The home page draws its card in the browser: its HTML does not change with the day.
- **Counts of a quiz** (`quiz_counts`): where plays stop, what they get and what they choose, with nobody's name.
- **Write limits**: `writeLimit()` in `apps/api/src/lib/write-limit.ts` caps plays, images, quizzes, comments, reports and likes, by profile, or by connection for a visitor. Past the cap the route answers 429 with `Retry-After` and a message the screen can show. The counts are in D1 (`write_limits`) because the Workers rate limit binding has no hour or day window and counts per location. If the count fails, the write goes through.
- **Secrets**: `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` never reach the browser. They are Worker secrets (`wrangler secret put`, `.dev.vars` locally), read through `secret()` in `apps/api/src/lib/env.ts`, which strips the BOM Cloudflare prepends.

### Cloudflare D1 (Database)

- **Database**: `funsona-db`, binding `DB`. Prepared statements in `apps/api/src/db/client.ts`, no ORM.
- **No row-level security**: the ownership check in each API route is the only guard on a write.
- **XP, levels, streaks, leaderboard, achievements**: written by the API in `insertQuizResult` and `checkUserAchievements`, ported from the Postgres triggers of the earlier stack. Only the first play of each quiz earns XP. A place in a ranking is the position in the list: of two people with the same XP, the one who got there first is in front (`apps/api/src/db/ranking.ts`). Streaks and the weekly and monthly rankings follow Brasília's calendar (`packages/shared/src/brazil-day.ts`).
- **Migrations**: `apps/api/src/db/migrations/`, applied with `wrangler d1 migrations apply funsona-db`. They are not idempotent.

### Cloudflare KV (Cache)

- **Used for**: the Clerk user id → `profiles.id` mapping, for an hour (`FUNSONA_CACHE`), dropped when the account is deleted.
- **Do not use for**: user sessions, relational data, anything needing strong consistency.

### Cloudflare R2 (Images)

- **Buckets**: `funsona-quiz-images` (`QUIZ_IMAGES`) and `funsona-profile-media` (`PROFILE_MEDIA`), written and served by the API (`apps/api/src/routes/media.ts`, `/media/<bucket>/<key>`).

### Stripe (Payments)

- **Off sale since 2026-12-22**: `PREMIUM_SALES` in `apps/api/wrangler.toml` is `off`, so `/api/stripe/checkout` answers 503 before it reaches Stripe, and `/premium` says it is not for sale. The webhook keeps working for whoever already paid. Before turning it on, what the page promises has to exist and a subscriber has to be able to cancel from the site.
- **Checkout Sessions**: created in the Worker. Redirects to Stripe hosted checkout. A person has one Stripe customer (`profiles.stripe_customer_id`) and one open session at a time, and whoever has a subscription that did not end is refused.
- **Names at Stripe**: the account serves other businesses of the owner, so the code says FunSona by itself: `branding_settings` on each payment page and a statement descriptor on the product `funsona_premium` (`apps/api/src/lib/subscriptions.ts`). Receipts and Stripe's own e-mails use the name of the account.
- **Webhooks**: the `/api/stripe/webhook` endpoint on the Worker, signature verified by the Stripe SDK. On Workers that check has to be `constructEventAsync`: the synchronous `constructEvent` throws there. Stripe repeats events and does not keep their order, so an event only says which subscription to look at: the API asks Stripe for it and stores the answer in `subscriptions`. The endpoint in Stripe has to send at least three: `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`. It also sends `customer.subscription.created`, `invoice.paid` and `invoice.payment_failed`, which only make the API look again. `customer.updated` is also handled: a card changed on a page of Stripe may stay on the customer, and the API takes the newest one to the subscription and charges on it what is open. The account also serves another business of the owner: an event about a subscription of no profile is answered 200, stored nowhere, and changes nothing at Stripe.
- **Who is Premium**: whoever has a subscription in `subscriptions` that is `active` or `trialing`. `profiles.is_premium` is a copy that `saveSubscription()` works out, and nothing else writes it.
- **Premium gates**: in the API, never only on the page. `PUT /users/me/outfit` refuses a Premium item, `/quizzes/:id/numbers`
  answers 403, and a quiz keeps its own place and colour only from a Premium author. When a subscription ends nothing is
  deleted: `shownOutfit()` and `serializeQuizWithAuthor()` stop showing it, and it is back if the person subscribes again.

## Conventions

- **API responses**: always `{ success: boolean, data?: T, error?: string, meta?: object }`.
- **Database tables**: snake_case, and the API returns rows with the same snake_case keys.
- **File naming**: React components: PascalCase. Utilities: camelCase. Constants: UPPER_SNAKE_CASE.
- **Error handling**: never expose stack traces or secrets to the client. Log in the Worker, return a generic message to the client.
