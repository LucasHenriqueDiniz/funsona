import { Hono, type Context } from "hono";
import { z } from "zod";
import { ModerationSchema } from "@funsona/shared";
import type { Env } from "../index.js";
import {
  createModerationKey,
  listMessages,
  listModerationKeys,
  markMessageHandled,
  moderate,
  moderationLog,
  moderationQueue,
  moderationTarget,
  revokeModerationKey,
  undoModeration,
  type Moderator,
} from "../db/moderation.js";
import { requireAdmin } from "../middleware/admin.js";
import { authMiddleware, currentUserId } from "../middleware/auth.js";
import { currentKeyId, requireModerationKey } from "../middleware/moderation-key.js";

const moderationApp = new Hono<Env>();

/** The same decision for an admin and for an agent. An agent does not take down a quiz of the catalogue, because those are the
 *  pages that Google sends people to, and does not bring back one that came down for the owner of the rights. */
async function decide(c: Context<Env>, who: Moderator) {
  const parsed = ModerationSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" }, 400);
  const { action, target_type: type, target_id: id, report_ids: reportIds, note } = parsed.data;

  const target = await moderationTarget(c.env, type, id);
  // The reports of something that is gone can still be dismissed.
  if (!target && action !== "dismiss") return c.json({ success: false, error: "Not found" }, 404);
  if ("keyId" in who && target?.adminOnly && action !== "dismiss") {
    return c.json({ success: false, error: "Only an admin hides or restores this quiz", code: "admin_only" }, 403);
  }
  const actionId = await moderate(c.env, who, target ?? { state: "public", adminOnly: false }, { action, type, id, note, reportIds });
  return c.json({ success: true, data: { action_id: actionId } });
}

async function undo(c: Context<Env>, id: string, keyId?: string) {
  const outcome = await undoModeration(c.env, id, keyId);
  if (outcome === "missing") return c.json({ success: false, error: "Not found" }, 404);
  if (outcome === "already") return c.json({ success: false, error: "Already undone" }, 409);
  if (outcome === "later") return c.json({ success: false, error: "Something was decided about this content after that. Undo the later one first", code: "later" }, 409);
  return c.json({ success: true });
}

// ─── The agent ──────────────────────────────────────────────────────────────
// Reads the queue, dismisses, hides, restores and undoes what it did. Nothing here deletes, names a person, shows an e-mail or
// reaches an account. The guide for whoever writes one is docs/architecture/moderation-agent.md.

const agentApp = new Hono<Env>();
agentApp.use("*", requireModerationKey);
agentApp.get("/queue", async (c) => c.json({ success: true, data: await moderationQueue(c.env, 50, "agent") }));
agentApp.get("/actions", async (c) => c.json({ success: true, data: await moderationLog(c.env, 100, currentKeyId(c)) }));
agentApp.post("/actions", (c) => decide(c, { keyId: currentKeyId(c) }));
agentApp.post("/actions/:id/undo", (c) => undo(c, c.req.param("id"), currentKeyId(c)));
moderationApp.route("/agent", agentApp);

// ─── The admin ──────────────────────────────────────────────────────────────

const adminApp = new Hono<Env>();
adminApp.use("*", authMiddleware, requireAdmin);
adminApp.get("/queue", async (c) => c.json({ success: true, data: await moderationQueue(c.env, 100, "admin") }));
adminApp.get("/actions", async (c) => c.json({ success: true, data: await moderationLog(c.env, 50) }));
adminApp.post("/actions", (c) => decide(c, { adminId: currentUserId(c) }));
adminApp.post("/actions/:id/undo", (c) => undo(c, c.req.param("id")));

adminApp.get("/messages", async (c) => c.json({ success: true, data: await listMessages(c.env, 100) }));
adminApp.post("/messages/:id/handled", async (c) =>
  (await markMessageHandled(c.env, c.req.param("id"))) ? c.json({ success: true }) : c.json({ success: false, error: "Not found" }, 404)
);

const KeySchema = z.object({ name: z.string().trim().min(1).max(60) });
adminApp.get("/keys", async (c) => c.json({ success: true, data: await listModerationKeys(c.env) }));
adminApp.post("/keys", async (c) => {
  const parsed = KeySchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  c.header("Cache-Control", "no-store");
  return c.json({ success: true, data: await createModerationKey(c.env, currentUserId(c), parsed.data.name) }, 201);
});
adminApp.delete("/keys/:id", async (c) =>
  (await revokeModerationKey(c.env, c.req.param("id"))) ? c.json({ success: true }) : c.json({ success: false, error: "Not found" }, 404)
);
moderationApp.route("/", adminApp);

export { moderationApp };
