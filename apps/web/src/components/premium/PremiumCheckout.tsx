import { useState } from "react";
import { money, PLANS, type Plan } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";

/** The price, by month or by year, and the way to the checkout. */
export default function PremiumCheckout({ signedIn }: { signedIn: boolean }) {
  const [plan, setPlan] = useState<Plan>("year");
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const { cents, every } = PLANS[plan];
  // R$ 39 and R$ 4,90: without cents when there are none.
  const price = money(cents).replace(/^R\$\s*/, "").replace(/,00$/, "");
  const freeMonths = Math.floor(12 - PLANS.year.cents / PLANS.month.cents);

  async function buy() {
    if (!signedIn) {
      window.location.href = `/login?redirect=${encodeURIComponent("/premium#preco")}`;
      return;
    }
    setLeaving(true);
    setError("");
    const { data, error } = await apiFetch<{ url: string }>("/stripe/checkout", { method: "POST", auth: "required", body: JSON.stringify({ plan }) });
    if (data?.url) window.location.href = data.url;
    else {
      setError(error || "Não deu para abrir o pagamento agora. Tente de novo.");
      setLeaving(false);
    }
  }

  return (
    <div className="price">
      <fieldset className="price-switch">
        <legend className="sr-only">Como pagar</legend>
        {(Object.keys(PLANS) as Plan[]).map((one) => (
          <label key={one}><input type="radio" name="plano" value={one} checked={plan === one} onChange={() => setPlan(one)} />{PLANS[one].label}</label>
        ))}
      </fieldset>
      <p className="price-value" aria-live="polite"><span>R$</span><strong className="title">{price}</strong><span>{every}</span></p>
      <p className="mt-2 font-semibold">{plan === "month" ? "Cobrado todo mês." : `Sai por ${money(PLANS.year.cents / 12)} por mês: ${freeMonths} meses de graça.`}</p>
      <button type="button" className="btn price-buy" disabled={leaving} onClick={() => void buy()}>{leaving ? "Abrindo o pagamento…" : signedIn ? "Assinar" : "Entrar e assinar"}</button>
      {error && <p role="alert" className="mt-3 font-semibold">{error}</p>}
    </div>
  );
}
