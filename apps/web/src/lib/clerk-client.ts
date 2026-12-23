// The auth forms are fully custom UI (see LoginForm/RegisterForm) — Clerk is
// used only as the underlying client SDK via window.Clerk, which the
// @clerk/astro integration injects and loads on every page. @clerk/astro/react
// exposes no useSignIn/useSignUp hooks (only useAuth), so custom flows go
// through the loaded Clerk instance directly.

import { afterLoginUrl, keepRedirect } from "./after-login";

type ClerkInstance = NonNullable<(Window & typeof globalThis)["Clerk"]>;

/**
 * Clerk gives up on its own script after 15 s and does not try again on that page. The rest is for the requests it
 * makes once the script is there.
 */
export const CLERK_TIMEOUT_MS = 20_000;

export async function getClerk(): Promise<ClerkInstance> {
  const clerk = await getClerkIfLoaded(CLERK_TIMEOUT_MS);
  if (!clerk) throw new Error("Clerk não carregou");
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

/** Maps Clerk API errors to short pt-BR messages; falls back to Clerk's own text. */
export function clerkErrorMessage(err: unknown, fallback: string): string {
  const first = (err as { errors?: Array<{ code?: string; longMessage?: string; message?: string }> })
    ?.errors?.[0];
  if (!first) return fallback;
  switch (first.code) {
    case "form_identifier_not_found":
    case "form_password_incorrect":
      return "Email ou senha incorretos";
    case "form_identifier_exists":
      return "Já existe uma conta com esse email ou nome de usuário";
    case "form_username_invalid_character":
    case "form_username_invalid_length":
      return "Nome de usuário inválido";
    case "form_password_pwned":
      return "Essa senha apareceu em vazamentos de dados — escolha outra";
    case "form_password_length_too_short":
      return "A senha precisa ter pelo menos 8 caracteres";
    case "form_password_not_strong_enough":
      return "Essa senha é fácil de adivinhar. Use uma mais longa ou misture palavras e números";
    case "form_code_incorrect":
      return "Código incorreto. Confira o email e tente de novo";
    case "verification_expired":
      return "Código expirado. Reenvie e tente novamente";
    case "too_many_requests":
      return "Muitas tentativas. Aguarde um pouco e tente de novo";
    default:
      return first.longMessage || first.message || fallback;
  }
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
