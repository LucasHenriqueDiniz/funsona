import { useEffect, useState } from "react";
import { money, PLANS, REFUND_DAYS, type Plan } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";

// R$ 39 and R$ 4,90: without cents when there are none.
const price = (cents: number) => money(cents).replace(/,00$/, "");

/** The price by month and the way to the checkout, and the year for whoever prefers it. */
export default function PremiumCheckout({ signedIn }: { signedIn: boolean }) {
  const [leaving, setLeaving] = useState<Plan | null>(null);
  const [error, setError] = useState("");
  // Back from Stripe with the browser's own button, the page may return as it was left.
  useEffect(() => {
    const back = (event: PageTransitionEvent) => event.persisted && setLeaving(null);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);

  async function buy(plan: Plan) {
    if (!signedIn) {
      window.location.href = `/login?redirect=${encodeURIComponent("/premium#preco")}`;
      return;
    }
    setLeaving(plan);
    setError("");
    const { data, error } = await apiFetch<{ url: string }>("/stripe/checkout", { method: "POST", auth: "required", body: JSON.stringify({ plan }) });
    if (data?.url) window.location.href = data.url;
    else {
      setError(error || "Não deu para abrir o pagamento agora. Tente de novo.");
      setLeaving(null);
    }
  }

  return (
    <div>
      <p className="price-value"><span>R$</span><strong className="title">{price(PLANS.month.cents).replace(/^R\$\s*/, "")}</strong><span>{PLANS.month.every}</span></p>
      <button type="button" className="btn price-buy" disabled={leaving !== null} onClick={() => void buy("month")}>{leaving === "month" ? "Abrindo o pagamento…" : signedIn ? "Assinar por mês" : "Entrar e assinar"}</button>
      <button type="button" className="price-year" disabled={leaving !== null} onClick={() => void buy("year")}>
        {leaving === "year" ? "Abrindo o pagamento…" : <><span>Ou {price(PLANS.year.cents)} por ano</span> <span>dá {money(PLANS.year.cents / 12)} por mês</span></>}
      </button>
      {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
      <p className="mt-4 leading-snug">Arrependeu? Em até {REFUND_DAYS} dias devolvemos o valor inteiro.</p>
    </div>
  );
}
