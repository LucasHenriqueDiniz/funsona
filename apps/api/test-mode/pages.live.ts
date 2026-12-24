import { createServer } from "node:http";
import { expect, test } from "vitest";
import { PLANS, type CardChanged, type Plan } from "@funsona/shared";
import type { TestUser } from "../src/test/api.js";
import { DAY, usePremiumAtStripe } from "./stripe.js";
import { stepsPage, type Step } from "./steps-page.js";

const at = usePremiumAtStripe();

/** Where the API sends somebody who comes back from Stripe, outside production. */
const PORT = 4321;

/** Stripe only writes to somebody of its account in test mode, so this one is of the owner. */
const EMAIL = process.env.STRIPE_TEST_EMAIL?.trim() ?? "";

const chargesOf = async (customer: string) => (await at.stripe.charges.list({ customer, limit: 100 })).data.reverse();

/** Buys on Stripe's page. Premium must not come before the payment is done. */
async function purchase(plan: Plan, daysAgo?: number) {
  const { user, customer, clock } = await at.person(daysAgo);
  const { data, error } = await at.ask<{ url: string }>(user, "/stripe/checkout", { plan });
  if (!data) throw new Error(error);
  return {
    user,
    customer,
    clock,
    url: data.url,
    async done() {
      const premium = await at.isPremium(user);
      const { data: [session] } = await at.stripe.checkout.sessions.list({ customer, limit: 1 });
      expect(premium && session.status === "open", "Premium before the payment").toBe(false);
      return premium;
    },
  };
}

async function cardPage(user: TestUser) {
  const { data, error } = await at.ask<{ url: string }>(user, "/stripe/card", {});
  if (!data) throw new Error(error);
  return data.url;
}

const paidAgain = async (user: TestUser) => (await at.isPremium(user)) && !(await at.ask(user, "/stripe/subscription")).data?.refused;

/** The pages of Stripe, which are made to refuse a robot: a person fills them in, with the cards of the test mode, and this checks what
 *  each one did. It serves the list of steps, and gives Stripe an address to come back to. */
