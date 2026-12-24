import Stripe from "stripe";
import { REFUND_DAYS, type SubscriptionState } from "@funsona/shared";
import type { Env } from "../index.js";
import { saveSubscription, stripeCustomersOf } from "../db/client.js";
import { secret } from "./env.js";

export function getStripe(env: Env["Bindings"]) {
  return new Stripe(secret(env, "STRIPE_SECRET_KEY"), {
    apiVersion: "2025-02-24.acacia",
    // What the SDK already uses on Workers. Said here so that the tests, which run in Node, go through it too.
    httpClient: Stripe.createFetchHttpClient(),
  });
}

/** Requests for the same thing at about the same time get one answer from Stripe. It repeats that answer for a day, an
 *  error too, so the key only lasts a few minutes. */
export const onceKey = (thing: string) => `${thing}:${Math.floor(Date.now() / 300_000)}`;

/** Runs a Stripe call about one thing. Returns null when Stripe says that it does not exist. */
export async function ifAtStripe<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (err) {
    if ((err as { code?: string }).code === "resource_missing") return null;
    throw err;
  }
}

// Another business of the owner uses the same Stripe account, with a name and a statement line of its own. FunSona says who
// it is on the product and on the page, and leaves the account alone.
const PRODUCT: Stripe.ProductCreateParams = {
  id: "funsona_premium",
  name: "FunSona Premium",
  description: "Banner, moldura, nome e comentários com estilo, e mais controle sobre os seus quizzes",
  statement_descriptor: "FUNSONA",
};

/** The product that the subscriptions are of, made the first time somebody buys. Changing PRODUCT does not change it at Stripe. */
export async function premiumProduct(stripe: Stripe): Promise<string> {
  const known = await ifAtStripe(stripe.products.retrieve(PRODUCT.id!));
  return (known ?? (await stripe.products.create(PRODUCT, { idempotencyKey: onceKey("product") }))).id;
}

/** Opens a Stripe page that says FunSona. */
export function openPage(stripe: Stripe, page: Stripe.Checkout.SessionCreateParams, options?: Stripe.RequestOptions): Promise<Stripe.Checkout.Session> {
  const { subscription_data } = page;
  return stripe.checkout.sessions.create(
    {
      ...page,
      branding_settings: { display_name: "FunSona" },
      // That version would sell subscriptions in the "flexible" mode, which the version of getStripe() cannot change later.
      ...(subscription_data && { subscription_data: { ...subscription_data, billing_mode: { type: "classic" } } }),
    } as Stripe.Checkout.SessionCreateParams,
    // The first version that takes a name for the page.
    { ...options, apiVersion: "2025-09-30.clover" }
  );
}

const customerIdOf = ({ customer }: Stripe.Subscription) => (typeof customer === "string" ? customer : customer.id);

const isoDate = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toISOString() : null);

/** Asks Stripe how the subscription is now and stores the answer. Webhooks arrive repeated and out of order, so
 *  what one says is never stored: it only says which subscription to look at.
 *  Returns false when the subscription belongs to no profile here, or Stripe does not have it. */
export async function syncSubscription(env: Env["Bindings"], stripe: Stripe, id: string): Promise<boolean> {
  const syncedAt = new Date().toISOString();
  const subscription = await ifAtStripe(stripe.subscriptions.retrieve(id));
  if (!subscription) return false;
  return saveSubscription(env, {
    id: subscription.id,
    customer_id: customerIdOf(subscription),
    profile_id: subscription.metadata.user_id ?? null,
    status: subscription.status,
    current_period_end: isoDate(subscription.current_period_end),
    canceled_at: isoDate(subscription.canceled_at),
    created_at: new Date(subscription.created * 1000).toISOString(),
    synced_at: syncedAt,
  });
}

/** Every Stripe customer a person has been. Asks Stripe too, for who subscribed before this API kept the customer: the
 *  checkout has always written the profile's id on the subscription. */
export async function customersOf(env: Env["Bindings"], stripe: Stripe, profileId: string): Promise<Set<string>> {
  const known = await stripeCustomersOf(env, profileId);
  const { data } = await stripe.subscriptions.search({ query: `metadata['user_id']:'${profileId}'`, limit: 100 });
  return new Set([...known, ...data.map(customerIdOf)]);
}

/** The customer's subscriptions that still charge, or may start to. None when the customer was deleted at Stripe,
 *  which cancels them. */
