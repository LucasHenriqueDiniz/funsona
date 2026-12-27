import { HANDLE } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";
import { say, translate } from "@/lib/say";

/** What the field of an address takes, in every form that has one. */
export const handleInput = () => ({
  type: "text",
  required: true,
  autoComplete: "off",
  autoCapitalize: "none",
  spellCheck: false,
  minLength: HANDLE.min,
  maxLength: HANDLE.max,
  pattern: HANDLE.pattern,
  title: translate(HANDLE.rules),
}) as const;

/** Changes the address of who is signed in. Returns what to say when it did not work. */
export async function saveHandle(handle: string): Promise<string | null> {
  const res = await apiFetch("/users/me/handle", { method: "PUT", auth: "required", body: JSON.stringify({ handle }) });
  if (!res.error) return null;
  if (res.unauthenticated) return say("Sua sessão expirou. Entre novamente.");
  // These come with the reason, written for the screen.
  return [400, 409, 429].includes(res.status) ? res.error : say("Não deu para salvar agora. Tente de novo.");
}
