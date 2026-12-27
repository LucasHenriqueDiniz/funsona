import { Hono } from "hono";
import type { Env } from "../index.js";
import { authMiddleware, requireAuth, currentUserId } from "../middleware/auth.js";
import { getProfileById } from "../db/client.js";
import { getMyPlace, getRanking, rankingGlance, rankingWindow } from "../db/ranking.js";
import { canBuyPremium } from "../lib/env.js";
import { pageNumber } from "../lib/page.js";

const leaderboardApp = new Hono<Env>();

leaderboardApp.get("/", async (c) => {
  const { page = "1", limit = "50" } = c.req.query();
  const window = rankingWindow(c.req.query("window"), "all_time");
  const pageNum = pageNumber(page);
  // `|| default`: parseInt of a non-number is NaN, which D1 refused to bind, so ?limit=abc was a 500.
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));
  const offset = (pageNum - 1) * limitNum;

  const rows = await getRanking(c.env, window, limitNum, offset);

  const normalized = rows.map(({ user_id, xp, player }) => ({
    user_id,
    xp_all_time: window === "all_time" ? xp : 0,
    xp_weekly: window === "weekly" ? xp : 0,
    xp_monthly: window === "monthly" ? xp : 0,
    profiles: player,
  }));

  return c.json({
    success: true,
    data: normalized,
    meta: { page: pageNum, limit: limitNum, total: normalized.length, window },
  });
});

// The ranking as every page shows it: the first ones, and the place of who asks.
leaderboardApp.get("/glance", authMiddleware, async (c) => {
  const userId = c.get("userId");
  const me = userId ? await getProfileById(c.env, userId) : null;
  const glance = await rankingGlance(c.env, me);
  return c.json({ success: true, data: { ...glance, offer: canBuyPremium(c.env) && !me?.is_premium } });
});

leaderboardApp.get("/me", authMiddleware, requireAuth, async (c) => {
  const window = rankingWindow(c.req.query("window"), "weekly");
  const place = await getMyPlace(c.env, currentUserId(c), window);
  return c.json({ success: true, data: place && { rank: place.me.rank, xp: place.me.xp, window, profile: place.me.player } });
});

export { leaderboardApp };
