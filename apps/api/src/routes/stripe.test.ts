import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { reportStripeKey } from "../lib/subscriptions.js";
import { SECRETS, useTestApi, type TestUser } from "../test/api.js";
import { fakeStripe, stripeEvent } from "../test/stripe.js";

const api = useTestApi();

let stripe: ReturnType<typeof fakeStripe>;
let ana: TestUser;

beforeEach(async () => {
  stripe = fakeStripe();
  vi.stubGlobal("fetch", stripe.fetch.bind(stripe));
  api.env.PREMIUM_SALES = "on";
  ana = await api.createUser();
});

afterEach(() => vi.unstubAllGlobals());

/** What happened at Stripe: Ana's subscription is now `status`. */
function subscription(status: string, id = "sub_1") {
  const found = stripe.subscriptions.find((s) => s.id === id);
  if (found) found.status = status;
  else stripe.subscriptions.push({ id, customer: "cus_ana", status, metadata: { user_id: ana.id } });
}

async function receive(type: string, object: Record<string, unknown>) {
  return (await api.request("/api/stripe/webhook", { method: "POST", ...stripeEvent(SECRETS.STRIPE_WEBHOOK_SECRET, type, object) })).status;
}

const paid = (id = "sub_1", fields = {}) =>
  receive("checkout.session.completed", { id: "cs_1", subscription: id, payment_status: "paid", metadata: { user_id: ana.id }, ...fields });
const changed = (type: string, id = "sub_1") => receive(`customer.subscription.${type}`, { id, metadata: { user_id: ana.id } });

async function isPremium(user = ana) {
  const row = await api.env.DB.prepare("SELECT is_premium FROM profiles WHERE id = ?").bind(user.id).first<{ is_premium: number }>();
  return row?.is_premium === 1;
}

const checkout = (as = ana, plan = "year") => api.request("/api/stripe/checkout", { method: "POST", as, json: { plan } });
const checkoutUrl = async () => ((await (await checkout()).json()) as { data: { url: string } }).data.url;

test("a payment gives Premium, and the same notice twice changes nothing", async () => {
  subscription("active");
  expect(await paid()).toBe(200);
  expect(await paid()).toBe(200);
  expect(await isPremium()).toBe(true);
});

test("a trial is Premium", async () => {
  subscription("trialing");
  await changed("created");
  expect(await isPremium()).toBe(true);
});

test.each(["past_due", "unpaid", "canceled", "paused", "incomplete"])("%s takes Premium away, and paying gives it back", async (status) => {
  subscription("active");
  await paid();
  subscription(status);
  await changed("updated");
  expect(await isPremium()).toBe(false);

  subscription("active");
  await changed("updated");
  expect(await isPremium()).toBe(true);
});

test("a failed invoice takes Premium away, in both shapes Stripe sends it", async () => {
  subscription("active");
  await paid();
  subscription("past_due");
  await receive("invoice.payment_failed", { id: "in_1", subscription: "sub_1" });
  expect(await isPremium()).toBe(false);

  subscription("active");
  await receive("invoice.paid", { id: "in_2", parent: { subscription_details: { subscription: "sub_1" } } });
  expect(await isPremium()).toBe(true);
});

test("a payment notice that arrives after the cancellation does not bring Premium back", async () => {
  subscription("canceled");
  expect(await changed("deleted")).toBe(200);
  expect(await paid()).toBe(200);
  expect(await isPremium()).toBe(false);
});

test("a checkout that finished without payment is not Premium", async () => {
  subscription("incomplete");
  await paid("sub_1", { payment_status: "unpaid" });
  expect(await isPremium()).toBe(false);
});

test("with two subscriptions, cancelling one keeps Premium", async () => {
  subscription("active");
  subscription("active", "sub_2");
  await paid();
  await paid("sub_2");

  subscription("canceled");
  await changed("deleted");
  expect(await isPremium()).toBe(true);

  subscription("canceled", "sub_2");
  await changed("deleted", "sub_2");
  expect(await isPremium()).toBe(false);
});

test("an answer from Stripe that arrives late does not undo a newer one", async () => {
  subscription("active");
  await paid();

  // Stripe answers the first request while the subscription is still active, and the answer is held on the way.
  let answered = () => {};
  let release = () => {};
  const asked = new Promise<void>((resolve) => (answered = resolve));
  const held = new Promise<void>((resolve) => (release = resolve));
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const response = await stripe.fetch(input, init);
    answered();
    await held;
    return response;
  });
  const late = changed("updated");
  await asked;
  // The order is by the millisecond when each one asked, and a fast machine does both in the same.
  await new Promise((resolve) => setTimeout(resolve, 5));

  vi.stubGlobal("fetch", stripe.fetch.bind(stripe));
  subscription("canceled");
  await changed("deleted");
  release();
  await late;
  expect(await isPremium()).toBe(false);
});

