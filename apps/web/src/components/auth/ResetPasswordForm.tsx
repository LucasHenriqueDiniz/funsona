import { useState, type ComponentProps } from "react";
import { afterLoginUrl } from "@/lib/after-login";
import { clerkErrorCode, clerkErrorMessage, getClerk } from "@/lib/clerk-client";

type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];

const inputClass =
  "w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 text-[var(--color-text-primary)] outline-none transition-all placeholder:text-[var(--color-text-muted)] focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15";
const labelClass = "block text-sm font-semibold text-[var(--color-text-secondary)] mb-2";
const buttonClass =
  "w-full rounded-2xl bg-gradient-to-r from-brand-600 to-accent-600 px-4 py-3.5 font-black text-white shadow-lg shadow-brand-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand-500/30 disabled:cursor-not-allowed disabled:opacity-50";

/** "Esqueci minha senha", inside the login card: ask for the email, then take the code and the new password.
 *  It also gives a password to an account that came from Google and never had one. */
export default function ResetPasswordForm({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  // Whether Clerk sent a code. When it did not, the screens and messages stay the same, so they do not say
  // which addresses have an account.
  const [codeSent, setCodeSent] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function sendCode() {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const clerk = await getClerk();
      await clerk.client!.signIn.create({ strategy: "reset_password_email_code", identifier: email });
      setCodeSent(true);
    } catch (err) {
      if (clerkErrorCode(err) !== "form_identifier_not_found") {
        setError(clerkErrorMessage(err, "Não foi possível enviar o código. Tente de novo em instantes."));
        setLoading(false);
        return;
      }
      setCodeSent(false);
    }
    if (step === "code") setNotice("Código reenviado.");
    setStep("code");
    setLoading(false);
  }

  async function handleEmail(e: FormSubmitEvent) {
    e.preventDefault();
    await sendCode();
  }

  async function handleReset(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (!codeSent) {
      setError("Código incorreto. Confira o email e tente de novo");
      return;
    }

    setLoading(true);
    try {
      const clerk = await getClerk();
      let attempt = clerk.client!.signIn;
      // A right code stays accepted when Clerk then refuses the password, so it is not sent twice.
      if (attempt.status !== "needs_new_password") {
        attempt = await attempt.attemptFirstFactor({ strategy: "reset_password_email_code", code });
      }
      if (attempt.status === "needs_new_password") {
        attempt = await attempt.resetPassword({ password, signOutOfOtherSessions: true });
      }
      if (attempt.status === "complete") {
        try {
          await clerk.setActive({ session: attempt.createdSessionId });
          window.location.href = afterLoginUrl(window.location);
        } catch {
          // This code is spent, so sending the form again would only fail.
          setError("A senha foi trocada, mas não deu para entrar. Volte para o login e use a senha nova.");
          setLoading(false);
        }
        return;
      }
      setError("Não foi possível trocar a senha. Tente de novo.");
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível trocar a senha. Tente de novo em instantes."));
    }
    setLoading(false);
  }

  const errorBox = error && (
    <div role="alert" className="flex items-center gap-2 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
      <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      {error}
    </div>
  );

  const back = (
    <p className="text-center text-sm">
      <button type="button" onClick={onBack} className="font-bold text-brand-500 hover:text-brand-400 hover:underline">
        Voltar para o login
      </button>
    </p>
  );

  if (step === "email") {
    return (
      <form onSubmit={handleEmail} className="space-y-5">
        <div>
          <h2 className="text-lg font-black text-[var(--color-text-primary)]">Trocar a senha</h2>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">Digite o email da sua conta e enviamos um código para criar uma senha nova.</p>
        </div>
        <div>
          <label htmlFor="reset-email" className={labelClass}>Email</label>
          <input
            id="reset-email"
            type="email"
            required
            autoFocus
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            className={inputClass}
          />
        </div>
        {errorBox}
        <button type="submit" disabled={loading} className={buttonClass}>
          {loading ? "Enviando..." : "Enviar código"}
        </button>
        {back}
      </form>
    );
  }

  return (
    <form onSubmit={handleReset} className="space-y-5">
      <div className="rounded-2xl border border-brand-500/25 bg-brand-500/10 px-4 py-3 text-sm text-[var(--color-text-secondary)]">
        Se existe uma conta com o email <span className="font-bold text-[var(--color-text-primary)] [overflow-wrap:anywhere]">{email}</span>, o código chega em instantes.
      </div>
      <div>
        <label htmlFor="reset-code" className={labelClass}>Código de 6 dígitos</label>
        <input
          id="reset-code"
          type="text"
          required
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          minLength={6}
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="000000"
          className={`${inputClass} text-center text-2xl font-black tracking-[0.5em]`}
        />
      </div>
      <div>
        <label htmlFor="reset-password" className={labelClass}>Senha nova</label>
        <input
          id="reset-password"
          type="password"
          required
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 8 caracteres"
          className={inputClass}
        />
      </div>
      {errorBox}
      <p role="status" className="text-center text-sm font-semibold text-[var(--color-text-secondary)] empty:hidden">{notice}</p>
      <button type="submit" disabled={loading} className={buttonClass}>
        {loading ? "Um instante..." : "Trocar a senha e entrar"}
      </button>
      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        Não chegou?{" "}
        <button type="button" disabled={loading} onClick={sendCode} className="font-bold text-brand-500 hover:text-brand-400 hover:underline">
          Reenviar código
        </button>
      </p>
      {back}
    </form>
  );
}
