import { Hono } from "hono";
import type Stripe from "stripe";
import type { Env } from "../index.js";
import { authMiddleware, requireAuth, currentUserId } from "../middleware/auth.js";
import { secret, premiumOnSale } from "../lib/env.js";
import { getStripe, ifAtStripe, openSubscriptions, syncSubscription } from "../lib/subscriptions.js";
import { getProfileById, stripeCustomersOf, updateProfile } from "../db/client.js";

const stripeApp = new Hono<Env>();

function getErrorMessage(err: unknown) {
  if (err instanceof Error) return err.message;
  return "Unknown error";
}

/** Requests for the same thing at about the same time get one answer from Stripe. It repeats that answer for a day, an
 *  error too, so the key only lasts a few minutes. */
const onceKey = (thing: string) => `${thing}:${Math.floor(Date.now() / 300_000)}`;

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

  const profile = await getProfileById(c.env, userId);
  if (!profile) return c.json({ success: false, error: "Profile not found" }, 404);

  const alreadySubscribed = () => c.json({ success: false, error: "Você já tem uma assinatura do FunSona Premium." }, 400);
  if (profile.is_premium) return alreadySubscribed();

  const stripe = getStripe(c.env);
  const baseUrl = c.env.ENVIRONMENT === "production"
    ? "https://funsona.com"
    : "http://localhost:4321";

  try {
    const customer = await customerOf(c.env, stripe, profile);

    // One checkout at a time, or two open tabs become two subscriptions. The session is read before the
    // subscriptions: if it was just paid, the subscription it created is already on the list.
    const { data: [last] } = await stripe.checkout.sessions.list({ customer, limit: 1 });
    if (last?.status === "open") return c.json({ success: true, data: { url: last.url } });
    for (const one of new Set([customer, ...(await stripeCustomersOf(c.env, userId))])) {
      if ((await openSubscriptions(stripe, one)).length > 0) return alreadySubscribed();
    }

    const session = await stripe.checkout.sessions.create({
      customer,
      line_items: [
        {
          price_data: {
            currency: "brl",
            product_data: {
              name: "FunSona Premium",
              description: "Badge premium no perfil",
            },
            unit_amount: 1990, // R$ 19,90
            recurring: { interval: "month" },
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
      metadata: { user_id: userId },
    }, {
      // Two requests that saw the same last session get the same new one.
      idempotencyKey: onceKey(`checkout:${customer}:${last?.id ?? "first"}`),
    });

    return c.json({ success: true, data: { url: session.url } });
  } catch (err: unknown) {
    return c.json({ success: false, error: getErrorMessage(err) }, 500);
  }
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

  const subscriptionId = subscriptionIdOf(event);
  if (!subscriptionId) return c.json({ success: true });

  try {
    if (!(await syncSubscription(c.env, stripe, subscriptionId))) {
      console.warn("stripe webhook: no such subscription, or it is of no profile here", { eventType: event.type, eventId: event.id });
    }
  } catch (err) {
    // Stripe sends the event again when it gets a 5xx.
    console.error("stripe webhook sync failed", { eventType: event.type, eventId: event.id, error: getErrorMessage(err) });
    return c.json({ success: false, error: "Failed to update the subscription" }, 500);
  }

  return c.json({ success: true });
});

export { stripeApp };