test("when Stripe does not answer, the webhook fails so that Stripe sends it again", async () => {
  subscription("active");
  stripe.down = true;
  expect(await paid()).toBe(500);
  expect(await isPremium()).toBe(false);

  stripe.down = false;
  expect(await paid()).toBe(200);
  expect(await isPremium()).toBe(true);
});

test("an event that is not about a subscriber here is accepted and stores nothing", async () => {
  stripe.subscriptions.push({ id: "sub_9", customer: "cus_9", status: "active", metadata: { user_id: "nobody" } });
  stripe.subscriptions.push({ id: "sub_8", customer: "cus_8", status: "active", metadata: {} });
  expect(await changed("created", "sub_9")).toBe(200);
  expect(await changed("created", "sub_8")).toBe(200);
  expect(await receive("invoice.paid", { id: "in_1", subscription: null })).toBe(200);
  expect(await receive("charge.succeeded", { id: "ch_1" })).toBe(200);
  expect(await changed("updated", "sub_that_stripe_does_not_have")).toBe(200);

  const row = await api.env.DB.prepare("SELECT count(*) AS n FROM subscriptions").first<{ n: number }>();
  expect(row?.n).toBe(0);
});

test("a webhook with the wrong signature is refused", async () => {
  subscription("active");
  const { body, headers } = stripeEvent("whsec_b3V0cm8=", "checkout.session.completed", { subscription: "sub_1" });
  expect((await api.request("/api/stripe/webhook", { method: "POST", body, headers })).status).toBe(400);
  expect(await isPremium()).toBe(false);
});

test("the checkout stays closed while Premium is off sale", async () => {
  api.env.PREMIUM_SALES = "off";
  expect((await checkout()).status).toBe(503);
  expect(stripe.writes).toEqual([]);
});

/** Two tabs at the same time: both hear which session is the last before either of them creates one. */
function twoTabs() {
  let heard = 0;
  let release = () => {};
  const both = new Promise<void>((resolve) => (release = resolve));
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const response = await stripe.fetch(input, init);
    if (input.includes("/checkout/sessions?")) {
      if (++heard === 2) release();
      await both;
    }
    return response;
  });
}

test("two tabs get the same checkout, at the same time or one after the other", async () => {
  twoTabs();
  const [first, second] = await Promise.all([checkoutUrl(), checkoutUrl()]);
  expect(second).toBe(first);
  expect(await checkoutUrl()).toBe(first);
  expect(stripe.customers).toHaveLength(1);
  expect(stripe.sessions).toHaveLength(1);
});

test("two tabs that ask for different plans at the same time do not open two payments", async () => {
  await checkoutUrl();
  stripe.sessions[0].status = "expired";
  twoTabs();
  const answers = await Promise.all([checkout(ana, "month"), checkout(ana, "year")]);
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(stripe.sessions.filter(({ status }) => status === "open")).toHaveLength(1);
});

test("an expired checkout gives place to a new one, for the same customer", async () => {
  const first = await checkoutUrl();
  stripe.sessions[0].status = "expired";
  expect(await checkoutUrl()).not.toBe(first);
  expect(stripe.customers).toHaveLength(1);
});

test("whoever already subscribes cannot open another checkout, even before the webhook arrives", async () => {
  await checkoutUrl();
  Object.assign(stripe.sessions[0], { status: "complete" });
  stripe.subscriptions.push({ id: "sub_1", customer: stripe.customers[0].id, status: "active", metadata: { user_id: ana.id } });
  expect((await checkout()).status).toBe(400);

  await paid();
  expect((await checkout()).status).toBe(400);

  // Late with the payment, the subscription is still theirs.
  subscription("past_due");
  await changed("updated");
  expect((await checkout()).status).toBe(400);

  subscription("canceled");
  await changed("deleted");
  expect((await checkout()).status).toBe(200);
  expect(stripe.sessions).toHaveLength(2);
});

test("a subscription under another customer of the same person counts too", async () => {
  subscription("canceled");
  await changed("deleted");
  // From before this API kept the customer: only Stripe knows.
  stripe.subscriptions.push({ id: "sub_2", customer: "cus_other", status: "past_due", metadata: { user_id: ana.id } });
  expect((await checkout()).status).toBe(400);
});

