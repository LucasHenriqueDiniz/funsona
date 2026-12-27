import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { prettyJSON } from "hono/pretty-json";

import { authApp } from "./routes/auth.js";
import { quizzesApp } from "./routes/quizzes.js";
import { commentsApp } from "./routes/comments.js";
import { leaderboardApp } from "./routes/leaderboard.js";
import { stripeApp } from "./routes/stripe.js";
import { usersApp } from "./routes/users.js";
import { friendsApp } from "./routes/friends.js";
import { dailyApp } from "./routes/daily.js";
import { settingsApp } from "./routes/settings.js";
import { profilesApp } from "./routes/profiles.js";
import { contactApp } from "./routes/contact.js";
import { rightsApp } from "./routes/rights.js";
import { moderationApp } from "./routes/moderation.js";
import { clerkWebhookApp } from "./routes/webhooks/clerk.js";
import { mediaApp } from "./routes/media.js";
import { deleteExpired } from "./lib/retention.js";
import { reportStripeKey } from "./lib/subscriptions.js";
import { deleteUnusedPictures } from "./lib/user-pictures.js";
import { isAllowedOrigin } from "./lib/origins.js";
import { secret } from "./lib/env.js";
import { floodGuard } from "./middleware/flood.js";
import type { AuthState } from "./middleware/auth.js";

export type Env = {
  Bindings: {
    CLERK_PUBLISHABLE_KEY: string;
    CLERK_SECRET_KEY: string;
    CLERK_WEBHOOK_SECRET: string;
    STRIPE_SECRET_KEY: string;
    STRIPE_WEBHOOK_SECRET: string;
    FUNSONA_CACHE: KVNamespace;
    DB: D1Database;
    QUIZ_IMAGES: R2Bucket;
    PROFILE_MEDIA: R2Bucket;
    /** The Workers rate limit binding of middleware/flood.ts. */
    WRITES?: RateLimit;
    ENVIRONMENT: string;
    /** "on" opens the Premium checkout. Anything else, or nothing, keeps it closed. */
    PREMIUM_SALES?: string;
    /** "on" opens the quizzes that a person makes for friends. Anything else, or nothing, closes them. */
    FRIENDS_MODE?: string;
  };
  Variables: {
    userId?: string;
    session?: Record<string, unknown>;
    authState?: AuthState;
    /** The key of a moderation agent: middleware/moderation-key.ts. */
    keyId?: string;
  };
};

const app = new Hono<Env>();

app.use(logger());

// Headers that tell the browser how to treat what this Worker sends, and block
// nothing it already loads. The site sets its own in apps/web/src/middleware.ts;
// api.funsona.com answered with none.
// - nosniff only goes on a response with a real Content-Type. An R2 object
//   stored without one would come back as application/octet-stream, and
//   nosniff on that can stop the browser from showing it as an image on
//   funsona.com, which loads /media/* cross-origin.
// - Nothing frames the API, so X-Frame-Options can deny it outright.
// - HSTS here matches the apex, which already sends it with includeSubDomains.
// Hono's secureHeaders() is not used because its defaults include
// Cross-Origin-Resource-Policy: same-origin, which would block those images.
app.use(async (c, next) => {
  await next();
  const headers = c.res.headers;
  const type = headers.get("Content-Type") ?? "";
  if (type && !type.startsWith("application/octet-stream")) {
    headers.set("X-Content-Type-Options", "nosniff");
  }
  headers.set("X-Frame-Options", "DENY");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
});

app.use(prettyJSON());
app.use(
  cors({
    // The allowlist lives in lib/origins.ts because Clerk's authorizedParties
    // check in middleware/auth.ts has to agree with it exactly.
    origin: (origin, c) => (isAllowedOrigin(origin, c.env.ENVIRONMENT) ? origin : ""),
    // Authorization is listed explicitly: Hono echoes whatever the preflight
    // asks for when allowHeaders is empty, so Bearer worked only by accident.
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    maxAge: 86400,
    credentials: true,
  })
);

// After CORS, so that the browser can read the refusal.
app.use(floodGuard);

app.use(async (c, next) => {
  const required = ["CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY"] as const;
  for (const key of required) {
    if (!secret(c.env, key)) {
      console.error(`Missing required environment variable: ${key}`);
      return c.json({ success: false, error: "Server configuration error" }, 500);
    }
  }
  await next();
});

app.get("/health", (c) => c.json({ ok: true, env: c.env.ENVIRONMENT }));

// Answers "are the frontend and this worker talking to the same Clerk
// instance?" without exposing a secret — only key prefixes and the Frontend
// API host encoded in the publishable key. A `pk_live_` paired with an
// `sk_test_` rejects every real session and is otherwise invisible.
app.get("/health/auth", (c) => {
  const pk = secret(c.env, "CLERK_PUBLISHABLE_KEY");
  const sk = secret(c.env, "CLERK_SECRET_KEY");
  let frontendApi: string | null = null;
  try {
    // pk_(live|test)_<base64 of "fapi.host$">
    frontendApi = atob(pk.replace(/^pk_(live|test)_/, "")).replace(/\$$/, "") || null;
  } catch {
    frontendApi = null;
  }
  const kind = (key: string) => (key.startsWith("sk_live_") || key.startsWith("pk_live_") ? "live" : key ? "test" : null);
  return c.json({
    ok: true,
    environment: c.env.ENVIRONMENT,
    publishableKeyPrefix: pk.slice(0, 8) || null,
    secretKeyPrefix: sk.slice(0, 8) || null,
    frontendApi,
    instanceKindMatches: !!pk && !!sk && kind(pk) === kind(sk),
  });
});

app.route("/api/auth", authApp);
app.route("/api/quizzes", quizzesApp);
app.route("/api/quizzes/:slug/comments", commentsApp);
app.route("/api/friends", friendsApp);
app.route("/api/daily", dailyApp);
app.route("/api/leaderboard", leaderboardApp);
app.route("/api/users", usersApp);
app.route("/api/profiles", profilesApp);
app.route("/api/settings", settingsApp);
app.route("/api/stripe", stripeApp);
app.route("/api/moderation", moderationApp);
app.route("/api/contact", contactApp);
app.route("/api/rights", rightsApp);
app.route("/api/webhooks/clerk", clerkWebhookApp);
app.route("/media", mediaApp);

app.onError((err, c) => {
  console.error("[ERROR]", err.message, err.stack);
  const message = c.env.ENVIRONMENT === "production" ? "Internal Server Error" : (err.message || "Internal Server Error");
  return c.json({ success: false, error: message }, 500);
});

export { app };

export default {
  fetch: app.fetch,
  /** Once a day: see [triggers] in wrangler.toml. */
  scheduled: (_event, env, ctx) => {
    ctx.waitUntil(deleteExpired(env));
    ctx.waitUntil(deleteUnusedPictures(env));
    ctx.waitUntil(reportStripeKey(env));
  },
} satisfies ExportedHandler<Env["Bindings"]>;
