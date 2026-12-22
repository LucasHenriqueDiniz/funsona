import { useState, type ComponentProps } from "react";
import { afterLoginUrl } from "@/lib/after-login";
import { beginOAuth, clerkErrorMessage, getClerk, type OAuthProvider } from "@/lib/clerk-client";
import ResetPasswordForm from "./ResetPasswordForm";
import SocialButtons from "./SocialButtons";

type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];

// Fully custom sign-in UI in the site's own design language; Clerk is only
// the client SDK underneath (see lib/clerk-client.ts). The prebuilt <SignIn>
// widget was dropped because its look couldn't be brought in line with the
// site (its new UI ignores the legacy `elements` appearance API).
export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Clerk asks for a code by email when a right password comes from a device it has not seen.
  const [askingCode, setAskingCode] = useState(false);
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleOAuth(strategy: OAuthProvider) {
    setError("");
    setLoading(true);
    try {
      await beginOAuth(strategy);
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível iniciar o login social."));
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const clerk = await getClerk();
      const attempt = await clerk.client!.signIn.create({ identifier: email, password });

      if (attempt.status === "complete") {
        await clerk.setActive({ session: attempt.createdSessionId });
        window.location.href = afterLoginUrl(window.location);
        return;
      }

      if (attempt.status === "needs_client_trust") {
        setAskingCode(true);
        await sendCode();
        return;
      }

      // Only reachable with extra factors enabled (2FA etc.), which this
      // instance doesn't use — surface something actionable just in case.
      setError("Essa conta exige verificação adicional. Entre pelo login social.");
      setLoading(false);
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível entrar. Tente de novo em instantes."));
      setLoading(false);
    }
  }

  async function handleCode(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const clerk = await getClerk();
      const attempt = await clerk.client!.signIn.attemptSecondFactor({ strategy: "email_code", code });
      if (attempt.status === "complete") {
        await clerk.setActive({ session: attempt.createdSessionId });
        window.location.href = afterLoginUrl(window.location);
        return;
      }
      setError("Não foi possível entrar. Tente novamente.");
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível confirmar o código. Tente de novo em instantes."));
    }
    setLoading(false);
  }

  async function sendCode() {
    setError("");
    setNotice("");
    setLoading(true);
    try {
      const clerk = await getClerk();
      await clerk.client!.signIn.prepareSecondFactor({ strategy: "email_code" });
      if (askingCode) setNotice("Código reenviado.");
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível enviar o código. Tente de novo em instantes."));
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

  if (askingCode) {
    return (
      <form onSubmit={handleCode} className="space-y-5">
        <div className="rounded-2xl border border-brand-500/25 bg-brand-500/10 px-4 py-3 text-sm text-[var(--color-text-secondary)]">
          É a sua primeira vez neste aparelho. Para confirmar que é você, enviamos um código de 6 dígitos para{" "}
          <span className="font-bold text-[var(--color-text-primary)] [overflow-wrap:anywhere]">{email}</span>.
        </div>
        <div>
          <label htmlFor="login-code" className="block text-sm font-semibold text-[var(--color-text-secondary)] mb-2">Código de verificação</label>
          <input
            id="login-code"
            type="text"
            required
            autoFocus
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            placeholder="000000"
            className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 text-center text-2xl font-black tracking-[0.5em] text-[var(--color-text-primary)] outline-none transition-all placeholder:text-[var(--color-text-muted)] focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
          />
        </div>
        {errorBox}
        <p role="status" className="text-center text-sm font-semibold text-[var(--color-text-secondary)] empty:hidden">{notice}</p>
        <button
          type="submit"
          disabled={loading || code.length < 6}
          className="w-full rounded-2xl bg-gradient-to-r from-brand-600 to-accent-600 px-4 py-3.5 font-black text-white shadow-lg shadow-brand-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand-500/30 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Confirmando..." : "Confirmar e entrar"}
        </button>
        <p className="text-center text-sm text-[var(--color-text-secondary)]">
          Não chegou?{" "}
          <button type="button" disabled={loading} onClick={sendCode} className="font-bold text-brand-500 hover:text-brand-400 hover:underline">
            Reenviar código
          </button>
        </p>
        <p className="text-center text-sm">
          <button
            type="button"
            onClick={() => {
              setAskingCode(false);
              setCode("");
              setError("");
              setNotice("");
            }}
            className="font-bold text-brand-500 hover:text-brand-400 hover:underline"
          >
            Voltar para o login
          </button>
        </p>
      </form>
    );
  }

  if (resetting) return <ResetPasswordForm initialEmail={email} onBack={() => setResetting(false)} />;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <SocialButtons action="Entrar" disabled={loading} onSelect={handleOAuth} />

      <div>
        <label htmlFor="login-email" className="block text-sm font-semibold text-[var(--color-text-secondary)] mb-2">Email</label>
        <input
          id="login-email"
          type="email"
          required
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="seu@email.com"
          className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 text-[var(--color-text-primary)] outline-none transition-all placeholder:text-[var(--color-text-muted)] focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
        />
      </div>
      <div>
        <label htmlFor="login-password" className="block text-sm font-semibold text-[var(--color-text-secondary)] mb-2">Senha</label>
        <input
          id="login-password"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3.5 text-[var(--color-text-primary)] outline-none transition-all placeholder:text-[var(--color-text-muted)] focus:border-brand-500 focus:ring-4 focus:ring-brand-500/15"
        />
        <p className="mt-2 text-right text-sm">
          <button
            type="button"
            onClick={() => {
              setError("");
              setResetting(true);
            }}
            className="font-bold text-brand-500 hover:text-brand-400 hover:underline"
          >
            Esqueci minha senha
          </button>
        </p>
      </div>

      {errorBox}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-2xl bg-gradient-to-r from-brand-600 to-accent-600 px-4 py-3.5 font-black text-white shadow-lg shadow-brand-500/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-brand-500/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? (
          <span className="flex items-center justify-center gap-2">
            <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Entrando...
          </span>
        ) : (
          "Entrar"
        )}
      </button>
    </form>
  );
}