test("a customer deleted at Stripe gives place to a new one", async () => {
  await checkoutUrl();
  stripe.deletedCustomers.add(stripe.customers[0].id);
  vi.useFakeTimers({ now: Date.now() + 3_600_000, toFake: ["Date"] });
  try {
    expect((await checkout()).status).toBe(200);
  } finally {
    vi.useRealTimers();
  }
  expect(stripe.customers).toHaveLength(2);
  expect(stripe.sessions[0].customer).toBe(stripe.customers[1].id);
});

test("the checkout charges the plan that was chosen, and changing the plan closes the other checkout", async () => {
  await checkout(ana, "month");
  await checkout(ana, "year");
  expect(stripe.sessions.map(({ amount, status }) => [amount, status])).toEqual([[3900, "open"], [490, "expired"]]);
  expect((await checkout(ana, "week")).status).toBe(400);
});

const mine = (as = ana) => api.request("/api/stripe/subscription", { as });
const stop = (json: object = {}, as = ana) => api.request("/api/stripe/cancel", { method: "POST", as, json });
const stateOf = async (response: Response) => ((await response.json()) as { data: { ends_at: string | null; refund_until: string | null; plan: string; amount: number; refused: boolean } | null }).data;

test("cancelling keeps Premium until the end of the paid time, and it can be taken back", async () => {
  subscription("active");
  await paid();
  expect(await stateOf(await mine())).toMatchObject({ plan: "year", amount: 3900, ends_at: null, refund_until: null });

  expect((await stateOf(await stop()))?.ends_at).toBe("2026-01-16T21:46:40.000Z");
  expect(await isPremium()).toBe(true);
  expect(stripe.refunds).toEqual([]);

  const back = await api.request("/api/stripe/resume", { method: "POST", as: ana });
  expect((await stateOf(back))?.ends_at).toBeNull();
});

test("in the first seven days the money comes back and Premium ends at once", async () => {
  subscription("active");
  stripe.subscriptions[0].created = Math.floor(Date.now() / 1000) - 6 * 86_400;
  stripe.invoices.push({ id: "in_1", subscription: "sub_1", payment_intent: "pi_1", amount_paid: 3900 });
  await paid();
  expect((await stateOf(await mine()))?.refund_until).toEqual(expect.any(String));

  expect((await stop({ refund: true })).status).toBe(200);
  expect(stripe.refunds).toEqual(["pi_1"]);
  expect(await isPremium()).toBe(false);
  expect(await stateOf(await mine())).toBeNull();
});

test("a refund that Stripe refused can be asked for again", async () => {
  subscription("active");
  stripe.subscriptions[0].created = Math.floor(Date.now() / 1000) - 86_400;
  stripe.invoices.push({ id: "in_1", subscription: "sub_1", payment_intent: "pi_1", amount_paid: 3900 });
  await paid();
  stripe.noBalance = true;
  expect((await stop({ refund: true })).status).toBe(500);
  expect(await isPremium()).toBe(true);

  stripe.noBalance = false;
  vi.useFakeTimers({ now: Date.now() + 600_000, toFake: ["Date"] });
  try {
    expect((await stop({ refund: true })).status).toBe(200);
  } finally {
    vi.useRealTimers();
  }
  expect(stripe.refunds).toEqual(["pi_1"]);
});

test("after seven days there is no refund, and nothing is cancelled by asking for one", async () => {
  subscription("active");
  stripe.subscriptions[0].created = Math.floor(Date.now() / 1000) - 8 * 86_400;
  await paid();
  expect((await stop({ refund: true })).status).toBe(409);
  expect(stripe.writes).toEqual([]);
  expect(await isPremium()).toBe(true);
});

test("nobody cancels what they do not have, nor what is somebody else's", async () => {
  subscription("active");
  await paid();
  const bia = await api.createUser();
  expect((await stop({}, bia)).status).toBe(404);
  expect(await stateOf(await mine(bia))).toBeNull();
  expect((await api.request("/api/stripe/cancel", { method: "POST", json: {} })).status).toBe(401);
  expect(stripe.writes).toEqual([]);
});

test("whoever already pays can cancel while Premium is off sale", async () => {
  subscription("active");
  await paid();
  api.env.PREMIUM_SALES = "off";
  expect((await stop()).status).toBe(200);
});

const changeCard = async () => ((await (await api.request("/api/stripe/card", { method: "POST", as: ana, json: {} })).json()) as { data: { url: string } }).data.url;
const back = (session: string, as = ana) => api.request("/api/stripe/card/done", { method: "POST", as, json: { session } });

