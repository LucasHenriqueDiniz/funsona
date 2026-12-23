import { useState, type FormEvent } from "react";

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

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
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
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Name Input */}
      <div>
        <label htmlFor="name" className="block text-sm font-semibold text-[var(--color-text-primary)] mb-2">
          Nome *
        </label>
        <input
          type="text"
          id="name"
          name="name"
          autoComplete="name"
          value={formData.name}
          onChange={handleChange}
          placeholder="Seu nome completo"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      {/* Email Input */}
      <div>
        <label htmlFor="email" className="block text-sm font-semibold text-[var(--color-text-primary)] mb-2">
          Email *
        </label>
        <input
          type="email"
          id="email"
          name="email"
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          placeholder="seu@email.com"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      {/* Subject Input */}
      <div>
        <label htmlFor="subject" className="block text-sm font-semibold text-[var(--color-text-primary)] mb-2">
          Assunto *
        </label>
        <input
          type="text"
          id="subject"
          name="subject"
          value={formData.subject}
          onChange={handleChange}
          placeholder="Ex: Dúvida sobre um quiz"
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
      </div>

      {/* Message Textarea */}
      <div>
        <label htmlFor="message" className="block text-sm font-semibold text-[var(--color-text-primary)] mb-2">
          Mensagem *
        </label>
        <textarea
          id="message"
          name="message"
          value={formData.message}
          onChange={handleChange}
          placeholder="Conte-nos tudo sobre sua dúvida ou sugestão..."
          rows={5}
          maxLength={MAX_MESSAGE_LENGTH}
          className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text-primary)] placeholder-[var(--color-text-muted)] transition focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
        />
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">
          {formData.message.length}/{MAX_MESSAGE_LENGTH} caracteres
        </p>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3">
          <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>
        </div>
      )}

      {/* The message leaves from the visitor's mail app, not from here */}
      {status === "opened" && (
        <div role="status" className="rounded-lg border border-green-500/30 bg-green-500/10 p-3">
          <p className="text-sm text-green-600 dark:text-green-400">
            Abrimos o seu app de email com a mensagem pronta. Falta só enviar por lá. Se nada abriu, escreva
            para{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        className="w-full rounded-lg bg-brand-500 px-4 py-2.5 font-bold text-white shadow-lg shadow-brand-500/25 transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        Continuar no app de email
      </button>

      {/* Required Fields Note */}
      <p className="text-xs text-[var(--color-text-muted)]">
        * Campos obrigatórios
      </p>
    </form>
  );
}
