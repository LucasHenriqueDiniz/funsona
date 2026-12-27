import { useRef, useState } from "react";
import { CodeField, Field, FormError, FormNote, PasswordField, SubmitButton, type FormSubmitEvent } from "@/components/ui/Form";
import { HANDLE, handleFrom } from "@funsona/shared";
import { afterLoginUrl } from "@/lib/after-login";
import { apiFetch } from "@/lib/auth-fetch";
import { beginOAuth, clerkErrorMessage, getClerk, type OAuthProvider } from "@/lib/clerk-client";
import { handleInput } from "@/lib/handle";
import { passRobotChecks } from "@/lib/robot-check";
import SocialButtons from "./SocialButtons";
import { locale, say, translate } from "@/lib/say";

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
  // Where the robot check of Clerk Protect shows. The one of `clerk-captcha` is another, from before the account exists.
  const robot = useRef<HTMLDivElement>(null);

  async function handleOAuth(strategy: OAuthProvider) {
    setError("");
    setLoading(true);
    try {
      await beginOAuth(strategy);
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível iniciar o cadastro social.")));
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // A taken address is said now. If the question fails, the API still gives a free one.
      const handle = handleFrom(username);
      if ((await apiFetch<{ free: boolean }>(`/profiles/${handle}/free`, { auth: "none" })).data?.free === false) {
        setError(translate(HANDLE.taken));
        setLoading(false);
        return;
      }

      const clerk = await getClerk();
      // Clerk follows the system's theme otherwise, and the site has its own switch.
      document.getElementById("clerk-captcha")?.setAttribute("data-cl-theme", document.documentElement.dataset.theme ?? "auto");
      const created = await clerk.client!.signUp.create({
        firstName: displayName,
        emailAddress: email,
        password,
        unsafeMetadata: { handle },
      });
      const signUp = await passRobotChecks(created, robot.current!);
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setStep("verify");
      setLoading(false);
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível criar a conta. Tente de novo em instantes.")));
      setLoading(false);
    }
  }

  async function handleVerify(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const clerk = await getClerk();
      const { signUp } = clerk.client!;
      // With a check waiting, this code was already accepted, and Clerk refuses it a second time.
      const answered = signUp.protectCheck ? signUp : await signUp.attemptEmailAddressVerification({ code });
      const attempt = await passRobotChecks(answered, robot.current!);
      if (attempt.status === "complete") {
        await clerk.setActive({ session: attempt.createdSessionId });
        window.location.href = afterLoginUrl(window.location);
        return;
      }
      setError(say("Não foi possível concluir o cadastro. Tente novamente."));
      setLoading(false);
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível confirmar o código. Tente de novo em instantes.")));
      setLoading(false);
    }
  }

  async function handleResend() {
    setError("");
    setNotice("");
    try {
      const clerk = await getClerk();
      await clerk.client!.signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setNotice(say("Código reenviado."));
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível reenviar o código.")));
    }
  }

  if (step === "verify") {
    return (
      <form onSubmit={handleVerify} className="auth-form">
        <FormNote><span>{say("Enviamos um código de 6 dígitos para")} <b className="[overflow-wrap:anywhere]">{email}</b>.</span></FormNote>
        <CodeField id="register-code" label={say("Código de verificação")} autoFocus value={code} onValue={setCode} />
        <FormError>{error}</FormError>
        <p role="status" className="text-center font-semibold empty:hidden">{notice}</p>
        <div>
          <div ref={robot} className="not-empty:mb-3" />
          <SubmitButton busy={loading} busyLabel={say("Confirmando...")} disabled={code.length < 6}>{say("Confirmar código")}</SubmitButton>
        </div>
        <p className="text-center text-[var(--color-text-secondary)]">
          {say("Não chegou?")}{" "}
          <button type="button" onClick={handleResend} className="link min-h-11">{say("Reenviar código")}</button>
        </p>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="auth-form">
      <SocialButtons action={say("Cadastrar")} disabled={loading} onSelect={handleOAuth} />

      {/* Held while Clerk creates the account: its robot check can wait for a
          click, and an email corrected meanwhile would not be the one it uses. */}
      <fieldset disabled={loading} className="auth-form sm:!grid-cols-2">
        <Field
          id="register-username"
          label={say("Nome de usuário")}
          aria-describedby="register-username-hint"
          {...handleInput()}
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder={say("ex: maria_quiz")}
        />
        <p id="register-username-hint" className="field-hint !-mt-1 sm:col-span-2 sm:row-start-2">{translate(HANDLE.rules)}</p>
        <div className="sm:col-start-2 sm:row-start-1">
          <Field id="register-display-name" label={say("Nome de exibição")} type="text" required autoComplete="nickname" maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={say("ex: Maria Silva")} />
        </div>
        <div className="sm:col-span-2">
          <Field id="register-email" label={say("Email")} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={say("seu@email.com")} />
        </div>
        <div className="sm:col-span-2">
          <PasswordField id="register-password" label={say("Senha")} required autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder={say("Mínimo 8 caracteres")} />
        </div>
      </fieldset>

      <FormError>{error}</FormError>

      <div>
        {/* Clerk draws its robot check here when it wants a click. Without this
            element it runs an invisible check that refuses a person it is unsure
            about, with no way to prove otherwise. The check is at least 300px
            wide, which this column has on a phone of 360. */}
        <div id="clerk-captcha" data-cl-language={locale().toLowerCase()} data-cl-size="flexible" className="-mx-3 sm:mx-0" />
        <div ref={robot} className="not-empty:mb-3" />
        <SubmitButton busy={loading} busyLabel={say("Criando conta...")}>{say("Criar conta")}</SubmitButton>
      </div>
    </form>
  );
}
