# FunSona v2

SEO-first quiz platform in pt-BR, live at funsona.com. Search is the main channel and AdSense the
intended revenue, so what Google can crawl and what a page claims matter more here than features.

## Stack

| | |
|---|---|
| Web (`apps/web`, `@funsona/web`) | Astro 5 SSR + React islands + Tailwind v4, on Cloudflare Pages |
| API (`apps/api`, `@funsona/api`) | Hono on a Cloudflare Worker, `funsona-api`, serving `api.funsona.com` |
| Shared (`packages/shared`, `@funsona/shared`) | Zod schemas and types, imported as TypeScript source |
| Database | Cloudflare D1 `funsona-db`: prepared statements in `apps/api/src/db/client.ts`, no ORM |
| Auth | Clerk. The Worker verifies the session and maps the Clerk user to a local `profiles` row |
| Images | R2, uploaded and served by the API (`apps/api/src/routes/media.ts`, `/media/*`) |
| Cache | KV `FUNSONA_CACHE`, today only the Clerk id → profile id mapping |
| Payments | Stripe |

The project left Supabase for D1, R2 and Clerk in July 2026. What still says Supabase is leftover
(`docs/pitches/supabase-leftovers.md`):

- `supabase/migrations/` is history. The live migrations are in `apps/api/src/db/migrations/`.
- `pnpm release:ready` cannot pass: three of its steps still check Supabase.
- The docs were rewritten against D1, R2 and Clerk on 2026-12-13; the reversed decisions are kept under
  "Superseded" in `docs/research/README.md`. Where a doc disagrees with the code, the code is right.

## Commands

```bash
pnpm install
pnpm dev                              # web on 4321, API on 8787
pnpm --filter @funsona/web dev        # one app
pnpm lint && pnpm typecheck && pnpm test   # what CI runs
pnpm build
pnpm --filter @funsona/api exec wrangler d1 migrations apply funsona-db --local
```

- Tests are vitest, almost all in `apps/api`; `apps/web` has a few for its plain functions. `useTestApi()` in `apps/api/src/test/api.ts` gives a test the whole
  API over an empty local D1, with a signed-in user when it needs one.
- `pnpm --filter` with no match exits 0, so a wrong package name looks like success.
- **A push to `main` deploys both apps to production** (`docs/architecture/deploy.md`). There is no
  separate deploy step.
- `.claude/launch.json` has the dev servers, including the web app against the production API
  (`web-prod-api`) and against a local copy of the production database (`api-prod-copy` plus
  `web-local-api`).
- Environment variables are listed in `apps/web/.env.example` and `apps/api/.dev.vars.example`.

## Rules

- **Public pages render on the server**, with their content in the HTML. React islands are for
  interactivity: play, forms, modals.
- **The web app reaches data only through the API.** Secrets (`CLERK_SECRET_KEY`, `STRIPE_*`) stay on
  the server: never in a `PUBLIC_` variable, never in the repo, which is public.
- **D1 has no row-level security.** The ownership check in the API route is the only guard on a
  write, so every route that changes a user's data needs one.
- **Schema changes are new files in `apps/api/src/db/migrations/`**, applied with `migrations apply`.
  The files are not idempotent, so `d1 execute --file` on them is not safe.
- **Validation schemas and types used by both apps live in `packages/shared/`**, once.
- **No fake data in production**, and no claim on a page that the database does not back. Invented
  play counts and sample quizzes were removed in October 2026.
- **Features from a later version in `docs/roadmap/README.md` need the owner's approval.**
- **Writes to production D1 or R2 do not wait for the owner's go** (decided 2026-12-12). The
  request that needs the write is the go, and this replaces the go that older plans ask for, slice 04
  of the recovery plan included. What protects the data is the `d1-write` skill: backup, dry run,
  write, checks, then a report of what changed and how to undo it. It also says when to stop.
- **Push, open the PR and merge it without asking**, once `pnpm lint`, `pnpm typecheck` and `pnpm test` pass and the PR's
  checks are green (decided 2026-12-12). Here this replaces the `hexagram` rule that merging and pushing
  wait for the owner. It covers the PR of the task at hand: another open PR, or one that names a date or
  a condition, keeps its own terms, and so does the recovery experiment. A merge publishes, so open the
  affected page afterwards and revert if it broke. Never force-push `main`.
