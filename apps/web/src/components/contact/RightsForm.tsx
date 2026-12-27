import { useEffect, useRef, useState } from "react";
import { Field, FormError, FormSent, SubmitButton, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import { apiFetch } from "@/lib/auth-fetch";
import { say } from "@/lib/say";

const CONTACT_EMAIL = "support@funsona.com";
const MAX_WHY = 1000;

/** The owner of a work, a brand or a picture asks for a quiz to be taken down. No account, and only what the request needs. */
export default function RightsForm({ link: given = "" }: { link?: string }) {
  const [link, setLink] = useState(given);
  const [who, setWho] = useState("");
  const [why, setWhy] = useState("");
  const [email, setEmail] = useState("");
  // For robots, as in ReportDialog.
  const [trap, setTrap] = useState("");
  const openedAt = useRef(0);
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [error, setError] = useState("");
  useEffect(() => void (openedAt.current = Date.now()), []);

  async function submit(event: FormSubmitEvent) {
    event.preventDefault();
    if (!link.trim()) return setError(say("Cole o link do quiz ou da imagem."));
    if (who.trim().length < 2) return setError(say("Escreva quem é você."));
    if (why.trim().length < 10) return setError(say("Conte por que é seu."));
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError(say("Confira o e-mail, ou deixe em branco."));
    setError("");
    setState("sending");
    const body = { link: link.trim(), who: who.trim(), why: why.trim(), email: email.trim() || undefined, website: trap, took_ms: Date.now() - openedAt.current };
    const res = await apiFetch("/rights", { method: "POST", auth: "none", body: JSON.stringify(body) });
    if (!res.error) return setState("sent");
    setState("writing");
    if (res.status === 404) setError(say("Não achamos um quiz no ar com esse link. Copie o endereço da página do quiz, ou escreva para {0}.", CONTACT_EMAIL));
    else if (res.status === 400) setError(say("Confira os dados, principalmente o e-mail."));
    else if (res.status === 429) setError(say("Você já enviou vários pedidos hoje. Tente de novo amanhã."));
    else setError(say("Não deu para enviar agora. Tente de novo ou escreva para {0}.", CONTACT_EMAIL));
  }

  if (state === "sent") {
    return (
      <FormSent title={say("Pedido enviado")}>
        <p className="mt-2 text-lg leading-snug text-[var(--color-text-secondary)]">{say("Quem mantém o site vai ler e, se for o caso, tirar do ar.")}{email.trim() && say(" Se precisar, a resposta vai para {0}.", email.trim())}</p>
        <button type="button" className="btn btn-quiet mt-5" onClick={() => { setLink(""); setWhy(""); setState("writing"); }}>{say("Fazer outro pedido")}</button>
      </FormSent>
    );
  }

  return (
    // method: pressed before the script arrives, the browser would put what was written in the address.
    <form method="post" onSubmit={submit} noValidate className="space-y-5">
      <Field label={say("Link do quiz ou da imagem")} type="url" inputMode="url" name="link" autoComplete="off" value={link} onChange={(event) => setLink(event.target.value)} placeholder="https://funsona.com/quiz/..." maxLength={500} />
      <Field label={say("Quem é você")} type="text" name="name" autoComplete="name" value={who} onChange={(event) => setWho(event.target.value)} hint={say("Seu nome. Se for por uma empresa, o nome dela também.")} maxLength={200} />
      <TextField label={say("Por que é seu")} name="why" value={why} onChange={(event) => setWhy(event.target.value)} rows={5} maxLength={MAX_WHY} hint={say("O que foi usado e onde está o original. Se for só uma imagem, diga qual.")} aside={why.length > MAX_WHY - 200 ? `${why.length}/${MAX_WHY}` : undefined} />
      <Field label={say("E-mail (opcional)")} type="email" name="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} hint={say("Só se você quiser resposta.")} maxLength={254} />
      <input type="text" name="website" value={trap} onChange={(event) => setTrap(event.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
      <FormError>{error}</FormError>
      <SubmitButton busy={state === "sending"} busyLabel={say("Enviando…")}>{say("Enviar pedido")}</SubmitButton>
      <p className="field-hint">{say("Ao enviar, você declara que isto é verdade e que fala por quem tem os direitos.")}</p>
    </form>
  );
}
