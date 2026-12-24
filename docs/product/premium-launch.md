# Opening the Premium sale

What is missing to sell FunSona Premium (R$ 4,90 a month or R$ 39 a year), who does each part, and how to prove it before
charging anybody. The code is ready and off sale: `PREMIUM_SALES = "off"` in `apps/api/wrangler.toml`. **Only the owner
turns it on**, and only after the last table here is done.

Checked on 2026-12-24 against the code, the production database (counts only) and Stripe's documentation. Dashboard names are the
English ones.

## How it is today

| | |
|---|---|
| products and prices | **none to create.** The first purchase makes the product `funsona_premium` at Stripe. The checkout sends price and interval with each purchase (`price_data` in `apps/api/src/routes/stripe.ts`), and the values live in `packages/shared/src/premium.ts` |
| the account | active for payments and payouts, with nothing pending (looked at on 2026-12-24). **Another business of the owner uses it**, so its settings are not only FunSona's |
| names | the account says "FunSona" on the payment page, `FUNSONA` on the card statement and support@funsona.com for support, since 2026-12-24. The other business shows them too. The code says FunSona by itself as well (see [Names](#names)), so the account can go back to a neutral name once the test proves it |
| payment methods | the code takes only cards, whatever is on in the dashboard: [`payment_method_types`](https://docs.stripe.com/payments/payment-methods/integration-options#restrict-payment-methods-in-code), the name of this in the version that the payment page uses. Apple Pay and Google Pay [come with cards](https://docs.stripe.com/payments/save-and-reuse). Boleto and Pix stay out: Premium was not made to wait for a payment |
| the Worker's secrets | `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` exist. Their names are all that was read: whether they are live, and of this account, is the owner's check 2 |
| who pays the old R$ 19,90 | nobody: 0 at the site, and no subscription and no customer at Stripe either (looked at on 2026-12-24) |
| cancel, take back and refund | done by the person in Settings. The refund is in full, within 7 days, and ends Premium at once |
| card refused in a renewal | Premium stops and Settings says why. *Trocar cartão* opens a Stripe page that keeps the new card; the site puts it on the subscription and charges on it what was refused, and Premium comes back. It needs nothing turned on in the dashboard |
| fees, on a domestic card | 3,99% + R$ 0,39, plus 0,7% of Billing (the price page lists them apart and does not say that they add up; this assumes so). Of R$ 4,90 about R$ 4,28 is left; of R$ 39, about R$ 36,78. **A refund does not bring the fee back**, and a dispute costs R$ 55 |
| when the money arrives | domestic cards: 30 days after the payment, then a daily automatic payout |

## What the owner does

At [dashboard.stripe.com](https://dashboard.stripe.com), with the test mode **off**. About half an hour, plus whatever
Stripe takes to review documents.

| # | what | where |
|---|---|---|
| 1 | ~~See whether anybody ever paid~~ Done on 2026-12-24: nobody | |
| 2 | See whether the key in use is the live one: the row of the `sk_live_` or `rk_live_` key says when it was last used. Opening Settings on funsona.com while signed in uses it | [Developers > API keys](https://dashboard.stripe.com/apikeys) |
| 3 | ~~See whether the account may receive~~ Done on 2026-12-24: it may | |
| 4 | ~~The events of the webhook~~ Done on 2026-12-24: `funsona-premium` sends the six below, with the same secret | |
| 5 | See whether the Worker has the secret of this webhook: a delivery answered 200 since December 2026 proves it. If they are 400, give the agent the secret (*Reveal secret*, `whsec_…`) in the private card it opens, never in the chat. There was none on 2026-12-24. To make one without selling anything: an invoice to the owner's own e-mail, [marked as paid outside of Stripe](https://docs.stripe.com/api/events/types#event_types-invoice.paid), sends `invoice.paid` and charges nobody | [Developers > Webhooks](https://dashboard.stripe.com/webhooks) |
| 6 | ~~Name on the card statement~~ Done on 2026-12-24 | |
| 7 | ~~Receipts by e-mail~~ Done on 2026-12-24: payments and refunds | |
| 8 | Notices of the subscription. *Card payments fail* is on since 2026-12-24, and its e-mail opens a page of Stripe that changes the card (see below). Missing: *upcoming renewals*, which matters for the yearly plan, and *expiring cards* | [Settings > Billing > Automatic](https://dashboard.stripe.com/settings/billing/automatic) |
| 9 | ~~What happens when every new try of a refused card fails~~ Looked at on 2026-12-24: the subscription is cancelled, and it stays past due until then, which is what the API expects | |
| 10 | Talk to an accountant, with the questions below | |
| 11 | Decide which name, CPF or CNPJ and address the site shows. The [e-commerce decree](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm), article 2, asks who sells to show them in plain sight, and today the site shows none | |
| 12 | Change the bank account that gets the payouts | [Settings > Payouts](https://dashboard.stripe.com/settings/payouts) |
| 13 | See whether support@funsona.com reaches somebody: a rule for the address that is active, and its destination *Verified*. The site, the receipts and the payment page give this address, and only the MX records were confirmed. Then send a message to it from another address | Cloudflare dashboard > funsona.com > Email > Email Routing > Routing rules |
| 14 | Say yes, with the day | |

**The six events:** `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`,
`customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`. The first, the third and the fourth are the ones that
the API needs. The others do no harm: it never believes what an event says, and asks Stripe how the subscription is.

**A seventh, to turn on:** `customer.updated`, for the card changed on a page of Stripe.
[Stripe says](https://docs.stripe.com/billing/revenue-recovery/customer-emails#link-to-a-stripe-hosted-page) that the page of the
e-mail updates the payment method "for the relevant subscription" and pays what is open, but it does not name the field, and calls the
page a customer portal. The [portal](https://docs.stripe.com/customer-management/portal-deep-links) keeps the card on the customer,
and then [the refused charge goes on being tried on the one of the subscription](https://docs.stripe.com/billing/revenue-recovery/smart-retries).
The API covers both: whenever it looks at a subscription, a newer card of the customer goes to it and pays what is open. Without this
event it only looks when Stripe tries the old card again, which can take days.

Steps 6 to 9 are of the whole account, so they reach the other business too. Its events reach this API, which changes nothing about a
subscription of nobody here.

### Names

What says FunSona with any name on the account, and what does not:

| | who says it |
|---|---|
| the payment page, and the page that changes the card | the code: [`branding_settings`](https://docs.stripe.com/payments/checkout/customization/appearance#branding), in each checkout. It exists [from version `2025-09-30.clover`](https://docs.stripe.com/changelog/clover/2025-09-30/checkout-sessions-branding-settings) of the API, so only this request asks for that version |
| the card statement, in the purchase and in the renewals | the code: the [statement descriptor of the product](https://docs.stripe.com/get-started/account/statement-descriptors#subscriptions-and-invoices), which comes before the one of the account |
| receipts, the notices by e-mail, and the pages that they open | **the account only.** [They use its branding](https://docs.stripe.com/billing/revenue-recovery/customer-emails#configure-emails) |

So a neutral name on the account shows up in the receipt of who bought FunSona. The way out of that is an account for each business: Stripe
[asks for it](https://docs.stripe.com/get-started/account/multiple-accounts) ("you must use separate Stripe accounts for projects,
websites, or businesses that operate independently"), and it can be the same login, document and bank account. While nobody pays yet, the
change is a new key and a new webhook secret in the Worker. After the first subscription it means moving who already pays.

### Questions for the accountant

The agent does not know the answers, and none of them is a guess to make.

- Can I sell this as a person, with my CPF, or do I need a CNPJ? Does MEI cover a subscription to a site, and under which
  activity?
- Do I issue an invoice (NFS-e) for each R$ 4,90, or one for many sales? Stripe does not issue it for me, and its tax tool
  does not cover Brazil.
- What do I pay on what comes in, and is the base the R$ 4,90 or what is left after Stripe's fee?
- How do I record a refund within the 7 days, and a yearly plan paid at once?
- The site also hopes for AdSense income, from abroad. Does that change the choice?

## What the agent does

| # | what | when |
|---|---|---|
| 1 | ~~A way to change the card~~ Done on 2026-12-24, with a [checkout that only keeps the card](https://docs.stripe.com/payments/checkout/subscriptions/update-payment-details). Not with Stripe's customer portal: the portal changes the card of the customer, and [the refused charge is tried on the one of the subscription](https://docs.stripe.com/billing/revenue-recovery/smart-retries) | |
| 2 | The seller's name, document and address on the Premium page, the terms and the footer | after the owner's 11 |
| 3 | Put the webhook secret in the Worker: `wrangler secret put STRIPE_WEBHOOK_SECRET` | after the owner's 5 |
| 4 | The whole purchase in test mode, with `test:stripe` below. Written, not run yet | it needs a test key of the account, by the private card, and the owner for six minutes |
| 5 | The day: `PREMIUM_SALES = "on"` in a PR of its own, merged with the owner's yes | after everything |
| 6 | Follow the first purchase and the first renewal in the logs | after 5 |

### Pix

Not for the first day, and worth it soon after: 1,19% of a Pix against 3,99% + R$ 0,39 of a card, which on R$ 4,90 is R$ 0,06
against R$ 0,59. The money also arrives in 2 days instead of 30.

Whether this account can use it is **unsettled**. Stripe's [Pix](https://docs.stripe.com/payments/pix) and
[subscriptions](https://docs.stripe.com/billing/subscriptions/pix) pages say that a subscription can be paid by Pix Automático,
with Brazil in the list of countries, and [a support page](https://support.stripe.com/questions/how-to-enable-pix-as-a-payment-method-in-brazil)
says that accounts in Brazil only take single Pix payments. The owner sees which one holds in
[Settings > Payment methods](https://dashboard.stripe.com/settings/payment_methods). If it is there, the agent tests it as one
more row of the table below. The checkout only
takes cards, so Pix needs a change in the code (`openPage` in `apps/api/src/lib/subscriptions.ts`), and it does not show up by being turned on there.

## The test, in test mode

```bash
STRIPE_TEST_KEY=sk_test_… STRIPE_TEST_EMAIL=… pnpm --filter @funsona/api test:stripe
```

The API runs over an empty local database and talks to Stripe with a test key, so nothing here reaches production or charges
anybody. `apps/api/test-mode/` has two halves, and `test:stripe pages` or `test:stripe subscriptions` runs one of them.

- **subscriptions** needs nobody, and takes some minutes. It moves
  [test clocks](https://docs.stripe.com/billing/testing/test-clocks) forward to see renewals.
- **pages** needs the owner for about six minutes, at the computer where it runs. Stripe's pages are
  [made to refuse a robot](https://docs.stripe.com/automated-testing), so it prints `READY` and serves a list at
  `http://localhost:4321` with the six pages to open, the card to use in each, and whether it worked. The last one comes by e-mail:
  [in test mode](https://docs.stripe.com/billing/revenue-recovery/customer-emails#test-your-configuration) Stripe only writes to the
  confirmed address of somebody of the account, so `STRIPE_TEST_EMAIL` is the owner's.

No notice of Stripe reaches a local machine: the test reads the events, signs them and posts them to the webhook. So this does not
prove the secret of the production webhook (the owner's 5), and the real purchase does. Stripe sends no receipt by e-mail in test
mode either.

| | half | what has to happen |
|---|---|---|
| buy by month, card `4242…` | pages | the page says FunSona, the statement descriptor is `FUNSONA`, Premium at once, the right price and date, and a renewal a month later |
| buy by year, refused (`…0002`) and then paid | pages | no Premium at the refusal, and the second card works on the same page. Then a refund of the whole value |
| buy with a bank confirmation, `…3220` | pages | Premium only after the confirmation. Then the account is deleted, and the subscription with it |
| change a refused card | pages | Stripe's page keeps the card, what was refused is charged on it, and Premium comes back |
| the new card asks for a confirmation, `…3184` | pages | the API gives the page to confirm, and Premium comes back after it |
| change the card by the e-mail of Stripe | pages | Premium comes back with nobody opening the site, the renewal is paid once, and the next one too. It prints where that page keeps the card |
| a card that a page of Stripe keeps on the customer | subscriptions | it reaches the subscription, and the renewal is paid once |
| renewal | subscriptions | Premium goes on, with a new date |
| card refused in the renewal | subscriptions | Premium stops. Buying again is refused, another refused card changes nothing, a good one brings Premium back and pays the next month |
| cancel with the card refused | subscriptions | it ends at once, and nothing is charged later |
| nobody changes the refused card | subscriptions | it ends when the tries run out (the owner's 9), and buying again works |
| cancel | subscriptions | Premium until the day, then gone. What was equipped comes back on a new purchase |
| refund within 7 days, and on day 8 | subscriptions | the whole value back and Premium off; on day 8 it is denied and nothing is cancelled |
| delete the account while paying | subscriptions | the subscription is cancelled too |
| two tabs, one on each plan | subscriptions | one payment stays open |

## The real purchase, on the day

1. With the sale on, the owner buys the month with their own card: R$ 4,90.
2. Premium shows on the profile in seconds, the receipt arrives by e-mail and the card's app shows `FUNSONA`.
3. In Settings, *Cancelar assinatura* and the money back. Premium ends, and Stripe shows the refund.
4. It costs about R$ 0,60 of fees, which do not come back.

If step 2 fails, `PREMIUM_SALES` goes back to `"off"`: nobody else can buy, and who already pays keeps the ways to cancel.

## Sources

[Inline prices](https://docs.stripe.com/api/checkout/sessions/create) ·
[accounts in Brazil](https://support.stripe.com/questions/brazil-specific-information-to-open-a-stripe-account) ·
[payouts in Brazil](https://support.stripe.com/questions/brazil-specific-payout-schedule-and-payment-availability) ·
[webhooks](https://docs.stripe.com/webhooks) and [their events](https://docs.stripe.com/billing/subscriptions/webhooks) ·
[statement name](https://docs.stripe.com/get-started/account/statement-descriptors) · [receipts](https://docs.stripe.com/receipts) ·
[notices](https://docs.stripe.com/billing/revenue-recovery/customer-emails) ·
[new tries](https://docs.stripe.com/billing/revenue-recovery/smart-retries) · [fees](https://stripe.com/en-br/pricing) ·
[disputes](https://docs.stripe.com/disputes/how-disputes-work) ·
[taxes](https://docs.stripe.com/tax/supported-countries/latin-america-and-caribbean) · [test cards](https://docs.stripe.com/testing)
