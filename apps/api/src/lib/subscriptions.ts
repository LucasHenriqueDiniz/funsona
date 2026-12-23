import Stripe from "stripe";
import type { Env } from "../index.js";
import { saveSubscription } from "../db/client.js";
import { secret } from "./env.js";

export function getStripe(env: Env["Bindings"]) {
  return new Stripe(secret(env, "STRIPE_SECRET_KEY"), {
    apiVersion: "2025-02-24.acacia",
    // What the SDK already uses on Workers. Said here so that the tests, which run in Node, go through it too.
    httpClient: Stripe.createFetchHttpClient(),
  });
}

const isoDate = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toISOString() : null);

/** Asks Stripe how the subscription is now and stores the answer. Webhooks arrive repeated and out of order, so
 *  what one says is never stored: it only says which subscription to look at.
 *  Returns false when the subscription belongs to no profile here. */
export async function syncSubscription(env: Env["Bindings"], stripe: Stripe, id: string): Promise<boolean> {
  const syncedAt = new Date().toISOString();
  const subscription = await stripe.subscriptions.retrieve(id);
  return saveSubscription(env, {
    id: subscription.id,
    customer_id: typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id,
    profile_id: subscription.metadata.user_id ?? null,
    status: subscription.status,
    current_period_end: isoDate(subscription.current_period_end),
    canceled_at: isoDate(subscription.canceled_at),
    created_at: new Date(subscription.created * 1000).toISOString(),
    synced_at: syncedAt,
  });
}

/** The customer's subscriptions that still charge, or may start to. */
export async function openSubscriptions(stripe: Stripe, customer: string): Promise<Stripe.Subscription[]> {
  const all = await stripe.subscriptions.list({ customer, limit: 100 }).autoPagingToArray({ limit: 1000 });
  return all.filter(({ status }) => status !== "canceled" && status !== "incomplete_expired");
}
