# FunSona

<img src=".github/quiz.webp" alt="The page of a quiz: Which RPG class matches your personality?, with a button to play it, 10 questions, about 3 minutes" width="100%" />

**[funsona.com](https://funsona.com)** · Quizzes to play, make and share, in Brazilian Portuguese. Which RPG class are you, which city should you live in, are you a werewolf or a vampire. You can play without an account.

With an account you also:

- make your own quizzes, with pictures and results, and publish them
- like and comment
- earn XP, keep a streak with the quiz of the day and climb the weekly ranking

## How it was made

Most people get here from a search, so every public page arrives complete from the server, and only what you interact with runs in the browser.

| Part | With |
| --- | --- |
| Site, in `apps/web` | Astro with React islands and Tailwind CSS, on Cloudflare Pages |
| API, in `apps/api` | Hono on a Cloudflare Worker |
| Data | Cloudflare D1, with images in R2 |
| Accounts | Clerk |
| What both sides share, in `packages/shared` | Zod schemas and types |

## Running it

With the Node version in `.nvmrc` and pnpm:

```bash
pnpm install
pnpm --filter @funsona/api exec wrangler d1 migrations apply funsona-db --local
pnpm dev      # site on http://localhost:4321, API on http://localhost:8787
```

The local database starts empty. Signing in needs Clerk keys of your own: the variables are listed in [`apps/web/.env.example`](apps/web/.env.example) and [`apps/api/.dev.vars.example`](apps/api/.dev.vars.example).

Before a pull request:

```bash
pnpm lint && pnpm typecheck && pnpm test
```

[AGENTS.md](AGENTS.md) has the rules of the code, and [docs](docs/README.md) the decisions behind it.

## License

[MIT](LICENSE)
