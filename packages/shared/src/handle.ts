import { z } from "zod";

/** The address of a profile, /profile/<handle>, from what the person typed. */
export const handleFrom = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);

/** Under /profile these are pages of the site, and nobody would reach the profile. */
export const isPageHandle = (handle: string) => handle === "me" || handle === "customize";

export const HANDLE = {
  min: 4,
  max: 30,
  pattern: "(?=.*[a-zA-Z])[a-zA-Z0-9_]+",
  rules: "De 4 a 30 caracteres: letras sem acento, números e underscores. Não pode ter só números.",
  taken: "Esse nome de usuário já tem dono. Escolha outro.",
} as const;

/** What a person chose, as it is kept. */
export const HandleSchema = z
  .string()
  .max(HANDLE.max)
  .regex(new RegExp(`^${HANDLE.pattern}$`))
  .transform(handleFrom)
  .refine((handle) => handle.length >= HANDLE.min);

/** The address of who did not choose one, as somebody who comes from Google. It says nothing about them. */
export const neutralHandle = () => `fun_${crypto.randomUUID().slice(0, 8)}`;
export const isNeutralHandle = (handle: string) => /^fun_[0-9a-f]{8}$/.test(handle);

const plain = (text: string) => handleFrom(text).replaceAll("_", "");

/** Whether the start of the email can be read in the address, to tell the person. */
export function showsEmail(handle: string, email?: string | null): boolean {
  const start = plain(email?.split("@")[0] ?? "");
  return start.length > 3 && plain(handle).includes(start);
}
