import type { MiddlewareHandler } from "hono";
import type { Env } from "../index.js";
import { connection } from "../lib/write-limit.js";

/** They are signed, and all of them come from the few addresses of Stripe and of Clerk. */
const WEBHOOKS = new Set(["/api/stripe/webhook", "/api/webhooks/clerk"]);

/** Turns away a flood of writes from one connection before it costs a login check or a trip to the database. What one person may send
 *  is in lib/write-limit.ts, by kind of write and for longer.
 *
 *  A family, a class or the customers of a mobile operator share one address, so the number in wrangler.toml is far above what people
 *  do together. Each Cloudflare location counts on its own, and roughly. */
export const floodGuard: MiddlewareHandler<Env> = async (c, next) => {
  const address = c.req.header("CF-Connecting-IP");
  const reads = ["GET", "HEAD", "OPTIONS"].includes(c.req.method);
  if (reads || !address || !c.env.WRITES || WEBHOOKS.has(c.req.path)) return next();
  // It protects the writes and is not part of them: if it cannot count, people go on.
  const { success } = await c.env.WRITES.limit({ key: connection(address) }).catch((err: unknown) => {
    console.error("[FLOOD]", err instanceof Error ? err.message : err);
    return { success: true };
  });
  if (success) return next();
  c.header("Retry-After", "60");
  return c.json({ success: false, error: "Muitos envios seguidos desta conexão. Tente de novo em 1 minuto." }, 429);
};
