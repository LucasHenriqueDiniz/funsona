import { useEffect, useRef, useState } from "react";
import { Field, FormError, SubmitButton, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import { apiFetch } from "@/lib/auth-fetch";

const CONTACT_EMAIL = "support@funsona.com";
const MAX_MESSAGE = 2000;

/** Straight to whoever keeps the site: no mail app in between. */
export default function ContactForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  // For robots, as in ReportDialog.
  const [trap, setTrap] = useState("");
  const openedAt = useRef(0);
  const [state, setState] = useState<"writing" | "sending" | "sent">("writing");
  const [error, setError] = useState("");
  useEffect(() => void (openedAt.current = Date.now()), []);

  async function submit(event: FormSubmitEvent) {
    event.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Escreva um e-mail válido, para a resposta chegar.");
    if (message.trim().length < 10) return setError("Escreva a mensagem.");
    setError("");
    setState("sending");
    const res = await apiFetch("/contact", { method: "POST", auth: "none", body: JSON.stringify({ email: email.trim(), message: message.trim(), website: trap, took_ms: Date.now() - openedAt.current }) });
    if (!res.error) return setState("sent");
    setState("writing");
    setError(res.status === 429 ? "Você já mandou várias mensagens hoje. Tente de novo amanhã." : `Não deu para enviar agora. Tente de novo ou escreva para ${CONTACT_EMAIL}.`);
  }

  if (state === "sent") {
    return (
      <div role="status">
        <p className="title text-[2.4rem]">Mensagem enviada</p>
        <p className="mt-2 text-lg leading-snug text-[var(--color-text-secondary)]">A resposta vai para {email.trim()}. Quem responde é a pessoa que mantém o site.</p>
        <button type="button" className="btn btn-quiet mt-5" onClick={() => { setMessage(""); setState("writing"); }}>Escrever outra</button>
      </div>
    );
  }

  return (
    // method: as in RightsForm.
    <form method="post" onSubmit={submit} noValidate className="space-y-4">
      <Field label="Seu e-mail" type="email" name="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@email.com" hint="Só para responder. A mensagem é apagada depois de 6 meses." />
      <TextField label="Mensagem" name="message" value={message} onChange={(event) => setMessage(event.target.value)} rows={6} maxLength={MAX_MESSAGE} aside={message.length > MAX_MESSAGE - 300 ? `${message.length}/${MAX_MESSAGE}` : undefined} />
      <input type="text" name="website" value={trap} onChange={(event) => setTrap(event.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="sr-only" />
      <FormError>{error}</FormError>
      <SubmitButton busy={state === "sending"} busyLabel="Enviando…">Enviar</SubmitButton>
    </form>
  );
}
