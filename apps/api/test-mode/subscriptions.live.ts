import { expect, test } from "vitest";
import { PLANS } from "@funsona/shared";
import { openPage } from "../src/lib/subscriptions.js";
import { DAY, STATEMENT, usePremiumAtStripe } from "./stripe.js";

const at = usePremiumAtStripe();

const statusOf = async (id: string) => (await at.stripe.subscriptions.retrieve(id)).status;
const outfitOf = async (user: Parameters<typeof at.ask>[0]) => (await at.ask<{ outfit: { banner?: string } }>(user, "/auth/me")).data?.outfit;

test("a renewal goes through, and Premium goes on with a new date", async () => {
  const { user, customer, clock } = await at.subscriber();
  const before = (await at.ask(user, "/stripe/subscription")).data!;
  expect(before).toMatchObject({ plan: "month", amount: PLANS.month.cents, refused: false, ends_at: null });

  await at.pass(clock, 32 * DAY);
  expect(await at.isPremium(user)).toBe(true);
  const after = (await at.ask(user, "/stripe/subscription")).data!;
  expect(Date.parse(after.renews_at) - Date.parse(before.renews_at)).toBeGreaterThan(27 * DAY * 1000);

  const { data: charges } = await at.stripe.charges.list({ customer });
  expect(charges.map((charge) => charge.calculated_statement_descriptor)).toEqual([STATEMENT, STATEMENT]);
});

test("the payment page says the name that the code gives it, and not the one of the account, and takes only cards", async () => {
  const { customer } = await at.person();
  const page = { mode: "setup", customer, success_url: "http://localhost:4321/", branding_settings: { display_name: "FunSona Teste" } };
  const session = await openPage(at.stripe, page as Parameters<typeof openPage>[1]);
  expect(session).toMatchObject({ branding_settings: { display_name: "FunSona Teste" }, payment_method_types: ["card"] });
  console.log(`LOOK: ${session.url}`);
});

test("a refused renewal stops Premium, another refused card changes nothing, and a good one brings it back", async () => {
  const who = await at.refused();
  const again = await at.ask(who.user, "/stripe/checkout", { plan: "month" });
  expect(again).toMatchObject({ status: 400, error: expect.stringContaining("Troque o cartão") });

  expect(await at.changeCard(who, "pm_card_chargeCustomerFail")).toMatchObject({ confirm: null });
  expect(await at.isPremium(who.user)).toBe(false);

  expect(await at.changeCard(who, "pm_card_visa")).toMatchObject({ confirm: null });
  expect(await at.isPremium(who.user)).toBe(true);
  expect((await at.ask(who.user, "/stripe/subscription")).data).toMatchObject({ refused: false });

  // The new card pays the renewals too.
  await at.pass(who.clock, 32 * DAY);
  expect(await at.isPremium(who.user)).toBe(true);
});

test("a card that a page of Stripe keeps on the customer reaches the subscription, and pays once", async () => {
  const { user, customer } = await at.refused();
  await at.stripe.customers.update(customer, { invoice_settings: { default_payment_method: await at.keep(customer, "pm_card_visa") } });
  await at.deliver();
  expect(await at.isPremium(user)).toBe(true);
  // What the subscription cost at first, and the renewal.
  const { data: charges } = await at.stripe.charges.list({ customer, limit: 100 });
  expect(charges.filter(({ status }) => status === "succeeded")).toHaveLength(2);
});