export async function openSubscriptions(stripe: Stripe, customer: string): Promise<Stripe.Subscription[]> {
  const all = await ifAtStripe(stripe.subscriptions.list({ customer, limit: 100 }).autoPagingToArray({ limit: 1000 }));
  return (all ?? []).filter(({ status }) => status !== "canceled" && status !== "incomplete_expired");
}

/** The subscription a person has now, or null. The checkout keeps it to one. */
export async function currentSubscription(env: Env["Bindings"], stripe: Stripe, profileId: string): Promise<Stripe.Subscription | null> {
  for (const customer of await customersOf(env, stripe, profileId)) {
    // "incomplete" is a first payment that never went through: there is nothing to cancel.
    const paid = (await openSubscriptions(stripe, customer)).find(({ status }) => status !== "incomplete");
    if (paid) return paid;
  }
  return null;
}

/** A renewal that was not paid. Stripe goes on trying the same card until its tries run out. */
export const isRefused = ({ status }: Stripe.Subscription) => status === "past_due" || status === "unpaid";

export function subscriptionState(subscription: Stripe.Subscription, now = Date.now()): SubscriptionState {
  const price = subscription.items.data[0].price;
  const refundUntil = subscription.created * 1000 + REFUND_DAYS * 864e5;
  return {
    plan: price.recurring?.interval === "year" ? "year" : "month",
    amount: price.unit_amount ?? 0,
    renews_at: isoDate(subscription.current_period_end)!,
    ends_at: subscription.cancel_at_period_end ? isoDate(subscription.current_period_end) : null,
    refund_until: refundUntil > now ? new Date(refundUntil).toISOString() : null,
    refused: isRefused(subscription),
  };
}

/** Stops the renewal, or brings it back. */
export const cancelAtPeriodEnd = (stripe: Stripe, { id }: Stripe.Subscription, cancel: boolean) =>
  stripe.subscriptions.update(id, { cancel_at_period_end: cancel });

/** Ends the subscription now. Stripe stops trying to charge what is still open. */
export const cancelNow = (stripe: Stripe, { id }: Stripe.Subscription) => ifAtStripe(stripe.subscriptions.cancel(id));

/** Puts the card of a finished "change card" checkout on the subscription, and charges on it what the old one refused. Safe
 *  to repeat: the webhook and the person coming back both ask for it. Returns the subscription's id, or null when the
 *  checkout is not one of these or the subscription is over. */
export async function useNewCard(stripe: Stripe, session: Stripe.Checkout.Session): Promise<string | null> {
  const id = session.metadata?.subscription_id;
  if (session.mode !== "setup" || session.status !== "complete" || !session.setup_intent || !id) return null;
  const intent = typeof session.setup_intent === "string" ? await stripe.setupIntents.retrieve(session.setup_intent) : session.setup_intent;
  const card = typeof intent.payment_method === "string" ? intent.payment_method : intent.payment_method?.id;
  if (!card) return null;

  // On the subscription, and not on the customer: the checkout that sold it put the first card there, and that one wins.
  if (!(await ifAtStripe(stripe.subscriptions.update(id, { default_payment_method: card })))) return null;
  const { data: open } = await stripe.invoices.list({ subscription: id, status: "open", limit: 100 });
  for (const invoice of open) {
    if (!invoice.id) continue;
    try {
      await stripe.invoices.pay(invoice.id, { payment_method: card }, { idempotencyKey: onceKey(`pay:${invoice.id}:${card}`) });
    } catch (err) {
      // Refused again: the subscription says so. Paid meanwhile by the other request: nothing to do.
      const refusedAgain = (err as { type?: string }).type === "StripeCardError";
      if (!refusedAgain && (await stripe.invoices.retrieve(invoice.id)).status !== "paid") throw err;
    }
  }
  return id;
}

/** Gives back what was paid and ends the subscription at once. The money goes first: if what comes after fails, the person can
 *  press the button again, and Stripe does not refund the same payment twice. */
export async function cancelWithRefund(stripe: Stripe, subscription: Stripe.Subscription): Promise<void> {
  const { data: invoices } = await stripe.invoices.list({ subscription: subscription.id, status: "paid", limit: 100 });
  for (const { id, payment_intent, amount_paid } of invoices) {
    const payment = typeof payment_intent === "string" ? payment_intent : payment_intent?.id;
    if (!payment || amount_paid === 0) continue;
    try {
      await stripe.refunds.create({ payment_intent: payment }, { idempotencyKey: onceKey(`refund:${id}`) });
    } catch (err) {
      if ((err as { code?: string }).code !== "charge_already_refunded") throw err;
    }
  }
  await cancelNow(stripe, subscription);
}
