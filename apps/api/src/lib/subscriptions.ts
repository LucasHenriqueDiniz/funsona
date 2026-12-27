import Stripe from "stripe";
import { REFUND_DAYS, type SubscriptionState } from "@funsona/shared";
import type { Env } from "../index.js";
import { saveSubscription, stripeCustomersOf, subscriberOf } from "../db/client.js";
import { secret } from "./env.js";

export function getStripe(env: Env["Bindings"]) {
  return new Stripe(secret(env, "STRIPE_SECRET_KEY"), {
    apiVersion: "2025-02-24.acacia",
    // What the SDK already uses on Workers. Said here so that the tests, which run in Node, go through it too.
    httpClient: Stripe.createFetchHttpClient(),
  });
}

/** Writes in the log of the day whether the key is a live one and how the id of its account ends, and nothing else about them. The
 *  key only serves a sale, so without this nobody would hear that it stopped working. */
export async function reportStripeKey(env: Env["Bindings"]): Promise<void> {
  try {
    const { id } = await getStripe(env).accounts.retrieve();
    console.log("stripe key", { live: /^[sr]k_live_/.test(secret(env, "STRIPE_SECRET_KEY")), account: id.slice(-4) });
  } catch (err) {
    // Not the message: Stripe puts a part of the key in it.
    console.error("stripe key refused", { type: (err as { type?: string }).type });
  }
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

/** Opens a Stripe page that says FunSona and takes cards only, with Apple Pay and Google Pay, which are cards too. A boleto or a Pix turned
 *  on for another product of the account stays out: Premium was not made to wait for a payment. */
export function openPage(stripe: Stripe, page: Stripe.Checkout.SessionCreateParams, options?: Stripe.RequestOptions): Promise<Stripe.Checkout.Session> {
  const { subscription_data } = page;
  return stripe.checkout.sessions.create(
    {
      branding_settings: { display_name: "FunSona" },
      // From version 2026-09-30.endive on, this is called allowed_payment_method_types.
      payment_method_types: ["card"],
      ...page,
      // That version would sell subscriptions in the "flexible" mode, which the version of getStripe() cannot change later.
      ...(subscription_data && { subscription_data: { ...subscription_data, billing_mode: { type: "classic" } } }),
    } as Stripe.Checkout.SessionCreateParams,
    // The first version that takes a name for the page.
    { ...options, apiVersion: "2025-09-30.clover" }
  );
}

const customerIdOf = ({ customer }: Stripe.Subscription) => (typeof customer === "string" ? customer : customer.id);

/** A subscription that still charges, or that will as soon as a card goes through. */
const stillCharges = ({ status }: Stripe.Subscription) => status === "active" || status === "trialing" || status === "past_due";

const isoDate = (seconds: number | null) => (seconds ? new Date(seconds * 1000).toISOString() : null);

/** Asks Stripe how the subscription is now and stores the answer. Webhooks arrive repeated and out of order, so
 *  what one says is never stored: it only says which subscription to look at.
 *  Returns false when the subscription belongs to no profile here, or Stripe does not have it. */
export async function syncSubscription(env: Env["Bindings"], stripe: Stripe, id: string): Promise<boolean> {
  let syncedAt = new Date().toISOString();
  let found = await withCard(stripe, id);
  // Everything below may cancel or charge, and the other business of this Stripe account has subscriptions too.
  if (!found || !(await subscriberOf(env, id, found.metadata.user_id))) return false;
  if (await useCustomersCard(stripe, found)) {
    syncedAt = new Date().toISOString();
    found = (await withCard(stripe, id)) ?? found;
  }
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

/** The subscription with its card in full. */
const withCard = (stripe: Stripe, id: string) => ifAtStripe(stripe.subscriptions.retrieve(id, { expand: ["default_payment_method"] }));

/** Puts a card on a subscription and charges on it what is open. The newest card wins: Stripe repeats old notices, and the person
 *  may have changed it again since. Returns the page where the bank wants the person to confirm the charge, if it does. */
async function putCard(stripe: Stripe, { id, default_payment_method: own }: Stripe.Subscription, card: Stripe.PaymentMethod): Promise<string | null> {
  if (own && typeof own !== "string" && own.created > card.created) return null;
  // The charge goes first: if it breaks halfway, the subscription still has the old card, and the next notice does all of this again.
  let confirm: string | null = null;
  const { data: open } = await stripe.invoices.list({ subscription: id, status: "open", limit: 100 });
  for (const invoice of open) if (invoice.id) confirm = (await charge(stripe, invoice.id, card.id)) ?? confirm;
  // On the subscription, and not on the customer: the checkout that sold it put the first card there, and that one wins.
  await stripe.subscriptions.update(id, { default_payment_method: card.id });
  return confirm;
}

/** Puts the card of a finished "change card" checkout on the subscription, and charges on it what the old one refused. Safe
 *  to repeat: the webhook and the person coming back both ask for it. Returns null when the checkout is not one of these, or
 *  the subscription is over or of nobody here. `confirm` is the page where the bank wants the person to confirm the charge. */
export async function useNewCard(env: Env["Bindings"], stripe: Stripe, session: Stripe.Checkout.Session): Promise<{ id: string; confirm: string | null } | null> {
  const id = session.metadata?.subscription_id;
  if (session.mode !== "setup" || session.status !== "complete" || !session.setup_intent || !id) return null;
  const subscription = await withCard(stripe, id);
  if (!subscription || !stillCharges(subscription) || !(await subscriberOf(env, id, subscription.metadata.user_id))) return null;

  const intent = typeof session.setup_intent === "string" ? session.setup_intent : session.setup_intent.id;
  const { payment_method: card } = await stripe.setupIntents.retrieve(intent, { expand: ["payment_method"] });
  if (!card || typeof card === "string") return null;
  return { id, confirm: await putCard(stripe, subscription, card) };
}

/** A person can also change the card on a page of Stripe that we did not open, such as the one in its e-mails. When that page keeps
 *  it on the customer, the subscription goes on with its own card, which comes first, so the newer one is brought here. */
async function useCustomersCard(stripe: Stripe, subscription: Stripe.Subscription): Promise<boolean> {
  if (!stillCharges(subscription)) return false;
  const customer = await ifAtStripe(stripe.customers.retrieve(customerIdOf(subscription), { expand: ["invoice_settings.default_payment_method"] }));
  const theirs = !customer || customer.deleted ? null : customer.invoice_settings?.default_payment_method;
  const own = subscription.default_payment_method;
  if (!theirs || typeof theirs === "string" || (own && typeof own !== "string" && own.created >= theirs.created)) return false;
  await putCard(stripe, subscription, theirs);
  return true;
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
