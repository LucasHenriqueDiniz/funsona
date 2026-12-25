import type Stripe from "stripe";
import { afterAll, beforeAll, expect } from "vitest";
import { PLANS, type Plan, type SubscriptionState } from "@funsona/shared";
import { getStripe, useNewCard } from "../src/lib/subscriptions.js";
import { useTestApi, type TestUser } from "../src/test/api.js";

/** The events that the endpoint of production sends, and `customer.updated`, which is still to be turned on there. */
const EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.paid",
  "invoice.payment_failed",
  "customer.updated",
];

/** Not the name of the account, so that a charge shows which of the two won. */
export const STATEMENT = "FUNSONA TESTE";

export const DAY = 86_400;
const MONTH = 32 * DAY;
export const now = () => Math.floor(Date.now() / 1000);

export type Subscriber = { user: TestUser; customer: string; clock: string; subscription: string };

/** The API over an empty local database, as in the other tests, and Stripe itself in test mode. No notice can reach this machine, so
 *  `deliver` reads what Stripe would have sent, signs it and posts it to the webhook. */
export function usePremiumAtStripe() {
  const api = useTestApi();
  const run = `run-${Date.now()}`;
  /** Who is each Stripe customer of this run. The account is used by others too, and theirs is left alone. */
  const people = new Map<string, TestUser>();
  const clocks: string[] = [];
  const seen = new Set<string>();
  let stripe: Stripe;
  let product: string | undefined;

  beforeAll(async () => {
    const key = process.env.STRIPE_TEST_KEY?.trim() ?? "";
    if (!/^[sr]k_test_/.test(key)) throw new Error("STRIPE_TEST_KEY has to be a key of the test mode");
    api.env.STRIPE_SECRET_KEY = key;
    api.env.PREMIUM_SALES = "on";
    stripe = getStripe(api.env);
    product = (await stripe.products.create({ name: "FunSona Premium", statement_descriptor: STATEMENT, metadata: { run } })).id;
  });

  afterAll(async () => {
    // Deleting a clock deletes its customers, and deleting a customer cancels what they pay.
    for (const clock of clocks) await stripe.testHelpers.testClocks.del(clock).catch(() => null);
    for (const customer of people.keys()) await stripe.customers.del(customer).catch(() => null);
    if (product) await stripe.products.update(product, { active: false });
  });

  const profile = (user: TestUser) =>
    api.env.DB.prepare("SELECT is_premium, stripe_customer_id FROM profiles WHERE id = ?").bind(user.id).first<{ is_premium: number; stripe_customer_id: string | null }>();

  const self = {
    api,
    people,
    get stripe() {
      return stripe;
    },

    isPremium: async (user: TestUser) => (await profile(user))?.is_premium === 1,

    async ask<T = SubscriptionState>(user: TestUser, path: string, json?: unknown) {
      const response = await api.request(`/api${path}`, json === undefined ? { as: user } : { method: "POST", as: user, json });
      return { status: response.status, ...((await response.json()) as { data?: T; error?: string }) };
    },

    /** Somebody signed in, already known to Stripe. With `daysAgo`, on a clock that starts then. */
    async person(daysAgo?: number, email?: string) {
      const user = await api.createUser();
      let clock: string | undefined;
      if (daysAgo !== undefined) {
        clock = (await stripe.testHelpers.testClocks.create({ frozen_time: now() - daysAgo * DAY, name: run })).id;
        clocks.push(clock);
      }
      email ??= `${user.id.slice(0, 8)}@example.com`;
      const customer = (await stripe.customers.create({ email, test_clock: clock, metadata: { user_id: user.id, run } })).id;
      await api.env.DB.prepare("UPDATE profiles SET email = ?, stripe_customer_id = ? WHERE id = ?").bind(email, customer, user.id).run();
      people.set(customer, user);
      return { user, customer, clock };
    },

    /** Keeps a card on a customer, as Stripe's page does. */
    keep: async (customer: string, card: string) => (await stripe.paymentMethods.attach(card, { customer })).id,

    /** Somebody who pays since `daysAgo`, as the checkout leaves them: the card is on the subscription. */
    async subscriber({ daysAgo = 0, plan = "month", email }: { daysAgo?: number; plan?: Plan; email?: string } = {}): Promise<Subscriber> {
      const { user, customer, clock } = await self.person(daysAgo, email);
      const subscription = await stripe.subscriptions.create({
        customer,
        default_payment_method: await self.keep(customer, "pm_card_visa"),
        items: [{ price_data: { currency: "brl", product: product!, unit_amount: PLANS[plan].cents, recurring: { interval: PLANS[plan].interval } } }],
        metadata: { user_id: user.id },
      });
      await self.deliver();
      expect(await self.isPremium(user), "paying gives Premium").toBe(true);
      return { user, customer, clock: clock!, subscription: subscription.id };
    },

    /** Somebody whose renewal was refused. */
    async refused(email?: string): Promise<Subscriber> {
      const who = await self.subscriber({ email });
      await stripe.subscriptions.update(who.subscription, { default_payment_method: await self.keep(who.customer, "pm_card_chargeCustomerFail") });
      await self.pass(who.clock, MONTH);
      expect(await self.isPremium(who.user), "a refused renewal takes Premium away").toBe(false);
      expect((await self.ask(who.user, "/stripe/subscription")).data).toMatchObject({ refused: true });
      return who;
    },

    /** What the API does when somebody comes back from the page that changes the card, without the page. */
    async changeCard({ customer, subscription }: Subscriber, card: string) {
      const intent = await stripe.setupIntents.create({ customer, payment_method: await self.keep(customer, card), payment_method_types: ["card"] });
      const session = { mode: "setup", status: "complete", setup_intent: intent.id, metadata: { subscription_id: subscription } } as unknown as Stripe.Checkout.Session;
      const used = await useNewCard(api.env, stripe, session);
      await self.deliver();
      return used;
    },

    /** Moves a clock forward, a month at a time at most, and hands over what happened. */
    async pass(clock: string, seconds: number) {
      let { frozen_time } = await stripe.testHelpers.testClocks.retrieve(clock);
      const end = frozen_time + seconds;
      while (frozen_time < end) {
        frozen_time = Math.min(frozen_time + MONTH, end);
        await stripe.testHelpers.testClocks.advance(clock, { frozen_time });
        await expect
          .poll(async () => (await stripe.testHelpers.testClocks.retrieve(clock)).status, { timeout: 5 * 60_000, interval: 3000 })
          .toBe("ready");
      }
      await self.deliver();
    },

    /** Posts to the webhook what Stripe has to say about the people of this run, oldest first. */
    async deliver() {
      // Stripe writes an event a moment after the thing itself.
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const events = await stripe.events.list({ types: EVENTS, limit: 100 }).autoPagingToArray({ limit: 300 });
      for (const event of events.reverse()) {
        const { id, customer = id } = event.data.object as { id?: string; customer?: string };
        if (seen.has(event.id) || !customer || !people.has(customer)) continue;
        seen.add(event.id);
        const body = JSON.stringify(event);
        const signature = await stripe.webhooks.generateTestHeaderStringAsync({ payload: body, secret: api.env.STRIPE_WEBHOOK_SECRET });
        const response = await api.request("/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": signature } });
        expect(response.status, `${event.type} at the webhook`).toBe(200);
      }
    },
  };
  return self;
}
