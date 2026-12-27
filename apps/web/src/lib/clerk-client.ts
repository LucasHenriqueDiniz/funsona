// The auth forms are fully custom UI (see LoginForm/RegisterForm) — Clerk is
// used only as the underlying client SDK via window.Clerk, which the
// @clerk/astro integration injects and loads on every page. @clerk/astro/react
// exposes no useSignIn/useSignUp hooks (only useAuth), so custom flows go
// through the loaded Clerk instance directly.

import { afterLoginUrl, keepRedirect } from "./after-login";
import { say, text, type Unsaid } from "@/lib/say";

type ClerkInstance = NonNullable<(Window & typeof globalThis)["Clerk"]>;

/**
 * Clerk gives up on its own script after 15 s and does not try again on that page. The rest is for the requests it
 * makes once the script is there.
 */
export const CLERK_TIMEOUT_MS = 20_000;

export async function getClerk(): Promise<ClerkInstance> {
  const clerk = await getClerkIfLoaded(CLERK_TIMEOUT_MS);
  if (!clerk) throw new Error("Clerk did not load");
  return clerk;
}

/** Same wait, for as long as the caller says, and resolves null instead of throwing. */
export async function getClerkIfLoaded(timeoutMs: number): Promise<ClerkInstance | null> {
  const deadline = Date.now() + timeoutMs;
  while (!window.Clerk?.loaded) {
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return window.Clerk;
}

/** The code of a Clerk API error, such as "form_identifier_not_found". */
export function clerkErrorCode(err: unknown): string | undefined {
  return (err as { errors?: Array<{ code?: string }> })?.errors?.[0]?.code;
}

/** Also said for an address with no account, when resetting a password. */
export const WRONG_CODE = text("Código incorreto. Confira o email e tente de novo.");
const BLOCKED = text("Não deu para confirmar que você não é um robô. Recarregue a página e tente de novo.");
const LEAKED = text("Essa senha apareceu em vazamentos de dados. Por segurança, crie outra em \"Esqueci minha senha\".");

/** By the code of the error, and by the field when it matters. */
const MESSAGES: Record<string, Unsaid | undefined> = {
  form_identifier_not_found: text("Email ou senha incorretos."),
  form_password_incorrect: text("Email ou senha incorretos."),
  form_password_or_identifier_incorrect: text("Email ou senha incorretos."),
  strategy_for_user_invalid: text("Essa conta não tem senha. Entre pelo Google, ou crie uma em \"Esqueci minha senha\"."),
  form_identifier_exists: text("Já existe uma conta com esse email. Entre com ela, ou troque a senha se não lembrar."),
  form_param_format_invalid__email_address: text("Esse email não parece certo. Confira e tente de novo."),
  form_param_type_invalid__email_address: text("Esse email não parece certo. Confira e tente de novo."),
  form_email_address_blocked: text("Não aceitamos email temporário. Use o seu email de verdade."),
  form_password_pwned: text("Essa senha apareceu em vazamentos de dados. Escolha outra."),
  form_password_pwned__sign_in: LEAKED,
  form_password_compromised__sign_in: LEAKED,
  form_password_untrusted__sign_in: LEAKED,
  form_password_length_too_short: text("Essa senha é curta. Use uma mais longa."),
  form_password_size_in_bytes_exceeded: text("Essa senha é longa demais. Use uma mais curta."),
  form_password_not_strong_enough: text("Essa senha é fácil de adivinhar. Use uma mais longa, ou misture palavras e números."),
  form_password_matches_identifier: text("A senha não pode ser igual ao seu email."),
  form_new_password_matches_current: text("Essa já é a sua senha. Escolha outra."),
  form_code_incorrect: WRONG_CODE,
  verification_expired: text("Esse código venceu. Peça outro em \"Reenviar código\"."),
  verification_failed: text("Foram muitos códigos errados. Peça outro em \"Reenviar código\"."),
  too_many_requests: text("Muitas tentativas. Aguarde um pouco e tente de novo."),
  user_locked: text("Muitas tentativas com a senha errada. Por segurança, espere uma hora e tente de novo."),
  session_exists: text("Você já entrou na sua conta. Recarregue a página."),
  captcha_invalid: BLOCKED,
  captcha_missing_token: BLOCKED,
  captcha_unavailable: BLOCKED,
  action_blocked: BLOCKED,
  protect_check_failed: BLOCKED,
};

/** What to say about an error of Clerk. Its own text is in English and never goes on the screen: `fallback` stands for a code that is not
 *  in the list. */
export function clerkErrorMessage(err: unknown, fallback: string): string {
  const { code, meta } = (err as { errors?: Array<{ code?: string; meta?: { paramName?: string } }> })?.errors?.[0] ?? {};
  return say(MESSAGES[`${code}__${meta?.paramName}`] ?? MESSAGES[`${code}`] ?? fallback);
}

// X/Twitter was dropped: its OAuth needs a paid developer plan, and the
// audience does not justify it. Discord stays listed because the strategy is
// wired up and only waits on credentials in the Clerk dashboard.
export type OAuthProvider = "oauth_discord" | "oauth_google";

export async function beginOAuth(strategy: OAuthProvider): Promise<void> {
  const clerk = await getClerk();
  await clerk.client?.signIn.authenticateWithRedirect({
    strategy,
    // Clerk goes straight to redirectUrlComplete for who already has an account, and through /sso-callback for
    // a new one, so that page needs the destination too.
    redirectUrl: keepRedirect("/sso-callback", window.location.search),
    redirectUrlComplete: afterLoginUrl(window.location),
  });
}
