import { Hono } from "hono";
import type { Env } from "../index.js";
import { canBuyPremium, friendsOn } from "../lib/env.js";

const settingsApp = new Hono<Env>();

// Public settings (no auth required)
settingsApp.get("/public", (c) => {
  return c.json({
    success: true,
    data: {
      stripe_enabled: canBuyPremium(c.env),
      friends_enabled: friendsOn(c.env),
    },
  });
});

export { settingsApp };