test("the pages of Stripe, filled in by a person", async () => {
  expect(EMAIL, "STRIPE_TEST_EMAIL").toContain("@");
  const [month, year, bank, [good, confirm, mailed]] = await Promise.all([
    purchase("month", 0),
    purchase("year"),
    purchase("month"),
    Promise.all([at.refused(), at.refused(), at.refused(EMAIL)]),
  ]);

  const steps: Step[] = [
    {
      title: "Comprar por mês",
      todo: "Confira se a página diz FunSona e R$ 4,90 por mês, e se só aceita cartão (Google Pay e Apple Pay podem aparecer; boleto e Pix, não). Depois pague.",
      cards: ["4242 4242 4242 4242"],
      url: month.url,
      done: month.done,
      async check() {
        const { data: [session] } = await at.stripe.checkout.sessions.list({ customer: month.customer, limit: 1 });
        expect(session.payment_method_types, "only cards").toEqual(["card"]);
        const { data: [bought] } = await at.stripe.subscriptions.list({ customer: month.customer, limit: 1 });
        // What the pages of the e-mails may offer later. Null means whatever is on in the dashboard.
        console.log("The subscription takes", bought.payment_settings?.payment_method_types ?? null);
        const [charge] = await chargesOf(month.customer);
        expect(charge).toMatchObject({ amount: PLANS.month.cents, currency: "brl", calculated_statement_descriptor: "FUNSONA" });
        const before = (await at.ask(month.user, "/stripe/subscription")).data!;
        expect(before).toMatchObject({ plan: "month", amount: PLANS.month.cents, refused: false });
        await at.pass(month.clock!, 32 * DAY);
        expect(await at.isPremium(month.user), "Premium after the renewal").toBe(true);
        expect((await at.ask(month.user, "/stripe/subscription")).data!.renews_at > before.renews_at, "a new date").toBe(true);
      },
    },
    {
      title: "Comprar por ano, com um cartão recusado antes",
      todo: "Pague com o primeiro cartão: a página tem de recusar. Na mesma página, pague com o segundo.",
      cards: ["4000 0000 0000 0002", "4242 4242 4242 4242"],
      url: year.url,
      done: year.done,
      async check() {
        expect((await chargesOf(year.customer)).map(({ status }) => status)).toEqual(["failed", "succeeded"]);
        expect((await at.ask(year.user, "/stripe/subscription")).data).toMatchObject({ plan: "year", amount: PLANS.year.cents });
        expect(await at.ask(year.user, "/stripe/cancel", { refund: true })).toMatchObject({ status: 200, data: null });
        expect((await chargesOf(year.customer)).at(-1)).toMatchObject({ amount_refunded: PLANS.year.cents });
        expect(await at.isPremium(year.user), "Premium after the refund").toBe(false);
      },
    },
    {
      title: "Comprar com confirmação do banco",
      todo: "Pague. Vai abrir uma janela de banco de mentira: aperte Complete.",
      cards: ["4000 0000 0000 3220"],
      url: bank.url,
      done: bank.done,
      async check() {
        const charge = (await chargesOf(bank.customer)).at(-1);
        expect(charge?.payment_method_details?.card?.three_d_secure, "the bank was asked").toBeTruthy();
        const deleted = await at.api.request("/api/users/me", { method: "DELETE", as: bank.user });
        expect(deleted.status, "deleting the account").toBe(200);
        const { data } = await at.stripe.subscriptions.list({ customer: bank.customer, status: "all" });
        expect(data.map(({ status }) => status)).toEqual(["canceled"]);
      },
    },
    {
      title: "Trocar o cartão recusado",
      todo: "Esta página não cobra nada, só guarda o cartão novo.",
      cards: ["4242 4242 4242 4242"],
      url: await cardPage(good.user),
      done: () => paidAgain(good.user),
    },
    {
      title: "Trocar por um cartão que o banco sempre confirma",
      todo: "Guarde o cartão e aperte Complete. Na volta, abra a página de confirmar e aperte de novo.",
      cards: ["4000 0027 6000 3184"],
      url: await cardPage(confirm.user),
      done: () => paidAgain(confirm.user),
    },
    {
      title: "Trocar o cartão pelo e-mail da Stripe",
      todo: `A Stripe mandou um e-mail de pagamento recusado para ${EMAIL}. Abra o e-mail, aperte o botão dele e troque o cartão na página que abrir. Se o e-mail não chegar, pule este.`,
      cards: ["4242 4242 4242 4242"],
      done: () => paidAgain(mailed.user),
      async check() {
        const { default_payment_method: own } = await at.stripe.subscriptions.retrieve(mailed.subscription);
        const customer = await at.stripe.customers.retrieve(mailed.customer);
        const theirs = customer.deleted ? null : customer.invoice_settings.default_payment_method;
        console.log(`The page of the e-mail kept the card ${theirs && theirs === own ? "on the customer" : "on the subscription"}`);
        const paid = (await chargesOf(mailed.customer)).filter(({ status }) => status === "succeeded");
        expect(paid, "the first month and the renewal, once each").toHaveLength(2);
        await at.pass(mailed.clock, 32 * DAY);
        expect(await at.isPremium(mailed.user), "Premium after the next renewal").toBe(true);
      },
    },
  ];

  let left = false;
  const server = createServer(async (request, response) => {
    const { pathname, searchParams } = new URL(request.url!, `http://localhost:${PORT}`);
    const html = (body: string) => response.setHeader("Content-Type", "text/html; charset=utf-8").end(body);
    try {
      if (pathname === "/state") return void response.setHeader("Content-Type", "application/json").end(JSON.stringify(steps.map(({ state, error }) => ({ state, error }))));
      if (pathname === "/end" && request.method === "POST") {
        left = true;
        return void response.end();
      }
      if (pathname === "/") return void html(stepsPage(steps));

      // Back from Stripe. For a change of card, what Settings does.
      const session = searchParams.get("card");
      let bankPage: string | null = null;
      if (session) {
        const { customer } = await at.stripe.checkout.sessions.retrieve(session);
        const { data, error } = await at.ask<CardChanged>(at.people.get(customer as string)!, "/stripe/card/done", { session });
        if (error) return void html(`<h1>${error}</h1>`);
        bankPage = data?.confirm ?? null;
      }
      const next = bankPage ? `<p>Seu banco pede que você confirme a cobrança.</p><p><a href="${bankPage}">Confirmar pagamento</a></p>` : "<p>Pode fechar esta aba e voltar para a lista.</p>";
      html(`<!doctype html><meta name="viewport" content="width=device-width"><title>Teste do Premium</title><body style="font:20px system-ui;padding:2rem">${next}`);
    } catch (err) {
      console.error(err);
      response.statusCode = 500;
      html("<h1>Deu erro aqui. Pode fechar esta aba e seguir para o próximo.</h1>");
    }
  });
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(PORT, "127.0.0.1", resolve));
  console.log(`READY: http://localhost:${PORT}`);

  const checks: Promise<void>[] = [];
  while (!left && steps.some(({ state }) => !state)) {
    await at.deliver();
    for (const step of steps) {
      if (step.state || !(await step.done())) continue;
      step.state = "checking";
      checks.push(
        (step.check?.() ?? Promise.resolve()).then(
          () => void (step.state = "ok"),
          (err: Error) => void Object.assign(step, { state: "failed", error: err.message })
        )
      );
    }
  }
  await Promise.all(checks);
  await at.deliver();
  // The page asks for the state every two seconds, and shows the last one before this goes away.
  await new Promise((resolve) => setTimeout(resolve, 5000));
  server.close();
  server.closeAllConnections();

  for (const { title, state, error } of steps) console.log(`${state ?? "not done"}: ${title}${error ? `\n${error}` : ""}`);
  expect(steps.filter(({ state }) => state !== "ok").map(({ title }) => title)).toEqual([]);
});
