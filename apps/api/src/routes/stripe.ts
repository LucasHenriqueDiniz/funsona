import { Hono } from "hono";
import type Stripe from "stripe";
import { z } from "zod";
import { PLANS } from "@funsona/shared";
import type { Env } from "../index.js";
import { authMiddleware, requireAuth, currentUserId } from "../middleware/auth.js";
import { secret, premiumOnSale } from "../lib/env.js";
import {
  cancelAtPeriodEnd,
  cancelNow,
  cancelWithRefund,
  currentSubscription,
  customersOf,
  getStripe,
  ifAtStripe,
  isRefused,
  onceKey,
  openSubscriptions,
  subscriptionState,
  syncSubscription,
  useNewCard,
} from "../lib/subscriptions.js";
import { getProfileById, openSubscriptionsOf, updateProfile } from "../db/client.js";

const stripeApp = new Hono<Env>();

const CheckoutSchema = z.object({ plan: z.enum(["month", "year"]) });

const siteOf = (env: Env["Bindings"]) => (env.ENVIRONMENT === "production" ? "https://funsona.com" : "http://localhost:4321");

function getErrorMessage(err: unknown) {
  if (err instanceof Error) return err.message;
  return "Unknown error";
}

/** The person's one Stripe customer, created the first time they open the checkout. */
async function customerOf(env: Env["Bindings"], stripe: Stripe, profile: NonNullable<Awaited<ReturnType<typeof getProfileById>>>) {
  const known = profile.stripe_customer_id && (await ifAtStripe(stripe.customers.retrieve(profile.stripe_customer_id)));
  if (known && !known.deleted) return known.id;
  const customer = await stripe.customers.create(
    { email: profile.email ?? undefined, metadata: { user_id: profile.id } },
    // Two tabs at once get the same customer.
    { idempotencyKey: onceKey(`customer:${profile.id}`) }
  );
  await updateProfile(env, profile.id, { stripe_customer_id: customer.id });
  return customer.id;
}

/** The subscription an event is about, or null when it is about none. */
function subscriptionIdOf(event: Stripe.Event): string | null {
  if (event.type.startsWith("customer.subscription.")) return (event.data.object as Stripe.Subscription).id;
  if (!event.type.startsWith("checkout.session.") && !event.type.startsWith("invoice.")) return null;
  // The version of the event is the one set on the endpoint in Stripe, not the SDK's. From 2025-03-31 on, an
  // invoice names its subscription under `parent`.
  const { subscription, parent } = event.data.object as {
    subscription?: string | { id: string } | null;
    parent?: { subscription_details?: { subscription?: string | { id: string } } | null } | null;
  };
  const found = subscription ?? parent?.subscription_details?.subscription ?? null;
  return typeof found === "string" ? found : (found?.id ?? null);
}

/** The subscriptions that an event may have changed. */
async function subscriptionsOf(env: Env["Bindings"], stripe: Stripe, event: Stripe.Event): Promise<string[]> {
  // The other business of the Stripe account has customers too, and theirs are in no table here.
  if (event.type === "customer.updated") return openSubscriptionsOf(env, event.data.object.id);
  const id = subscriptionIdOf(event) ?? (event.type === "checkout.session.completed" ? (await useNewCard(env, stripe, event.data.object))?.id : null);
  return id ? [id] : [];
}

// Off sale, this answers before it looks at who is asking and before it reaches
// Stripe. The webhook below is not gated: it still serves whoever already paid.
stripeApp.use("/checkout", async (c, next) => {
  if (!premiumOnSale(c.env)) {
    return c.json({ success: false, error: "O FunSona Premium não está à venda no momento." }, 503);
  }
  await next();
});

