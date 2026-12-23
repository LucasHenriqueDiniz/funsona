import { useEffect, useRef, useState } from "react";
import { money, type SubscriptionState } from "@funsona/shared";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";

const day = (value: string) => new Date(value).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });

/** The subscription: what is paid, until when, and the way out. */
export default function Subscription({ onSale }: { onSale: boolean }) {
  const [state, setState] = useState<SubscriptionState | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "refund" | "resume" | null>(null);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    void apiFetch<SubscriptionState>("/stripe/subscription", { auth: "required" }).then((res) => {
      setState(res.data ?? null);
      setFailed(Boolean(res.error));
    });
  }, []);

  async function change(what: "cancel" | "refund" | "resume") {
    setBusy(what);
    setError("");
    const res = await apiFetch<SubscriptionState>(`/stripe/${what === "resume" ? "resume" : "cancel"}`, { method: "POST", auth: "required", body: JSON.stringify({ refund: what === "refund" }) });
    setBusy(null);
    if (res.error) return setError(res.error);
    setState(res.data ?? null);
    dialog.current?.close();
  }

  if (state === undefined) return <span className="bone block h-32 rounded-[1.25rem]" role="status" aria-label="Carregando…" />;
  if (failed) return <p className="text-lg text-[var(--color-text-secondary)]">Não deu para ver sua assinatura agora. Recarregue a página.</p>;
  if (!state) {
    return (
      <>
        <p className="text-lg leading-snug text-[var(--color-text-secondary)]">{onSale ? "Você usa o FunSona de graça. O Premium muda como você aparece e te dá mais controle sobre os seus quizzes." : "Você usa o FunSona de graça. O Premium não está à venda no momento."}</p>
        <a href="/premium" className="btn btn-quiet mt-4">Ver o Premium</a>
      </>
    );
  }

  const { plan, amount, renews_at, ends_at, refund_until } = state;
  const refundable = Boolean(refund_until && new Date(refund_until) > new Date());
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[1.25rem] bg-[var(--box)] p-5">
        <Icon name="star" className="h-9 w-9 shrink-0 text-[var(--color-earned)]" />
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-xl font-bold">Premium {plan === "year" ? "anual" : "mensal"}</p>
          <p className="text-[var(--color-text-secondary)]">{ends_at ? `Cancelado. Continua até ${day(ends_at)}, sem nova cobrança.` : `Renova em ${day(renews_at)} por ${money(amount)}.`}</p>
        </div>
        {ends_at
          ? <button type="button" className="btn btn-play" disabled={busy !== null} onClick={() => void change("resume")}>{busy ? "Voltando…" : "Continuar assinando"}</button>
          : <button type="button" className="btn btn-quiet max-sm:w-full" onClick={() => dialog.current?.showModal()}>Cancelar assinatura</button>}
      </div>
      {!ends_at && <p className="mt-3 leading-snug text-[var(--color-text-secondary)]">Se cancelar, você continua Premium até o fim do período que já pagou e não é cobrado de novo.</p>}
      {!dialog.current?.open && <div className="mt-3"><FormError>{error}</FormError></div>}

      <dialog ref={dialog} className="sheet" aria-labelledby="cancelar" onClose={() => setError("")} onClick={(event) => event.target === dialog.current && dialog.current?.close()}>
        <div className="p-6 sm:p-7">
          <h2 id="cancelar" className="title text-[2.6rem]">Cancelar o Premium?</h2>
          <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">Você continua Premium até {day(renews_at)} e não é cobrado de novo. O valor do período em andamento não volta em parte. O que você equipou fica guardado, caso volte.</p>
          <div className="mt-6 grid gap-2.5">
            <button type="button" className="btn btn-bad" disabled={busy !== null} onClick={() => void change("cancel")}>{busy === "cancel" ? "Cancelando…" : "Cancelar assinatura"}</button>
            {refundable && <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => void change("refund")}>{busy === "refund" ? "Devolvendo…" : `Cancelar e receber ${money(amount)} de volta`}</button>}
            <button type="button" className="act justify-center" onClick={() => dialog.current?.close()}>Continuar Premium</button>
          </div>
          <p className="mt-4 leading-snug text-[var(--color-text-secondary)]">
            {refundable
              ? <>O dinheiro de volta vale até {day(refund_until!)}. Com ele, o Premium termina na hora.</>
              : <>Precisa de um reembolso? Escreva pelo <a href="/contact" className="link">Contato</a>. A gente avalia caso a caso.</>}
          </p>
          <div className="mt-3"><FormError>{error}</FormError></div>
        </div>
      </dialog>
    </>
  );
}
