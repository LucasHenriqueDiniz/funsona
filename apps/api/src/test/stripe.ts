import Stripe from "stripe";

type Subscription = {
  id: string;
  customer: string;
  status: string;
  metadata: Record<string, string>;
  /** Unix seconds, as in Stripe. An old one by default. */
  created?: number;
  cancel_at_period_end?: boolean;
  default_payment_method?: string;
};
type Session = { id: string; customer: string; status: "open" | "complete" | "expired"; url: string; metadata?: Record<string, string>; amount?: number; mode?: string; setup_intent?: string; form?: Record<string, string> };
type Invoice = { id: string; subscription: string; payment_intent: string; amount_paid: number; status?: "paid" | "open" };

/** Stripe in memory: the calls this API makes, answered the way api.stripe.com answers them. Give `fetch` to
 *  `vi.stubGlobal`, and change `subscriptions` and `sessions` to say what happened over there. */
export function fakeStripe() {
  const subscriptions: Subscription[] = [];
  /** Paid, unless they say something else. */
  const invoices: Invoice[] = [];
  const refunds: string[] = [];
  /** Newest first, as Stripe lists them. */
  const sessions: Session[] = [];
  const customers: { id: string; email: string | null; card?: string }[] = [];
  /** Every card, oldest first. */
  const wallet: string[] = [];
  /** What was sent to create each one. */
  const products: Record<string, string>[] = [];
  /** Cards that a "change card" page kept, by the setup intent that kept them. */
  const cards = new Map<string, string>();
  /** Cards that the bank refuses. */
  const refusedCards = new Set<string>();
  /** Cards whose bank wants the person to confirm each charge. */
  const askingCards = new Set<string>();
  /** Ids of customers deleted in Stripe's dashboard. */
  const deletedCustomers = new Set<string>();
  /** Every request that changed something, in order: "DELETE /v1/subscriptions/sub_1". */
  const writes: string[] = [];
  const answers = new Map<string, { request: string; status: number; body: unknown }>();

  /** Stripe gives the id of a card, and the whole card to who asks with `expand`. */
  const cardFor = (url: URL, field: string, id?: string | null) => {
    if (!id || ![...url.searchParams].some(([name, value]) => name.startsWith("expand") && value === field)) return id ?? null;
    if (!wallet.includes(id)) wallet.push(id);
    return { id, object: "payment_method", created: 1766000000 + wallet.indexOf(id) };
  };

  const list = (data: unknown[]) => ({ object: "list", data, has_more: false });

  function answer(method: string, url: URL, form: URLSearchParams): unknown {
    const [, , resource, ...path] = url.pathname.split("/");
    const customer = url.searchParams.get("customer");
    if (customer && deletedCustomers.has(customer)) return undefined;

    if (resource === "account") return { id: "acct_1234abcd" };
    if (resource === "customers") {
      if (method === "GET") {
        if (deletedCustomers.has(path[0])) return { id: path[0], deleted: true };
        const found = customers.find((c) => c.id === path[0]);
        return found && { ...found, invoice_settings: { default_payment_method: cardFor(url, "invoice_settings.default_payment_method", found.card) } };
      }
      customers.push({ id: `cus_${customers.length + 1}`, email: form.get("email") });
      return customers.at(-1);
    }
    if (resource === "subscriptions") {
      if (path[0] === "search") {
        const userId = url.searchParams.get("query")?.match(/^metadata\['user_id'\]:'(.+)'$/)?.[1];
        return list(subscriptions.filter((s) => s.metadata.user_id === userId));
      }
      const items = { data: [{ price: { unit_amount: 3900, recurring: { interval: "year" } } }] };
      const whole = (s: Subscription) => ({ object: "subscription", created: 1766000000, current_period_end: 1768600000, canceled_at: null, cancel_at_period_end: false, items, ...s, default_payment_method: cardFor(url, "default_payment_method", s.default_payment_method) });
      if (path.length === 0) return list(subscriptions.filter((s) => s.customer === customer && s.status !== "canceled").map(whole));
      const found = subscriptions.find((s) => s.id === path[0]);
      if (found && method === "DELETE") found.status = "canceled";
      if (found && method === "POST" && form.has("cancel_at_period_end")) found.cancel_at_period_end = form.get("cancel_at_period_end") === "true";
      if (found && method === "POST" && form.has("default_payment_method")) found.default_payment_method = form.get("default_payment_method") ?? undefined;
      return found && whole(found);
    }
    if (resource === "invoices") {
      const invoice = invoices.find(({ id }) => id === path[0]);
      if (path[1] === "pay" && invoice) {
        invoice.status = "paid";
        for (const s of subscriptions) if (s.id === invoice.subscription) s.status = "active";
      }
      if (path[0]) return invoice && { hosted_invoice_url: `https://invoice.stripe.com/${invoice.id}`, ...invoice };
      const status = url.searchParams.get("status");
      return list(invoices.filter((one) => one.subscription === url.searchParams.get("subscription") && (!status || (one.status ?? "paid") === status)));
    }
    if (resource === "products") {
      if (method === "POST") products.push(Object.fromEntries(form));
      return products.find(({ id }) => id === (path[0] ?? form.get("id")));
    }
    if (resource === "setup_intents") return { id: path[0], payment_method: cardFor(url, "payment_method", cards.get(path[0])) };
    if (resource === "refunds") {
      refunds.push(form.get("payment_intent") ?? "");
      return { id: `re_${refunds.length}`, status: "succeeded" };
    }
    if (resource === "checkout") {
      const [, id, action] = path;
      if (action === "expire") {
        const session = sessions.find((s) => s.id === id);
        if (session) session.status = "expired";
        return session;
      }
      if (method === "GET" && id) return sessions.find((s) => s.id === id);
      if (method === "GET") {
        const status = url.searchParams.get("status");
        return list(sessions.filter((s) => s.customer === customer && (!status || s.status === status)));
      }
      const next = `cs_${sessions.length + 1}`;
      sessions.unshift({ id: next, customer: form.get("customer") ?? "", status: "open", url: `https://checkout.stripe.com/${next}`, mode: form.get("mode") ?? "", metadata: { plan: form.get("metadata[plan]") ?? "", subscription_id: form.get("metadata[subscription_id]") ?? "" }, amount: Number(form.get("line_items[0][price_data][unit_amount]")), form: Object.fromEntries(form) });
      return sessions[0];
    }
    return undefined;
  }

  return {
    subscriptions,
    invoices,
    wallet,
    /** The payments given back. */
    refunds,
    sessions,
    products,
    customers,
    deletedCustomers,
    refusedCards,
    askingCards,
    writes,
    /** The person typed a card in the last "change card" page. */
    keepCard(card: string) {
      Object.assign(sessions[0], { status: "complete", setup_intent: `seti_${sessions[0].id}` });
      cards.set(`seti_${sessions[0].id}`, card);
      wallet.push(card);
      return sessions[0];
    },
    /** Every call fails while this is true. */
    down: false,
    /** Stripe refuses refunds while this is true: there is no balance for them. */
    noBalance: false,

    async fetch(input: string | URL | Request, init?: RequestInit): Promise<Response> {
      const request = new Request(input, init);
      const url = new URL(request.url);
      if (url.hostname !== "api.stripe.com") throw new Error(`Unexpected request to ${url.origin}`);
      if (this.down) return Response.json({ error: { type: "api_error", message: "Stripe is down" } }, { status: 500 });

      // A repeated idempotency key gets the first answer again, an error too, and only for the same request.
      const key = request.headers.get("Idempotency-Key") ?? crypto.randomUUID();
      const text = await request.text();
      const known = answers.get(key);
      if (known && known.request !== text) return Response.json({ error: { type: "idempotency_error", message: "Keys go with one request" } }, { status: 400 });
      if (known) return Response.json(known.body, { status: known.status });
      const keep = (body: unknown, status = 200) => {
        answers.set(key, { request: text, status, body });
        return Response.json(body, { status });
      };
      if (this.noBalance && url.pathname === "/v1/refunds") return keep({ error: { type: "invalid_request_error", code: "insufficient_funds", message: "Insufficient funds" } }, 400);
      const card = new URLSearchParams(text).get("payment_method");
      if (url.pathname.endsWith("/pay") && card && refusedCards.has(card)) return keep({ error: { type: "card_error", code: "card_declined", message: "Your card was declined." } }, 402);
      if (url.pathname.endsWith("/pay") && card && askingCards.has(card)) return keep({ error: { type: "invalid_request_error", code: "invoice_payment_intent_requires_action", message: "This payment requires additional user action." } }, 400);
      const over = request.method === "POST" && subscriptions.some(({ id, status }) => status === "canceled" && url.pathname === `/v1/subscriptions/${id}`);
      if (over) return keep({ error: { type: "invalid_request_error", message: "A canceled subscription can only update its cancellation_details and metadata." } }, 400);
      if (request.method !== "GET") writes.push(`${request.method} ${url.pathname}`);
      const body = answer(request.method, url, new URLSearchParams(text));
      return body ? keep(body) : keep({ error: { type: "invalid_request_error", code: "resource_missing", message: "No such object" } }, 404);
    },
  };
}

/** The headers and body of a webhook signed with `secret`. */
export function stripeEvent(secret: string, type: string, object: Record<string, unknown>) {
  const body = JSON.stringify({ id: `evt_${crypto.randomUUID()}`, object: "event", type, data: { object } });
  return {
    body,
    headers: { "stripe-signature": new Stripe("sk_test_fake").webhooks.generateTestHeaderString({ payload: body, secret }) },
  };
}
