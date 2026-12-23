import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../index.js";
import { authMiddleware } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/admin.js";
import { dismissReports, listUnresolvedReports } from "../db/client.js";

const moderationApp = new Hono<Env>();

const DismissSchema = z.object({
  ids: z.array(z.string()).min(1).max(100),
});

// List unresolved reports (admin only), with the reported content attached
// so the moderator doesn't need a second round trip per report.
moderationApp.get("/reports", authMiddleware, requireAdmin, async (c) => {
  const data = await listUnresolvedReports(c.env, 100);
  return c.json({ success: true, data });
});

// The reports were wrong: close them and leave the content online. By report and not by content, so that one
// the moderator has not seen stays in the queue.
moderationApp.post("/reports/dismiss", authMiddleware, requireAdmin, async (c) => {
  const parsed = DismissSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ success: false, error: "Invalid input" }, 400);
  }
  await dismissReports(c.env, parsed.data.ids);
  return c.json({ success: true });
});

export { moderationApp };