// Create checkout session
stripeApp.post("/checkout", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);
  const parsed = CheckoutSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const { plan } = parsed.data;

  const profile = await getProfileById(c.env, userId);
  if (!profile) return c.json({ success: false, error: "Profile not found" }, 404);

  const alreadySubscribed = () => c.json({ success: false, error: "Você já tem uma assinatura do FunSona Premium." }, 400);
  if (profile.is_premium) return alreadySubscribed();

  const stripe = getStripe(c.env);
  const baseUrl = siteOf(c.env);

  try {
    const customer = await customerOf(c.env, stripe, profile);

    // One checkout at a time, or two open tabs become two subscriptions. The session is read before the
    // subscriptions: if it was just paid, the subscription it created is already on the list.
    const { data: [last] } = await stripe.checkout.sessions.list({ customer, limit: 1 });
    if (last?.status === "open") {
      if (last.metadata?.plan === plan) return c.json({ success: true, data: { url: last.url } });
      await stripe.checkout.sessions.expire(last.id);
    }
    for (const one of await customersOf(c.env, stripe, userId)) {
      const open = await openSubscriptions(stripe, one);
      if (open.some(isRefused)) return c.json({ success: false, error: "O cartão da sua assinatura foi recusado. Troque o cartão em Configurações, e o Premium volta." }, 400);
      if (open.length > 0) return alreadySubscribed();
    }

    const session = await stripe.checkout.sessions.create({
      customer,
      line_items: [
        {
          price_data: {
            currency: "brl",
            product_data: {
              name: "FunSona Premium",
              description: "Banner, moldura, nome e comentários com estilo, e mais controle sobre os seus quizzes",
            },
            unit_amount: PLANS[plan].cents,
            recurring: { interval: PLANS[plan].interval },
          },
          quantity: 1,
        },
      ],
      mode: "subscription",
      subscription_data: {
        metadata: { user_id: userId },
      },
      success_url: `${baseUrl}/profile/me?premium=success`,
      cancel_url: `${baseUrl}/profile/me?premium=cancel`,
      metadata: { user_id: userId, plan },
    }, {
      // Two requests that saw the same last session get the same new one. If each asks for a plan, Stripe refuses the
      // second: a key goes with one body.
      idempotencyKey: onceKey(`checkout:${customer}:${last?.id ?? "first"}`),
    });

    return c.json({ success: true, data: { url: session.url } });
  } catch (err: unknown) {
    if ((err as { type?: string }).type === "StripeIdempotencyError") {
      return c.json({ success: false, error: "O pagamento já está abrindo em outra aba. Feche a outra e tente de novo." }, 409);
    }
    console.error("stripe checkout failed", { userId, plan, error: getErrorMessage(err) });
    return c.json({ success: false, error: "Não deu para abrir o pagamento agora. Tente de novo em alguns minutos." }, 500);
  }
});

// The subscription of who asks: how it is, and the way out. Open with Premium off sale too, for whoever already pays.
stripeApp.get("/subscription", authMiddleware, requireAuth, async (c) => {
  const stripe = getStripe(c.env);
  const found = await currentSubscription(c.env, stripe, currentUserId(c));
  return c.json({ success: true, data: found && subscriptionState(found) });
});

const CancelSchema = z.object({ refund: z.boolean().default(false) });
stripeApp.post("/cancel", authMiddleware, requireAuth, async (c) => {
  const parsed = CancelSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const stripe = getStripe(c.env);
  const found = await currentSubscription(c.env, stripe, currentUserId(c));
  if (!found) return c.json({ success: false, error: "Você não tem uma assinatura ativa." }, 404);

  if (parsed.data.refund) {
    if (!subscriptionState(found).refund_until) return c.json({ success: false, error: "O prazo de 7 dias para receber o dinheiro de volta já passou." }, 409);
    await cancelWithRefund(stripe, found);
    await syncSubscription(c.env, stripe, found.id);
    return c.json({ success: true, data: null });
  }
  // Nobody paid for the time that is running, so there is no end to wait for. Left open, Stripe would go on charging.
  if (isRefused(found)) {
    await cancelNow(stripe, found);
    await syncSubscription(c.env, stripe, found.id);
    return c.json({ success: true, data: null });
  }
  const changed = await cancelAtPeriodEnd(stripe, found, true);
  await syncSubscription(c.env, stripe, found.id);
  return c.json({ success: true, data: subscriptionState(changed) });
});

