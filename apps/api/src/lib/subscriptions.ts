import Stripe from "stripe";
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

/** Runs a Stripe call about one thing. Returns null when Stripe says that it does not exist. */
export async function ifAtStripe<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (err) {
    if ((err as { code?: string }).code === "resource_missing") return null;
    throw err;
  }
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