test("a new card whose bank wants a confirmation gives the page to confirm", async () => {
  const who = await at.refused();
  const used = await at.changeCard(who, "pm_card_authenticationRequired");
  expect(used?.confirm).toMatch(/^https:\/\/invoice\.stripe\.com\//);
  expect(await at.isPremium(who.user)).toBe(false);
});

test("cancelling with the card refused ends it at once, and nothing is charged later", async () => {
  const { user, customer, clock, subscription } = await at.refused();
  expect(await at.ask(user, "/stripe/cancel", {})).toMatchObject({ status: 200, data: null });
  expect(await statusOf(subscription)).toBe("canceled");

  const tries = async () => (await at.stripe.charges.list({ customer, limit: 100 })).data.length;
  const before = await tries();
  await at.pass(clock, 30 * DAY);
  expect(await tries()).toBe(before);
  expect(await at.isPremium(user)).toBe(false);
});

test("when nobody changes the card, the subscription ends and buying again works", async () => {
  const { user, clock, subscription } = await at.refused();
  await at.pass(clock, 40 * DAY);
  expect(await statusOf(subscription)).toBe("canceled");
  expect(await at.ask<{ url: string }>(user, "/stripe/checkout", { plan: "month" })).toMatchObject({ status: 200 });
});

test("a cancelled subscription is Premium until the day, and what was equipped comes back on a new purchase", async () => {
  const { user, customer, clock } = await at.subscriber();
  const wear = await at.api.request("/api/users/me/outfit", { method: "PUT", as: user, json: { banner: "aurora" } });
  expect(wear.status).toBe(200);

  const cancelled = (await at.ask(user, "/stripe/cancel", {})).data!;
  expect(cancelled.ends_at).toBe(cancelled.renews_at);
  expect((await at.ask(user, "/stripe/resume", {})).data).toMatchObject({ ends_at: null });
  await at.ask(user, "/stripe/cancel", {});

  await at.pass(clock, 20 * DAY);
  expect(await at.isPremium(user)).toBe(true);
  await at.pass(clock, 12 * DAY);
  expect(await at.isPremium(user)).toBe(false);
  expect((await outfitOf(user))?.banner).not.toBe("aurora");

  const { product } = (await at.stripe.subscriptions.list({ customer, status: "all" })).data[0].items.data[0].price;
  await at.stripe.subscriptions.create({
    customer,
    default_payment_method: await at.keep(customer, "pm_card_visa"),
    items: [{ price_data: { currency: "brl", product: product as string, unit_amount: PLANS.month.cents, recurring: { interval: "month" } } }],
    metadata: { user_id: user.id },
  });
  await at.deliver();
  expect((await outfitOf(user))?.banner).toBe("aurora");
});

test("within 7 days the whole value comes back and Premium ends at once", async () => {
  const { user, customer, subscription } = await at.subscriber({ plan: "year" });
  expect(await at.ask(user, "/stripe/cancel", { refund: true })).toMatchObject({ status: 200, data: null });
  const { data: [charge] } = await at.stripe.charges.list({ customer });
  expect(charge).toMatchObject({ amount: PLANS.year.cents, amount_refunded: PLANS.year.cents, refunded: true });
  expect(await statusOf(subscription)).toBe("canceled");
  expect(await at.isPremium(user)).toBe(false);
});

test("on day 8 the refund is denied, and nothing is cancelled", async () => {
  const { user, subscription } = await at.subscriber({ daysAgo: 8 });
  expect((await at.ask(user, "/stripe/subscription")).data).toMatchObject({ refund_until: null });
  expect(await at.ask(user, "/stripe/cancel", { refund: true })).toMatchObject({ status: 409 });
  expect(await statusOf(subscription)).toBe("active");
  expect(await at.isPremium(user)).toBe(true);
});

test("deleting the account cancels the subscription", async () => {
  const { user, subscription } = await at.subscriber();
  const deleted = await at.api.request("/api/users/me", { method: "DELETE", as: user });
  expect(deleted.status).toBe(200);
  expect(await statusOf(subscription)).toBe("canceled");
});

test("two tabs, one on each plan, leave one payment open", async () => {
  const user = await at.api.createUser();
  const answers = await Promise.all([at.ask<{ url: string }>(user, "/stripe/checkout", { plan: "month" }), at.ask<{ url: string }>(user, "/stripe/checkout", { plan: "year" })]);
  console.log("two tabs:", answers.map(({ status, error }) => `${status} ${error ?? ""}`).join(" | "));

  const row = await at.api.env.DB.prepare("SELECT stripe_customer_id FROM profiles WHERE id = ?").bind(user.id).first<{ stripe_customer_id: string }>();
  at.people.set(row!.stripe_customer_id, user);
  const { data: sessions } = await at.stripe.checkout.sessions.list({ customer: row!.stripe_customer_id });
  expect(sessions.filter(({ status }) => status === "open")).toHaveLength(1);
  expect(answers.map(({ status }) => status)).toContain(200);
  expect(answers.every(({ status }) => status === 200 || status === 409)).toBe(true);
});
