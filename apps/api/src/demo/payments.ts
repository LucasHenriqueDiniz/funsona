import { Hono } from "hono";
import { z } from "zod";
import { PLANS, REFUND_DAYS, type Plan, type SubscriptionState } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb, newId, nowIso, saveSubscription } from "../db/client.js";
import { authMiddleware, currentUserId, requireAuth } from "../middleware/auth.js";

// Paying, in the demonstration: the same answers as routes/stripe.ts, and no money. Stripe is never called.

const payments = new Hono<Env>();
payments.use(authMiddleware, requireAuth);

type Row = { id: string; customer_id: string; status: string; current_period_end: string; canceled_at: string | null; created_at: string };
const current = (env: Env["Bindings"], userId: string) =>
  getDb(env).prepare("SELECT * FROM subscriptions WHERE profile_id = ? AND status IN ('active', 'past_due') ORDER BY created_at DESC LIMIT 1").bind(userId).first<Row>();

/** The plan is written in the id: 'demo_year_...'. */
const planOf = ({ id }: Row): Plan => (id.startsWith("demo_year") ? "year" : "month");
function stateOf(row: Row): SubscriptionState {
  const plan = planOf(row);
  const refund = Date.parse(row.created_at) + REFUND_DAYS * 864e5;
  return {
    plan,
    amount: PLANS[plan].cents,
    renews_at: row.current_period_end,
    ends_at: row.canceled_at && row.current_period_end,
    refund_until: refund > Date.now() ? new Date(refund).toISOString() : null,
    refused: row.status === "past_due",
  };
}
const save = (env: Env["Bindings"], userId: string, row: Row) => saveSubscription(env, { ...row, profile_id: userId, synced_at: nowIso() });

const PlanSchema = z.object({ plan: z.enum(["month", "year"]) });
payments.post("/checkout", async (c) => {
  const parsed = PlanSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  if (await current(c.env, currentUserId(c))) return c.json({ success: false, error: "Você já tem uma assinatura do FunSona Premium." }, 400);
  return c.json({ success: true, data: { url: `/demo/pagamento?plano=${parsed.data.plan}` } });
});

/** What Stripe's own page does when the card goes through. */
payments.post("/pay", async (c) => {
  const parsed = PlanSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const userId = currentUserId(c);
  if (!(await current(c.env, userId))) {
    const { plan } = parsed.data;
    const end = new Date();
    end.setUTCMonth(end.getUTCMonth() + (plan === "year" ? 12 : 1));
    await save(c.env, userId, { id: `demo_${plan}_${newId()}`, customer_id: "demo", status: "active", current_period_end: end.toISOString(), canceled_at: null, created_at: nowIso() });
  }
  return c.json({ success: true, data: { url: "/profile/me?premium=success" } });
});

payments.get("/subscription", async (c) => {
  const found = await current(c.env, currentUserId(c));
  return c.json({ success: true, data: found && stateOf(found) });
});

payments.post("/cancel", async (c) => {
  const { refund } = (await c.req.json().catch(() => ({}))) as { refund?: boolean };
  const userId = currentUserId(c);
  const found = await current(c.env, userId);
  if (!found) return c.json({ success: false, error: "Você não tem uma assinatura ativa." }, 404);
  if (refund && !stateOf(found).refund_until) return c.json({ success: false, error: "O prazo de 7 dias para receber o dinheiro de volta já passou." }, 409);
  const over = refund || found.status === "past_due";
  const changed = { ...found, canceled_at: nowIso(), status: over ? "canceled" : found.status };
  await save(c.env, userId, changed);
  return c.json({ success: true, data: over ? null : stateOf(changed) });
});

payments.post("/resume", async (c) => {
  const userId = currentUserId(c);
  const found = await current(c.env, userId);
  if (!found) return c.json({ success: false, error: "Você não tem uma assinatura para continuar." }, 404);
  const changed = { ...found, canceled_at: null };
  await save(c.env, userId, changed);
  return c.json({ success: true, data: stateOf(changed) });
});

payments.post("/card", (c) => c.json({ success: true, data: { url: "/demo/pagamento?cartao=1" } }));
payments.post("/card/done", async (c) => {
  const { session } = (await c.req.json().catch(() => ({}))) as { session?: string };
  const userId = currentUserId(c);
  const found = await current(c.env, userId);
  if (!found) return c.json({ success: false, error: "Você não tem uma assinatura ativa." }, 404);
  const changed = session === "cs_demo_good" ? { ...found, status: "active" } : found;
  await save(c.env, userId, changed);
  return c.json({ success: true, data: stateOf(changed) });
});

export { payments };
