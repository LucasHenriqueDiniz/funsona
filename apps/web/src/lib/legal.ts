import { text } from "@/lib/say";
// Shared legal copy reused across Footer.astro and quiz/[slug].astro so the
// wording stays in sync in one place.
export const BRAND_DISCLAIMER =
  text("Alguns quizzes falam de marcas, obras, personagens e pessoas reais, por diversão. Os nomes e as imagens são dos seus donos. O FunSona é um site independente: não é oficial, não tem ligação com eles e não é endossado por eles.");