- **Everything in the repo is in English**, except product copy.

## Things that have bitten

- **`quizzes.ads_eligible` is one switch for three things:** whether a quiz is indexable, carries ad
  code, and appears in listings and the sitemap. `others_work = 1` narrows it: no ads ever, and no listing or indexing
  while `LISTS_OTHERS_WORK` is false (`packages/shared/src/listing.ts`). It is true since 2026-12-27, when the owner chose readers
  before AdSense, and goes to false before asking AdSense again. Null counts as 1 in a user's quiz and as 0 in the catalogue,
  so a script that hands a quiz to another author changes where it shows.
- **The recovery from the October drop is read on 2027-02-06 at the earliest** (`docs/pitches/recovery-after-10-03.md`), over
  the site as a whole. The two groups of the experiment ended on 2026-12-28, when the last of the 66 old quizzes got another text,
  so no quiz is frozen. The two weeks that it reads are 2027-01-18 to 2027-01-31: do not change every quiz page at once in them.
- **Cloudflare puts a BOM (U+FEFF) in front of the variables it injects.** It has broken Clerk and the
  ad slots. Read API secrets through `secret()` in `apps/api/src/lib/env.ts`; `astro.config.mjs` and
  `middleware.ts` clean the web ones. Tests: `lib/env.test.ts` in the API, whose tests all get their secrets with a BOM, and
  `astro-config.test.ts` and `middleware.test.ts` in the web app.
- **A route that writes checks the owner, the role and the state first.** Twice one did not. An author's edit never brings back
  a quiz that moderation archived and never keeps the approval for ads, and a quiz that is not published takes no result. Tests:
  `edit-quiz`, `moderation`, `results` and `comments.test.ts` in `apps/api/src/routes/`. A new route needs its own.
- **Clerk can ask for a robot check in the middle of a sign-in or a sign-up**, and a form with no place for it stops there. Every
  form of ours goes through `apps/web/src/lib/robot-check.ts` (`robot-check.test.ts`), and the hosts of the check stay in the CSP
  (`middleware.test.ts`). No test opens the forms: after changing one, sign up on the site.
- **Server-side API calls go through the `API` service binding** (`apps/web/src/lib/api-transport.ts`).
  Over the internet, Bot Fight Mode challenged them and every quiz became a 404 for Googlebot.
- **Pages reads the `wrangler.toml` at the repo root**, not `apps/web/wrangler.toml`.
- **Security headers and the CSP are set in `apps/web/src/middleware.ts`.** Cloudflare ignores
  `public/_headers` for routes the Worker handles. A new third-party script needs its host there.
- **The site speaks Portuguese and English, and a quiz speaks one language.** Every page answers under `/en`
  too, from the same file, and lists only the quizzes in English. A quiz keeps `/quiz/<slug>` in both, and in
  English it is another quiz, with the same pictures (`scripts/originals/versions.mjs`). Write a text of the
  interface as `say("em português")`, a list made once as `text("…")`, and its English in `lib/words/en/`:
  `words.test.ts` and the types fail without them. An address of the site goes through `to("/explore")`.
- **Quiz slugs and outcome keys are stable.** A renamed slug loses its Search history; a renamed
  outcome key loses its image.

## Docs

`docs/` is an Obsidian vault; `docs/README.md` has its conventions. `[[wiki-links]]` resolve only in
Obsidian.

| read | for |
|---|---|
| `docs/plans/`, `docs/pitches/` | open work, why it exists, and the next slice |
| `docs/product/README.md`, `docs/roadmap/README.md` | whether a feature is in scope |
| `docs/architecture/` | past decisions, deploys, the production smoke tests |
| `docs/research/`, `docs/postmortem/` | what was already investigated, before investigating it again |

## House style

House rules (architecture, naming, git, docs workflow) live in the `hexagram` Claude Code plugin,
installed per machine, so `.claude/rules/` is absent on purpose. Where the plugin is not installed,
follow the code and the docs around the change, and do not recreate the rules here.

`.githooks/commit-msg` strips AI attribution from commit messages. `pnpm install` points
`core.hooksPath` at it unless that is already set.
