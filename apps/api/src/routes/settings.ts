import { Hono } from "hono";
import type { Env } from "../index.js";
import { premiumOnSale, secret } from "../lib/env.js";

const settingsApp = new Hono<Env>();

// Public settings (no auth required)
settingsApp.get("/public", (c) => {
  return c.json({
    success: true,
    data: {
      stripe_enabled: premiumOnSale(c.env) && Boolean(secret(c.env, "STRIPE_SECRET_KEY")),
    },
  });
});

export { settingsApp };
