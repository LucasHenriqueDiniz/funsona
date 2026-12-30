import { afterAll, beforeAll, beforeEach, inject } from "vitest";
import { getPlatformProxy, type PlatformProxy } from "wrangler";
import { app, type Env } from "../index.js";
import { fakeClerk } from "./clerk.js";

declare module "vitest" {
  export interface ProvidedContext {
    migrations: string[];
  }
}

export type TestUser = { id: string; token: string };

type RequestOptions = {
  method?: string;
  /** Who is signed in. Nobody by default. */
  as?: TestUser;
  /** Sent as JSON. For a broken or a multipart body, use `body`. */
  json?: unknown;
  body?: BodyInit;
  headers?: Record<string, string>;
};

/** The secrets as they were typed. `api.env` has them as Cloudflare hands them over: see lib/env.ts. */
export const SECRETS = {
  CLERK_PUBLISHABLE_KEY: "pk_test_ZXhhbXBsZS5jbGVyay5hY2NvdW50cy5kZXYk",
  CLERK_SECRET_KEY: "sk_test_fake",
  CLERK_WEBHOOK_SECRET: "whsec_dGVzdA==",
  STRIPE_SECRET_KEY: "sk_test_fake",
  STRIPE_WEBHOOK_SECRET: "whsec_dGVzdA==",
};

/** With the invisible character that Cloudflare puts in front, so a route that reads one without `secret()` fails here too. */
const asCloudflareHandsThem = Object.fromEntries(Object.entries(SECRETS).map(([key, value]) => [key, `\uFEFF${value}`])) as typeof SECRETS;

/** A valid body for POST /api/quizzes. */
export function quizBody({ type = "TRIVIA", questions = 5 }: { type?: "TRIVIA" | "PERSONALITY"; questions?: number } = {}) {
  return {
    title: "Que café é você?",
    description: null,
    cover_url: null,
    type,
    status: "PUBLISHED",
    others_work: false,
    content: {
      questions: Array.from({ length: questions }, (_, i) => ({
        id: `q${i}`,
        text: `Pergunta ${i}`,
        options:
          type === "TRIVIA"
            ? [
                { id: "a", text: "Sim", is_correct: true },
                { id: "b", text: "Não" },
              ]
            : [
                { id: "a", text: "Sim", outcome_key: "expresso" },
                { id: "b", text: "Não", outcome_key: "coado" },
              ],
      })),
      ...(type === "PERSONALITY"
        ? {
            outcomes: [
              { key: "expresso", title: "Expresso", description: "Curto e forte." },
              { key: "coado", title: "Coado", description: "Sem pressa." },
            ],
          }
        : {}),
    },
  };
}

/** The whole API over a local D1, KV and R2 (Miniflare), with the migrations applied. Call it once at the top
 *  of a test file: every test starts with an empty database, plus the achievements the migrations seed.
 *
 *  The routes run in Node, not in workerd, so a test here does not prove that a Node API exists on Workers. */
export function useTestApi() {
  let proxy: PlatformProxy<Env["Bindings"]>;
  let env: Env["Bindings"];
  let wipe: string[];

  beforeAll(async () => {
    proxy = await getPlatformProxy<Env["Bindings"]>({ persist: false });
    env = { ...proxy.env, ...asCloudflareHandsThem, ENVIRONMENT: "test" };
    await env.DB.batch(inject("migrations").map((sql) => env.DB.prepare(sql)));

    const { results } = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name != 'achievements'"
    ).all<{ name: string }>();
    wipe = ["PRAGMA defer_foreign_keys = on", ...results.map(({ name }) => `DELETE FROM ${name}`)];
  });

  beforeEach(async () => {
    await env.DB.batch(wipe.map((sql) => env.DB.prepare(sql)));
  });

  afterAll(() => proxy.dispose());

  return {
    get env() {
      return env;
    },

    async request(path: string, { method = "GET", as, json, body, headers = {} }: RequestOptions = {}) {
      const background: Promise<unknown>[] = [];
      const response = await app.request(
        path,
        {
          method,
          headers: {
            ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
            ...(as ? { Authorization: `Bearer ${as.token}` } : {}),
            ...headers,
          },
          body: json !== undefined ? JSON.stringify(json) : body,
        },
        env,
        { waitUntil: (promise) => void background.push(promise), passThroughOnException: () => {}, props: {} }
      );
      await Promise.all(background);
      return response;
    },

    async createUser(): Promise<TestUser> {
      const id = crypto.randomUUID();
      const token = `user_${id}`;
      await env.DB.prepare("INSERT INTO profiles (id, clerk_user_id, handle, display_name) VALUES (?, ?, ?, ?)")
        .bind(id, token, id.slice(0, 8), "Test User")
        .run();
      fakeClerk.add(token);
      return { id, token };
    },

    /** A published quiz, written straight to the database. */
    async createQuiz(author: TestUser, options?: Parameters<typeof quizBody>[0]) {
      const id = crypto.randomUUID();
      // It ends in a letter: the API cuts a dash and ten or more digits from the end of an address, and a uuid may end like that.
      const slug = `quiz-${id}-x`;
      const quiz = quizBody(options);
      await env.DB.prepare("INSERT INTO quizzes (id, slug, title, type, status, content, others_work, author_id) VALUES (?, ?, ?, ?, ?, ?, 0, ?)")
        .bind(id, slug, quiz.title, quiz.type, quiz.status, JSON.stringify(quiz.content), author.id)
        .run();
      return { id, slug };
    },
  };
}
