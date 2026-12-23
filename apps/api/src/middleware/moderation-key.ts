import type { Context, MiddlewareHandler } from "hono";
import type { Env } from "../index.js";
import { findModerationKey } from "../db/moderation.js";
import { writeLimit } from "../lib/write-limit.js";

/** Lets an agent in by its key, which opens nothing but the routes under this. */
export const requireModerationKey: MiddlewareHandler<Env> = async (c, next) => {
  const key = c.req.header("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const keyId = await findModerationKey(c.env, key);
  if (!keyId) return c.json({ success: false, error: "Unknown or revoked key", code: "unauthenticated" }, 401);
  if (c.req.method !== "GET") {
    const limited = await writeLimit(c, "agent", keyId);
    if (limited) return limited;
  }
  c.set("keyId", keyId);
  await next();
};

/** The key a handler is guaranteed to have because requireModerationKey ran before it. */
export function currentKeyId(c: Context<Env>): string {
  const keyId = c.get("keyId");
  if (!keyId) throw new Error("currentKeyId() used on a route without requireModerationKey");
  return keyId;
}
