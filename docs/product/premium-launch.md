# Opening the Premium sale

What is missing to sell FunSona Premium (R$ 4,90 a month or R$ 39 a year), who does each part, and how to prove it before
charging anybody. The code is ready and off sale: `PREMIUM_SALES = "off"` in `apps/api/wrangler.toml`. **Only the owner
turns it on**, and only after the last table here is done.

Checked on 2026-12-24 against the code, the production database (counts only) and Stripe's documentation. Dashboard names are the
English ones.

## How it is today

| | |
|---|---|
| products and prices | **none to create.** The API makes the product `funsona_premium` in the first purchase and sends price and interval with each one. The values live in `packages/shared/src/premium.ts` |
| the account | active for payments and payouts, with nothing pending (looked at on 2026-12-24). **Another business of the owner uses it**, so its settings are not only FunSona's |
| names | the account's are of the other business and stay. FunSona's come from the code: `FUNSONA` on the card statement, by the product, and "FunSona" on the payment page (`openPage()`) |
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
| 4 | Turn on `customer.subscription.updated` in the webhook that exists, `funsona-premium`. It has the other two of the three events below. Keep its address, secret and version | [Workbench > Webhooks](https://dashboard.stripe.com/webhooks) |
| 5 | See whether the Worker has the secret of this webhook: a delivery answered 200 since December 2026 proves it. If they are 400, give the agent the secret (*Reveal secret*, `whsec_…`) in the private card it opens, never in the chat | the same page |
| 6 | ~~Name on the card statement~~ Not here: it would change the other business too. The code says it | |
| 7 | Receipts by e-mail: *Successful payments* and *Refunds* | [Settings > Customer emails](https://dashboard.stripe.com/settings/emails) |
| 8 | Notices of the subscription: *card payments fail*, *upcoming renewals*, *expiring cards*. Where it asks for the page the e-mail opens, choose your own page and give `https://funsona.com/settings#assinatura` | [Settings > Billing > Automatic](https://dashboard.stripe.com/settings/billing/automatic) |
| 9 | When every new try of a refused card fails: *cancel the subscription* | [Settings > Billing > Subscriptions](https://dashboard.stripe.com/settings/billing/subscriptions) |
| 10 | Talk to an accountant, with the questions below | |
| 11 | Decide which name, CPF or CNPJ and address the site shows. The [e-commerce decree](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm), article 2, asks who sells to show them in plain sight, and today the site shows none | |
| 12 | Say yes, with the day | |

**The three events:** `checkout.session.completed`, `customer.subscription.updated` and `customer.subscription.deleted`. The API
never believes what an event says: it asks Stripe how the subscription is. That is why the `invoice.*` ones are not needed: paid
or refused, a renewal also changes the subscription. Steps 7 to 9 are of the whole account, so they reach the other business too.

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
| 4 | The whole purchase in test mode, with the table below | it needs a test key of the account, by the private card |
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
more row of the table below. The checkout names no payment method, so what is turned on there may show up by itself: **leave Pix and
Boleto off until they are tested**.

## The test, in test mode

On a copy of the API with test keys and a database of its own, never on production. Stripe sends no receipt by e-mail
in test mode: those are seen in the real purchase.

| | how | what has to happen |
|---|---|---|
| buy by month and by year | card `4242 4242 4242 4242` | the page says FunSona. Premium at once, the pieces open, the right price and date in Settings |
| the name on the statement | the payment of that purchase, in the dashboard | its statement descriptor is `FUNSONA` |
| buy with a bank confirmation | `4000 0000 0000 3220` | Premium only after the confirmation |
| card refused in the purchase | `4000 0000 0000 0002` | no Premium, and buying again works |
| two tabs, one on each plan | both at the same time | one payment opens, the other says why not |
| renewal | a customer on a [test clock](https://docs.stripe.com/billing/testing/test-clocks), one month ahead | Premium goes on, with a new date |
| card refused in the renewal | buy with `4242…`, *Trocar cartão* to `4000 0000 0000 0341`, move the clock | Premium stops, Settings says why, and a new card brings it back |
| the new card is refused too | the same, with `4000 0000 0000 0341` again | Settings says so, and Premium stays off |
| cancel with the card refused | in Settings | the subscription ends at once, and the refused charge is not tried again |
| cancel | in Settings, then move the clock to the end | Premium until the day, then gone. What was equipped comes back on a new purchase |
| refund within 7 days | in Settings | the whole value back, Premium ends at once |
| ask for a refund on day 8 | move the clock | refused, and nothing is cancelled |
| delete the account while paying | in Settings | the subscription is cancelled too |

The guides on test clocks do not say whether the checkout page accepts a customer that is on one. If it does not, the
subscription of those rows is created by the API, with the same metadata.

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
