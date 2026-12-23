import { useEffect, useRef, useState } from "react";
import { Field, FormError, SubmitButton, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import { reportFromHash } from "@/lib/report-by-contact";

// There is no endpoint behind this form. It used to POST to /api/contact, which
// neither the site nor the API serves, so every message ended in "Erro ao enviar
// mensagem". Until the API can send mail, the form hands the message to the
// visitor's own email app, addressed to the inbox the page already lists.
const CONTACT_EMAIL = "support@funsona.com";

// Some mail apps cut a mailto: link past a few thousand characters, and
// percent-encoding can triple the length of accented text, so the message is capped.
const MAX_MESSAGE_LENGTH = 1200;

function buildMailto(data: { name: string; email: string; subject: string; message: string }): string {
  const body = `${data.message.trim()}\n\n--\n${data.name.trim()}\n${data.email.trim()}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(data.subject.trim())}&body=${encodeURIComponent(body)}`;
}

export default function ContactForm() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });

  const [status, setStatus] = useState<"idle" | "opened">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const form = useRef<HTMLFormElement>(null);

  // Somebody who came to report a quiz finds it written, and starts at what is missing: their name.
  useEffect(() => {
    const report = reportFromHash(window.location.hash);
    if (!report) return;
    setFormData((prev) => ({ ...prev, ...report }));
    form.current?.scrollIntoView({ block: "center" });
    form.current?.querySelector<HTMLInputElement>("#name")?.focus({ preventScroll: true });
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validateForm = (): boolean => {
    if (!formData.name.trim()) {
      setErrorMessage("Por favor, insira seu nome");
      return false;
    }
    if (!formData.email.trim()) {
      setErrorMessage("Por favor, insira seu email");
      return false;
    }
    if (!formData.email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      setErrorMessage("Por favor, insira um email válido");
      return false;
    }
    if (!formData.subject.trim()) {
      setErrorMessage("Por favor, insira um assunto");
      return false;
    }
    if (!formData.message.trim()) {
      setErrorMessage("Por favor, insira sua mensagem");
      return false;
    }
    if (formData.message.length < 10) {
      setErrorMessage("A mensagem deve ter pelo menos 10 caracteres");
      return false;
    }
    return true;
  };

  const handleSubmit = (e: FormSubmitEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setStatus("idle");

    if (!validateForm()) {
      return;
    }

    // The fields are kept: if no mail app opens, the visitor can still copy
    // the text and write to the address shown below.
    window.location.href = buildMailto(formData);
    setStatus("opened");
  };

  return (
    <form ref={form} onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome *" type="text" id="name" name="name" autoComplete="name" value={formData.name} onChange={handleChange} placeholder="Seu nome completo" />
        <Field label="Email *" type="email" id="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} placeholder="seu@email.com" />
      </div>
      <Field label="Assunto *" type="text" id="subject" name="subject" value={formData.subject} onChange={handleChange} placeholder="Ex: Dúvida sobre um quiz" />
      <TextField
        label="Mensagem *"
        aside={`${formData.message.length}/${MAX_MESSAGE_LENGTH} caracteres`}
        id="message"
        name="message"
        value={formData.message}
        onChange={handleChange}
        placeholder="Conte-nos tudo sobre sua dúvida ou sugestão..."
        rows={5}
        maxLength={MAX_MESSAGE_LENGTH}
      />

      <FormError>{errorMessage}</FormError>

      {/* The message leaves from the visitor's mail app, not from here */}
      {status === "opened" && (
        <p role="status" className="note">
          <span>
            Abrimos o seu app de email com a mensagem pronta. Falta só enviar por lá. Se nada abriu, escreva para{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </span>
        </p>
      )}

      <SubmitButton busy={false} busyLabel="">Continuar no app de email</SubmitButton>
      <p className="text-[0.95rem] text-[var(--color-text-muted)]">* Campos obrigatórios</p>
    </form>
  );
}