/** Ana was Premium, and the card was refused in the renewal. */
async function refused() {
  subscription("active");
  await paid();
  subscription("past_due");
  stripe.invoices.push({ id: "in_2", subscription: "sub_1", payment_intent: "pi_2", amount_paid: 0, status: "open" });
  await receive("invoice.payment_failed", { id: "in_2", subscription: "sub_1" });
}

test("a new card pays what the old one refused, and Premium comes back", async () => {
  await refused();
  expect(await isPremium()).toBe(false);
  expect(await stateOf(await mine())).toMatchObject({ refused: true });

  expect(await changeCard()).toContain("checkout.stripe.com");
  const { id } = stripe.keepCard("pm_new");
  expect(await stateOf(await back(id))).toMatchObject({ refused: false });
  expect(stripe.subscriptions[0].default_payment_method).toBe("pm_new");
  expect(await isPremium()).toBe(true);
});

test("the notice from Stripe changes the card too, for who closed the tab, and once is enough", async () => {
  await refused();
  await changeCard();
  const session = stripe.keepCard("pm_new");
  expect(await receive("checkout.session.completed", { ...session })).toBe(200);
  expect(await isPremium()).toBe(true);
  expect((await back(session.id)).status).toBe(200);
  expect(stripe.writes.filter((write) => write.endsWith("/pay"))).toHaveLength(1);
});

test("a new card that is refused too is kept, and the person still hears that", async () => {
  await refused();
  await changeCard();
  stripe.refusedCards.add("pm_bad");
  expect(await stateOf(await back(stripe.keepCard("pm_bad").id))).toMatchObject({ refused: true });
  expect(await isPremium()).toBe(false);
});

test("a page that nobody finished, or that is of somebody else, changes no card", async () => {
  await refused();
  await changeCard();
  expect((await back(stripe.sessions[0].id)).status).toBe(409);
  const { id } = stripe.keepCard("pm_new");
  expect((await back(id, await api.createUser())).status).toBe(404);
  expect(stripe.subscriptions[0].default_payment_method).toBeUndefined();
});

test("nobody without a subscription gets the page that changes the card", async () => {
  expect((await api.request("/api/stripe/card", { method: "POST", as: ana, json: {} })).status).toBe(404);
});

test("cancelling with a refused card ends it now, so Stripe stops trying", async () => {
  await refused();
  expect(await stateOf(await stop())).toBeNull();
  expect(stripe.subscriptions[0].status).toBe("canceled");
});

test("with a refused card, buying again points to Settings and opens nothing", async () => {
  await refused();
  const res = await checkout();
  expect(res.status).toBe(400);
  expect(((await res.json()) as { error: string }).error).toContain("Configurações");
  expect(stripe.sessions).toHaveLength(0);
});

test("a bank that wants a confirmation gets the person to Stripe's page, and paying there brings Premium back", async () => {
  await refused();
  await changeCard();
  stripe.askingCards.add("pm_asks");
  const session = stripe.keepCard("pm_asks");
  expect(await (await back(session.id)).json()).toMatchObject({ data: { refused: true, confirm: "https://invoice.stripe.com/in_2" } });
  expect(await receive("checkout.session.completed", { ...session })).toBe(200);

  subscription("active");
  await receive("invoice.paid", { id: "in_2", subscription: "sub_1" });
  expect(await isPremium()).toBe(true);
});

test("a late notice about an old card does not bring it back", async () => {
  await refused();
  await changeCard();
  const old = { ...stripe.keepCard("pm_old") };
  await changeCard();
  await back(stripe.keepCard("pm_new").id);
  expect(await receive("checkout.session.completed", old)).toBe(200);
  expect(stripe.subscriptions[0].default_payment_method).toBe("pm_new");
});

test("a card that arrives after the subscription ended is left alone, and Stripe is not asked to repeat the notice", async () => {
  await refused();
  await changeCard();
  const session = stripe.keepCard("pm_new");
  await stop();
  expect(await receive("checkout.session.completed", { ...session })).toBe(200);
  expect(stripe.subscriptions[0].default_payment_method).toBeUndefined();
});

test("when every try on the card failed the subscription ends, and buying again works", async () => {
  await refused();
  subscription("unpaid");
  await changed("updated");
  expect(stripe.subscriptions[0].status).toBe("canceled");
  expect((await checkout()).status).toBe(200);
});

/** On a page of Stripe that is not ours, which keeps the card on the customer. */
function keepOnCustomer(card: string) {
  stripe.wallet.push(card);
  stripe.customers.push({ id: "cus_ana", email: null, card });
}