/** Changes one's mind before the paid time ends. */
stripeApp.post("/resume", authMiddleware, requireAuth, async (c) => {
  const stripe = getStripe(c.env);
  const found = await currentSubscription(c.env, stripe, currentUserId(c));
  if (!found) return c.json({ success: false, error: "Você não tem uma assinatura para continuar." }, 404);
  const changed = await cancelAtPeriodEnd(stripe, found, false);
  await syncSubscription(c.env, stripe, found.id);
  return c.json({ success: true, data: subscriptionState(changed) });
});

// Changing the card: a Stripe page that charges nothing and keeps the new card. Open with Premium off sale too.
stripeApp.post("/card", authMiddleware, requireAuth, async (c) => {
  const stripe = getStripe(c.env);
  const found = await currentSubscription(c.env, stripe, currentUserId(c));
  if (!found) return c.json({ success: false, error: "Você não tem uma assinatura ativa." }, 404);
  const settings = `${siteOf(c.env)}/settings`;
  const session = await stripe.checkout.sessions.create({
    mode: "setup",
    customer: typeof found.customer === "string" ? found.customer : found.customer.id,
    payment_method_types: ["card"],
    metadata: { subscription_id: found.id },
    success_url: `${settings}?card={CHECKOUT_SESSION_ID}#assinatura`,
    cancel_url: `${settings}#assinatura`,
  });
  return c.json({ success: true, data: { url: session.url } });
});

const CardSchema = z.object({ session: z.string().regex(/^cs_\w+$/) });
/** The person is back from that page. The webhook does the same, for who closes the tab before. */
stripeApp.post("/card/done", authMiddleware, requireAuth, async (c) => {
  const parsed = CardSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const stripe = getStripe(c.env);
  const session = await ifAtStripe(stripe.checkout.sessions.retrieve(parsed.data.session));
  const found = await currentSubscription(c.env, stripe, currentUserId(c));
  if (!found || session?.metadata?.subscription_id !== found.id) return c.json({ success: false, error: "Você não tem uma assinatura ativa." }, 404);

  const used = await useNewCard(c.env, stripe, session);
  if (!used) return c.json({ success: false, error: "O cartão não foi trocado. Tente de novo." }, 409);
  await syncSubscription(c.env, stripe, found.id);
  const state = subscriptionState(await stripe.subscriptions.retrieve(found.id));
  return c.json({ success: true, data: { ...state, confirm: state.refused ? used.confirm : null } });
});

// Webhook handler
stripeApp.post("/webhook", async (c) => {
  const stripe = getStripe(c.env);
  const signature = c.req.header("stripe-signature");
  const rawBody = await c.req.raw.text();

  if (!signature) {
    return c.json({ success: false, error: "Missing signature" }, 400);
  }

  let event;
  try {
    // Async on purpose. On Workers the SDK checks the signature with Web Crypto, which has no synchronous
    // API, so constructEvent() throws before it reads the signature and every event was answered 400.
    event = await stripe.webhooks.constructEventAsync(rawBody, signature, secret(c.env, "STRIPE_WEBHOOK_SECRET"));
  } catch (err: unknown) {
    return c.json({ success: false, error: `Webhook error: ${getErrorMessage(err)}` }, 400);
  }

  try {
    for (const id of await subscriptionsOf(c.env, stripe, event)) {
      if (!(await syncSubscription(c.env, stripe, id))) {
        console.warn("stripe webhook: no such subscription, or it is of no profile here", { eventType: event.type, eventId: event.id });
      }
    }
  } catch (err) {
    // Stripe sends the event again when it gets a 5xx.
    console.error("stripe webhook sync failed", { eventType: event.type, eventId: event.id, error: getErrorMessage(err) });
    return c.json({ success: false, error: "Failed to update the subscription" }, 500);
  }

  return c.json({ success: true });
});

export { stripeApp };
