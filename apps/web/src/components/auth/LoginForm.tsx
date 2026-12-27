import { useRef, useState } from "react";
import { CodeField, Field, FormError, FormNote, PasswordField, SubmitButton, type FormSubmitEvent } from "@/components/ui/Form";
import { afterLoginUrl } from "@/lib/after-login";
import { beginOAuth, clerkErrorMessage, getClerk, type OAuthProvider } from "@/lib/clerk-client";
import { passRobotChecks } from "@/lib/robot-check";
import ResetPasswordForm from "./ResetPasswordForm";
import SocialButtons from "./SocialButtons";
import { say } from "@/lib/say";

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
  // Where the robot check of Clerk Protect shows.
  const robot = useRef<HTMLDivElement>(null);

  async function handleOAuth(strategy: OAuthProvider) {
    setError("");
    setLoading(true);
    try {
      await beginOAuth(strategy);
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível iniciar o login social.")));
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const clerk = await getClerk();
      let attempt = await passRobotChecks(await clerk.client!.signIn.create({ identifier: email, password }), robot.current!);
      // A check that came before the password was read leaves it to be sent again.
      if (attempt.status === "needs_first_factor") {
        attempt = await passRobotChecks(await attempt.attemptFirstFactor({ strategy: "password", password }), robot.current!);
      }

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
      setError(say("Essa conta exige verificação adicional. Entre pelo login social."));
      setLoading(false);
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível entrar. Tente de novo em instantes.")));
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
      const { signIn } = clerk.client!;
      // With a check waiting, this code was already accepted, and Clerk refuses it a second time.
      const answered = signIn.protectCheck ? signIn : await signIn.attemptSecondFactor({ strategy: "email_code", code });
      const attempt = await passRobotChecks(answered, robot.current!);
      if (attempt.status === "complete") {
        await clerk.setActive({ session: attempt.createdSessionId });
        window.location.href = afterLoginUrl(window.location);
        return;
      }
      setError(say("Não foi possível entrar. Tente novamente."));
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível confirmar o código. Tente de novo em instantes.")));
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
      if (askingCode) setNotice(say("Código reenviado."));
    } catch (err) {
      setError(clerkErrorMessage(err, say("Não foi possível enviar o código. Tente de novo em instantes.")));
    }
    setLoading(false);
  }

  if (askingCode) {
    return (
      <form onSubmit={handleCode} className="auth-form">
        <FormNote>
          <span>
            {say("É a sua primeira vez neste aparelho. Para confirmar que é você, enviamos um código de 6 dígitos para")}{" "}
            <b className="[overflow-wrap:anywhere]">{email}</b>.
          </span>
        </FormNote>
        <CodeField id="login-code" label={say("Código de verificação")} autoFocus value={code} onValue={setCode} />
        <FormError>{error}</FormError>
        <p role="status" className="text-center font-semibold empty:hidden">{notice}</p>
        <div>
          <div ref={robot} className="not-empty:mb-3" />
          <SubmitButton busy={loading} busyLabel={say("Confirmando...")} disabled={code.length < 6}>{say("Confirmar e entrar")}</SubmitButton>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setAskingCode(false);
              setCode("");
              setError("");
              setNotice("");
            }}
            className="act -ml-3"
          >
            {say("Voltar para o login")}
          </button>
          <span className="text-[var(--color-text-secondary)]">
            {say("Não chegou?")}{" "}
            <button type="button" disabled={loading} onClick={sendCode} className="link min-h-11">{say("Reenviar código")}</button>
          </span>
        </div>
      </form>
    );
  }

  if (resetting) return <ResetPasswordForm initialEmail={email} onBack={() => setResetting(false)} />;

  return (
    <form onSubmit={handleSubmit} className="auth-form">
      <SocialButtons action={say("Entrar")} disabled={loading} onSelect={handleOAuth} />

      <Field id="login-email" label={say("Email")} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={say("seu@email.com")} />
      <div className="relative">
        <PasswordField id="login-password" label={say("Senha")} required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
        {/* Beside the label, and after the field for the keyboard. */}
        <p className="absolute -top-2.5 right-0">
          <button
            type="button"
            onClick={() => {
              setError("");
              setResetting(true);
            }}
            className="link min-h-11"
          >
            {say("Esqueci minha senha")}
          </button>
        </p>
      </div>

      <FormError>{error}</FormError>
      <div>
        <div ref={robot} className="not-empty:mb-3" />
        <SubmitButton busy={loading} busyLabel={say("Entrando...")}>{say("Entrar")}</SubmitButton>
      </div>
    </form>
  );
}
