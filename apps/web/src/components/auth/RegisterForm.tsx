import { useState } from "react";
import { CodeField, Field, FormError, FormNote, PasswordField, SubmitButton, type FormSubmitEvent } from "@/components/ui/Form";
import { handleFrom, isPageHandle } from "@funsona/shared";
import { afterLoginUrl } from "@/lib/after-login";
import { apiFetch } from "@/lib/auth-fetch";
import { beginOAuth, clerkErrorMessage, getClerk, type OAuthProvider } from "@/lib/clerk-client";
import SocialButtons from "./SocialButtons";

const usernameRules = "De 4 a 30 caracteres: letras sem acento, números e underscores. Não pode ter só números.";

// Fully custom sign-up UI in the site's own design language; Clerk is only the
// client SDK underneath (see lib/clerk-client.ts). Sign-up is a two-step flow:
// create the account, then confirm the email verification code Clerk sends.
// The username is ours alone: it becomes the address of the profile, in our
// database (apps/api/src/lib/clerk.ts), and goes along as metadata. Clerk's own
// `username` field refuses the whole sign-up when it is off in the dashboard.
export default function RegisterForm() {
  const [step, setStep] = useState<"form" | "verify">("form");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleOAuth(strategy: OAuthProvider) {
    setError("");
    setLoading(true);
    try {
      await beginOAuth(strategy);
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível iniciar o cadastro social."));
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // The address cannot be changed later, so a taken one is said now. If the question fails, the API still gives a free one.
      const handle = handleFrom(username);
      if (isPageHandle(handle) || (await apiFetch(`/profiles/${handle}`, { auth: "none" })).data) {
        setError("Esse nome de usuário já tem dono. Escolha outro.");
        setLoading(false);
        return;
      }

      const clerk = await getClerk();
      // Clerk follows the system's theme otherwise, and the site has its own switch.
      document.getElementById("clerk-captcha")?.setAttribute("data-cl-theme", document.documentElement.dataset.theme ?? "auto");
      await clerk.client!.signUp.create({
        firstName: displayName,
        emailAddress: email,
        password,
        unsafeMetadata: { handle },
      });
      await clerk.client!.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setStep("verify");
      setLoading(false);
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível criar a conta. Tente de novo em instantes."));
      setLoading(false);
    }
  }

  async function handleVerify(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const clerk = await getClerk();
      const attempt = await clerk.client!.signUp.attemptEmailAddressVerification({ code });
      if (attempt.status === "complete") {
        await clerk.setActive({ session: attempt.createdSessionId });
        window.location.href = afterLoginUrl(window.location);
        return;
      }
      setError("Não foi possível concluir o cadastro. Tente novamente.");
      setLoading(false);
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível confirmar o código. Tente de novo em instantes."));
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setNotice("");
    try {
      const clerk = await getClerk();
      await clerk.client!.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setNotice("Código reenviado.");
    } catch (err) {
      setError(clerkErrorMessage(err, "Não foi possível reenviar o código."));
    }
  }

  if (step === "verify") {
    return (
      <form onSubmit={handleVerify} className="auth-form">
        <FormNote><span>Enviamos um código de 6 dígitos para <b className="[overflow-wrap:anywhere]">{email}</b>.</span></FormNote>
        <CodeField id="register-code" label="Código de verificação" autoFocus value={code} onValue={setCode} />
        <FormError>{error}</FormError>
        <p role="status" className="text-center font-semibold empty:hidden">{notice}</p>
        <SubmitButton busy={loading} busyLabel="Confirmando..." disabled={code.length < 6}>Confirmar código</SubmitButton>
        <p className="text-center text-[var(--color-text-secondary)]">
          Não chegou?{" "}
          <button type="button" onClick={handleResend} className="link min-h-11">Reenviar código</button>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form">
      <SocialButtons action="Cadastrar" disabled={loading} onSelect={handleOAuth} />

      {/* Held while Clerk creates the account: its robot check can wait for a
          click, and an email corrected meanwhile would not be the one it uses. */}
      <fieldset disabled={loading} className="auth-form sm:!grid-cols-2">
        <Field
          id="register-username"
          label="Nome de usuário"
          aria-describedby="register-username-hint"
          type="text"
          required
          autoComplete="off"
          // handleFrom() cuts the address at 30.
          minLength={4}
          maxLength={30}
          pattern="(?=.*[a-zA-Z])[a-zA-Z0-9_]+"
          title={usernameRules}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="ex: maria_quiz"
        />
        <p id="register-username-hint" className="field-hint !-mt-1 sm:col-span-2 sm:row-start-2">{usernameRules}</p>
        <div className="sm:col-start-2 sm:row-start-1">
          <Field id="register-display-name" label="Nome de exibição" type="text" required autoComplete="nickname" maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ex: Maria Silva" />
        </div>
        <div className="sm:col-span-2">
          <Field id="register-email" label="Email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" />
        </div>
        <div className="sm:col-span-2">
          <PasswordField id="register-password" label="Senha" required autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" />
        </div>
      </fieldset>

      <FormError>{error}</FormError>

      <div>
        {/* Clerk draws its robot check here when it wants a click. Without this
            element it runs an invisible check that refuses a person it is unsure
            about, with no way to prove otherwise. The check is at least 300px
            wide, which this column has on a phone of 360. */}
        <div id="clerk-captcha" data-cl-language="pt-br" data-cl-size="flexible" className="-mx-3 sm:mx-0" />
        <SubmitButton busy={loading} busyLabel="Criando conta...">Criar conta</SubmitButton>
      </div>
    </form>
  );
}
