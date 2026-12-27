import { useState } from "react";
import { CodeField, Field, FormError, FormNote, PasswordField, SubmitButton, type FormSubmitEvent } from "@/components/ui/Form";
import { afterLoginUrl } from "@/lib/after-login";
import { clerkErrorCode, clerkErrorMessage, getClerk, WRONG_CODE } from "@/lib/clerk-client";
import { say } from "@/lib/say";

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
        setError(clerkErrorMessage(err, say("Não foi possível enviar o código. Tente de novo em instantes.")));
        setLoading(false);
        return;
      }
      setCodeSent(false);
    }
    if (step === "code") setNotice(say("Código reenviado."));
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
      setError(say(WRONG_CODE));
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
          setError(say("A senha foi trocada, mas não deu para entrar. Volte para o login e use a senha nova."));
          setLoading(false);
        }
        return;
      }
      setError(say("Não foi possível trocar a senha. Tente de novo."));
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível trocar a senha. Tente de novo em instantes.")));
    }
    setLoading(false);
  }

  const back = <button type="button" onClick={onBack} className="act -ml-3">{say("Voltar para o login")}</button>;

  if (step === "email") {
    return (
      <form onSubmit={handleEmail} data-own-title className="auth-form">
        <div>
          <h2 className="title text-[2.9rem]">{say("Trocar a senha")}</h2>
          <p className="mt-2 leading-snug text-[var(--color-text-secondary)]">{say("Digite o email da sua conta e enviamos um código para criar uma senha nova.")}</p>
        </div>
        <Field id="reset-email" label={say("Email")} type="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={say("seu@email.com")} />
        <FormError>{error}</FormError>
        <SubmitButton busy={loading} busyLabel={say("Enviando...")}>{say("Enviar código")}</SubmitButton>
        {back}
      </form>
    );
  }

  return (
    <form onSubmit={handleReset} data-own-title className="auth-form">
      <h2 className="title text-[2.9rem]">{say("Trocar a senha")}</h2>
      <FormNote><span>{say("Se existe uma conta com o email")} <b className="[overflow-wrap:anywhere]">{email}</b>{say(", o código chega em instantes.")}</span></FormNote>
      <CodeField id="reset-code" label={say("Código de 6 dígitos")} autoFocus minLength={6} value={code} onValue={setCode} />
      <PasswordField id="reset-password" label={say("Senha nova")} required autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={say("Mínimo 8 caracteres")} />
      <FormError>{error}</FormError>
      <p role="status" className="text-center font-semibold empty:hidden">{notice}</p>
      <SubmitButton busy={loading} busyLabel={say("Um instante...")}>{say("Trocar a senha e entrar")}</SubmitButton>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {back}
        <span className="text-[var(--color-text-secondary)]">
          {say("Não chegou?")}{" "}
          <button type="button" disabled={loading} onClick={sendCode} className="link min-h-11">{say("Reenviar código")}</button>
        </span>
      </div>
    </form>
  );
}
