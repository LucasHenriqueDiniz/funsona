import { useEffect, useId, useRef, useState } from "react";
import { REPORT_REASONS, type ReportReason } from "@funsona/shared";
import { FormError, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { say, to } from "@/lib/say";

export interface ReportTarget {
  kind: "quiz" | "comment";
  /** Where the API takes the report. */
  path: string;
  /** What is being reported, in words. */
  name: string;
}

/** The report, without leaving the page and without an account. What it says is written only once it opens: it is on every
 *  quiz page, and there it would be text for Google. */
export default function ReportDialog({ target, onClose }: { target: ReportTarget | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  // For robots: a person does not see this field, and does not finish in two seconds.
  const [trap, setTrap] = useState("");
  const openedAt = useRef(0);
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!target) return;
    setReason(null);
    setDetails("");
    setError("");
    setState("writing");
    openedAt.current = Date.now();
    dialog.current?.showModal();
  }, [target]);

  async function submit(event: FormSubmitEvent) {
    event.preventDefault();
    if (!target) return;
    if (!reason) return setError(say("Escolha um motivo."));
    setState("sending");
    setError("");
    const res = await apiFetch(target.path, { method: "POST", auth: "optional", body: JSON.stringify({ reason, details: details.trim() || undefined, website: trap, took_ms: Date.now() - openedAt.current }) });
    if (res.error) {
      setError(res.status === 429 ? say("Você já enviou várias denúncias hoje. Tente de novo amanhã.") : res.error);
      setState("writing");
    } else setState("sent");
  }

  return (
    <dialog ref={dialog} className="sheet" aria-labelledby={heading} onClose={onClose} onClick={(event) => event.target === dialog.current && dialog.current?.close()}>
      {target && <form onSubmit={submit} className="p-6 sm:p-7">
        <div className="flex items-start justify-between gap-3">
          <h2 id={heading} className="title text-[2.6rem]">{state === "sent" ? say("Recebemos") : target.kind === "comment" ? say("Denunciar comentário") : say("Denunciar quiz")}</h2>
          <button type="button" className="act -mr-2 -mt-1 !px-2.5" aria-label={say("Fechar")} onClick={() => dialog.current?.close()}><Icon name="close" className="h-6 w-6" /></button>
        </div>
        {state === "sent" ? (
          <div role="status">
            <p className="mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">{say("Obrigado por avisar. Quem mantém o site vai olhar e, se for o caso, tirar do ar.")}</p>
            <button type="button" className="btn btn-play mt-6 w-full" onClick={() => dialog.current?.close()}>{say("Fechar")}</button>
          </div>
        ) : (
          <>
            <p className="mt-1.5 truncate text-[var(--color-text-secondary)]">{target.name}</p>
            <fieldset className="mt-4 grid gap-1.5">
              <legend className="mb-2 font-bold">{say("O que há de errado?")}</legend>
              {REPORT_REASONS.map((one) => (
                <label key={one.id} className="reason">
                  <input type="radio" name="motivo" value={one.id} checked={reason === one.id} onChange={() => { setReason(one.id); setError(""); }} />
                  <span>{say(one.label)}</span>
                </label>
              ))}
            </fieldset>
            <div className="mt-4"><TextField label={say("Quer contar mais? (opcional)")} value={details} onChange={(event) => setDetails(event.target.value)} rows={2} maxLength={500} /></div>
            <input type="text" name="website" value={trap} onChange={(event) => setTrap(event.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
            <div className="mt-4"><FormError>{error}</FormError></div>
            <button type="submit" className="btn btn-play mt-4 w-full" disabled={state === "sending"}>{state === "sending" ? say("Enviando…") : say("Enviar denúncia")}</button>
            {target.kind === "quiz" && <p className="mt-2 text-center text-[var(--color-text-secondary)]">{say("O que usaram é seu?")} <a href={to(location.pathname.startsWith("/quiz/") ? `/rights?quiz=${location.pathname.split("/")[2]}` : "/rights")} className="link inline-flex min-h-11 items-center">{say("Peça a remoção")}</a></p>}
          </>
        )}
      </form>}
    </dialog>
  );
}
