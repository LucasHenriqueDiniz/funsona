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

const customerIdOf = ({ customer }: Stripe.Subscription) => (typeof customer === "string" ? customer : customer.id);

const isoDate = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toISOString() : null);

/** Asks Stripe how the subscription is now and stores the answer. Webhooks arrive repeated and out of order, so
 *  what one says is never stored: it only says which subscription to look at.
 *  Returns false when the subscription belongs to no profile here, or Stripe does not have it. */
export async function syncSubscription(env: Env["Bindings"], stripe: Stripe, id: string): Promise<boolean> {
  const syncedAt = new Date().toISOString();
  const found = await ifAtStripe(stripe.subscriptions.retrieve(id));
  if (!found) return false;
  // Every try on the card failed, and the account is set to keep the subscription. It would go on making invoices for months
  // that the person had no Premium, so it ends here, and they can buy again.
  const subscription = found.status === "unpaid" ? ((await cancelNow(stripe, found)) ?? found) : found;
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

const NEEDS_THE_PERSON = new Set(["invoice_payment_intent_requires_action", "authentication_required"]);

/** Charges an open invoice on a card. Returns the page where the person confirms with the bank, when it asks for that, and null
 *  when it was paid or refused: the subscription says which. */
async function charge(stripe: Stripe, invoice: string, card: string): Promise<string | null> {
  for (let tries = 1; ; tries++) {
    try {
      await stripe.invoices.pay(invoice, { payment_method: card }, { idempotencyKey: onceKey(`pay:${invoice}:${card}`) });
      return null;
    } catch (err) {
      const { type, code } = err as { type?: string; code?: string };
      const now = await stripe.invoices.retrieve(invoice);
      // The webhook and the person coming back both ask for this charge, so the other request may have paid it.
      if (now.status === "paid") return null;
      if (NEEDS_THE_PERSON.has(code ?? "")) return now.hosted_invoice_url ?? null;
      if (type === "StripeCardError") return null;
      if (code !== "idempotency_key_in_use" || tries === 4) throw err;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

/** Puts the card of a finished "change card" checkout on the subscription, and charges on it what the old one refused. Safe
 *  to repeat: the webhook and the person coming back both ask for it. Returns null when the checkout is not one of these, or
 *  the subscription is over. `confirm` is the page where the bank wants the person to confirm the charge. */
export async function useNewCard(stripe: Stripe, session: Stripe.Checkout.Session): Promise<{ id: string; confirm: string | null } | null> {
  const id = session.metadata?.subscription_id;
  if (session.mode !== "setup" || session.status !== "complete" || !session.setup_intent || !id) return null;
  const subscription = await ifAtStripe(stripe.subscriptions.retrieve(id));
  if (!subscription || !["active", "trialing", "past_due"].includes(subscription.status)) return null;
  // Stripe may repeat an old notice after the person changed the card again.
  if (Number(subscription.metadata.card_chosen_at ?? 0) > session.created) return { id, confirm: null };

  const intent = typeof session.setup_intent === "string" ? await stripe.setupIntents.retrieve(session.setup_intent) : session.setup_intent;
  const card = typeof intent.payment_method === "string" ? intent.payment_method : intent.payment_method?.id;
  if (!card) return null;

  // On the subscription, and not on the customer: the checkout that sold it put the first card there, and that one wins.
  await stripe.subscriptions.update(id, { default_payment_method: card, metadata: { card_chosen_at: String(session.created) } });
  let confirm: string | null = null;
  const { data: open } = await stripe.invoices.list({ subscription: id, status: "open", limit: 100 });
  for (const invoice of open) if (invoice.id) confirm = (await charge(stripe, invoice.id, card)) ?? confirm;
  return { id, confirm };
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