test.each(["customer.updated", "invoice.payment_failed"])("a card kept on the customer reaches the subscription with %s, and pays once", async (type) => {
  await refused();
  stripe.wallet.push("pm_old");
  stripe.subscriptions[0].default_payment_method = "pm_old";
  keepOnCustomer("pm_new");

  const notice = () => receive(type, type === "customer.updated" ? { id: "cus_ana" } : { id: "in_2", subscription: "sub_1" });
  expect(await notice()).toBe(200);
  expect(stripe.subscriptions[0].default_payment_method).toBe("pm_new");
  expect(await isPremium()).toBe(true);
  expect(await notice()).toBe(200);
  expect(stripe.writes.filter((write) => write.endsWith("/pay"))).toHaveLength(1);
});

test("when Stripe fails in the middle of a change of card, the notice that it repeats finishes it", async () => {
  await refused();
  stripe.wallet.push("pm_old");
  stripe.subscriptions[0].default_payment_method = "pm_old";
  keepOnCustomer("pm_new");
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    stripe.down = input.endsWith("/pay");
    return stripe.fetch(input, init);
  });
  expect(await receive("customer.updated", { id: "cus_ana" })).toBe(500);

  stripe.down = false;
  vi.stubGlobal("fetch", stripe.fetch.bind(stripe));
  expect(await receive("customer.updated", { id: "cus_ana" })).toBe(200);
  expect(stripe.subscriptions[0].default_payment_method).toBe("pm_new");
  expect(await isPremium()).toBe(true);
});

test("an older card of the customer does not replace the one chosen after it", async () => {
  await refused();
  keepOnCustomer("pm_older");
  await changeCard();
  await back(stripe.keepCard("pm_new").id);
  expect(await receive("customer.updated", { id: "cus_ana" })).toBe(200);
  expect(stripe.subscriptions[0].default_payment_method).toBe("pm_new");
});

test("a late notice about a card changed here does not replace the one changed at Stripe", async () => {
  await refused();
  await changeCard();
  const session = { ...stripe.keepCard("pm_here") };
  await back(session.id);
  stripe.wallet.push("pm_at_stripe");
  stripe.subscriptions[0].default_payment_method = "pm_at_stripe";
  expect(await receive("checkout.session.completed", session)).toBe(200);
  expect(stripe.subscriptions[0].default_payment_method).toBe("pm_at_stripe");
});

test.each(["unpaid", "past_due"])("a subscription of the other business that is %s is neither cancelled nor charged", async (status) => {
  stripe.subscriptions.push({ id: "sub_other", customer: "cus_other", status, metadata: {}, default_payment_method: "pm_1" });
  stripe.wallet.push("pm_1", "pm_2");
  stripe.customers.push({ id: "cus_other", email: null, card: "pm_2" });
  stripe.invoices.push({ id: "in_other", subscription: "sub_other", payment_intent: "pi_other", amount_paid: 0, status: "open" });
  expect(await changed("updated", "sub_other")).toBe(200);
  expect(await receive("customer.updated", { id: "cus_other" })).toBe(200);
  stripe.sessions.push({ id: "cs_other", customer: "cus_other", status: "open", url: "" });
  expect(await receive("checkout.session.completed", { ...stripe.keepCard("pm_3"), mode: "setup", metadata: { subscription_id: "sub_other" } })).toBe(200);
  expect(stripe.writes).toEqual([]);
  expect(stripe.subscriptions[0].status).toBe(status);
});

test("the page takes only cards, it and the card statement say FunSona, and the product is made only once", async () => {
  await checkout(ana, "month");
  await checkout(await api.createUser(), "year");
  expect(stripe.products).toEqual([expect.objectContaining({ id: "funsona_premium", statement_descriptor: "FUNSONA" })]);
  for (const { form } of stripe.sessions) {
    expect(form).toMatchObject({
      "line_items[0][price_data][product]": "funsona_premium",
      "branding_settings[display_name]": "FunSona",
      "payment_method_types[0]": "card",
      "subscription_data[billing_mode][type]": "classic",
    });
  }

  subscription("active");
  await paid();
  await changeCard();
  expect(stripe.sessions[0].form).toMatchObject({ mode: "setup", "branding_settings[display_name]": "FunSona", "payment_method_types[0]": "card" });
  expect(stripe.sessions[0].form).not.toHaveProperty("subscription_data[billing_mode][type]");
});

test("the log of the day says whether the key works, and shows none of it", async () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  await reportStripeKey(api.env);
  expect(log.mock.calls).toEqual([["stripe key", { live: false, account: "abcd" }]]);
  stripe.down = true;
  await reportStripeKey(api.env);
  expect(error.mock.calls).toEqual([["stripe key refused", { type: "StripeAPIError" }]]);
});
