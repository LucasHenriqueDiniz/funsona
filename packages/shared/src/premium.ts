/** The Premium plans. The page shows these prices and the API charges them. */
export const PLANS = {
  month: { cents: 490, interval: "month", label: "Por mês", every: "por mês" },
  year: { cents: 3900, interval: "year", label: "Por ano", every: "por ano" },
} as const;
export type Plan = keyof typeof PLANS;

export const money = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** The days in which somebody who subscribed gets the money back, by article 49 of the consumer code. */
export const REFUND_DAYS = 7;

/** A subscription, as its owner sees it. */
export interface SubscriptionState {
  plan: Plan;
  /** What each renewal costs, in cents of real. */
  amount: number;
  renews_at: string;
  /** Set once it is cancelled: Premium goes on until then. */
  ends_at: string | null;
  /** Until when the money comes back in full. Null once those days are over. */
  refund_until: string | null;
  /** The last renewal was not paid: Premium is off until a card goes through. */
  refused: boolean;
}

/** After a change of card. `confirm` is the page where the bank wants the person to confirm the charge. */
export type CardChanged = SubscriptionState & { confirm: string | null };
