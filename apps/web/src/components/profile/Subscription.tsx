import { useEffect, useRef, useState } from "react";
import { money, type CardChanged, type SubscriptionState } from "@funsona/shared";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { locale, say, to } from "@/lib/say";

const day = (value: string) => new Date(value).toLocaleDateString(locale(), { day: "numeric", month: "long", year: "numeric" });

/** The subscription: what is paid, until when, and the way out. */
export default function Subscription({ onSale }: { onSale: boolean }) {
  const [state, setState] = useState<SubscriptionState | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<"cancel" | "refund" | "resume" | "card" | null>(null);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    void start();
    // The Back button brings this page as it was left, with the button still waiting.
    const again = (event: PageTransitionEvent) => event.persisted && setBusy(null);
    window.addEventListener("pageshow", again);
    return () => window.removeEventListener("pageshow", again);
  }, []);

  /** Back from the page that changes the card, the address says which one it was. */
  async function start() {
    const session = new URLSearchParams(location.search).get("card");
    if (session) {
      history.replaceState(history.state, "", location.pathname + location.hash);
      const res = await apiFetch<CardChanged>("/stripe/card/done", { method: "POST", auth: "required", body: JSON.stringify({ session }) });
      if (res.data) {
        setState(res.data);
        setConfirm(res.data.confirm);
        if (res.data.confirm) setNews(say("Seu banco pede que você confirme a cobrança."));
        else if (res.data.refused) setError(say("O cartão novo também foi recusado. Tente outro, ou fale com o seu banco."));
        else setNews(say("Cartão trocado. Seu Premium está em dia."));
        return;
      }
      setError(res.error ?? say("O cartão não foi trocado. Tente de novo."));
    }
    const res = await apiFetch<SubscriptionState>("/stripe/subscription", { auth: "required" });
    setState(res.data ?? null);
    setFailed(Boolean(res.error));
  }

  async function changeCard() {
    setBusy("card");
    setError("");
    setNews("");
    const res = await apiFetch<{ url: string }>("/stripe/card", { method: "POST", auth: "required" });
    if (res.data?.url) return location.assign(res.data.url);
    setBusy(null);
    setError(res.error ?? say("Não deu para abrir a troca de cartão. Tente de novo."));
  }

  async function change(what: "cancel" | "refund" | "resume") {
    setBusy(what);
    setError("");
    setNews("");
    const res = await apiFetch<SubscriptionState>(`/stripe/${what === "resume" ? "resume" : "cancel"}`, { method: "POST", auth: "required", body: JSON.stringify({ refund: what === "refund" }) });
    setBusy(null);
    if (res.error) return setError(res.error);
    setState(res.data ?? null);
    dialog.current?.close();
  }

  if (state === undefined) return <span className="bone block h-32 rounded-[1.25rem]" role="status" aria-label={say("Carregando…")} />;
  if (failed) return <p className="text-lg text-[var(--color-text-secondary)]">{say("Não deu para ver sua assinatura agora. Recarregue a página.")}</p>;
  if (!state) {
    return (
      <>
        <p className="text-lg leading-snug text-[var(--color-text-secondary)]">{onSale ? say("Você usa o FunSona de graça. O Premium muda como você aparece e te dá mais controle sobre os seus quizzes.") : say("Você usa o FunSona de graça. O Premium não está à venda no momento.")}</p>
        <a href={to("/premium")} className="btn btn-quiet mt-4">{say("Ver o Premium")}</a>
      </>
    );
  }

  const { plan, amount, renews_at, ends_at, refund_until, refused } = state;
  const refundable = Boolean(refund_until && new Date(refund_until) > new Date());
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[1.25rem] bg-[var(--box)] p-5">
        <Icon name="star" className={`h-9 w-9 shrink-0 ${refused ? "text-[var(--color-text-secondary)]" : "text-[var(--color-earned)]"}`} />
        <div className="min-w-0 flex-1 basis-48">
          <p className="text-xl font-bold">{refused ? (confirm ? say("Falta confirmar") : say("Pagamento recusado")) : (plan === "year" ? say("Premium anual") : say("Premium mensal"))}</p>
          <p className="text-[var(--color-text-secondary)]">
            {refused
              ? confirm ? say("A cobrança de {0} espera a sua confirmação. Depois dela, o Premium volta.", money(amount)) : say("A cobrança de {0} não passou, e o Premium parou. Com outro cartão, ele volta na hora.", money(amount))
              : ends_at ? say("Cancelado. Continua até {0}, sem nova cobrança.", day(ends_at)) : say("Renova em {0} por {1}.", day(renews_at), money(amount))}
          </p>
        </div>
        {confirm
          ? <a href={confirm} className="btn btn-play max-sm:w-full">{say("Confirmar pagamento")}</a>
          : refused
          ? <button type="button" className="btn btn-play max-sm:w-full" disabled={busy !== null} onClick={() => void changeCard()}>{busy === "card" ? say("Abrindo…") : say("Trocar cartão")}</button>
          : ends_at && <button type="button" className="btn btn-play" disabled={busy !== null} onClick={() => void change("resume")}>{busy === "resume" ? say("Voltando…") : say("Continuar assinando")}</button>}
      </div>
      <p className="mt-3 font-semibold empty:hidden" role="status">{news}</p>
      {(refused || !ends_at) && (
        <div className="mt-3 flex flex-wrap gap-2.5">
          {(!refused || confirm) && <button type="button" className="btn btn-quiet max-sm:w-full" disabled={busy !== null} onClick={() => void changeCard()}>{busy === "card" ? say("Abrindo…") : say("Trocar cartão")}</button>}
          <button type="button" className="btn btn-quiet max-sm:w-full" onClick={() => dialog.current?.showModal()}>{say("Cancelar assinatura")}</button>
        </div>
      )}
      {!ends_at && !refused && <p className="mt-3 leading-snug text-[var(--color-text-secondary)]">{say("Se cancelar, você continua Premium até o fim do período que já pagou e não é cobrado de novo.")}</p>}
      {!dialog.current?.open && <div className="mt-3"><FormError>{error}</FormError></div>}

      <dialog ref={dialog} className="sheet" aria-labelledby="cancelar" onClose={() => setError("")} onClick={(event) => event.target === dialog.current && dialog.current?.close()}>
        <div className="p-6 sm:p-7">
          <h2 id="cancelar" className="title text-[2.6rem]">{say("Cancelar o Premium?")}</h2>
          <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">{refused ? say("A assinatura termina agora, e a cobrança recusada não é tentada de novo.") : say("Você continua Premium até {0} e não é cobrado de novo. O valor do período em andamento não volta em parte.", day(renews_at))} {say("O que você equipou fica guardado, caso volte.")}</p>
          <div className="mt-6 grid gap-2.5">
            <button type="button" className="btn btn-bad" disabled={busy !== null} onClick={() => void change("cancel")}>{busy === "cancel" ? say("Cancelando…") : say("Cancelar assinatura")}</button>
            {refundable && <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => void change("refund")}>{busy === "refund" ? say("Devolvendo…") : say("Cancelar e receber {0} de volta", money(amount))}</button>}
            <button type="button" className="act justify-center" onClick={() => dialog.current?.close()}>{refused ? say("Voltar") : say("Continuar Premium")}</button>
          </div>
          {!refused && (
            <p className="mt-4 leading-snug text-[var(--color-text-secondary)]">
              {refundable
                ? <>{say("O dinheiro de volta vale até")} {day(refund_until!)}{say(". Com ele, o Premium termina na hora.")}</>
                : <>{say("Precisa de um reembolso? Escreva pelo")} <a href={to("/contact")} className="link">{say("Contato")}</a>{say(". A gente avalia caso a caso.")}</>}
            </p>
          )}
          <div className="mt-3"><FormError>{error}</FormError></div>
        </div>
      </dialog>
    </>
  );
}
