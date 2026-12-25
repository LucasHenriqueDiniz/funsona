// The demonstration: made-up people, so that the screens behind the login can be used where Clerk does not work.
// It lives only in the branch visual/b-logado, which is never merged, and astro.config.mjs turns __DEMO__ on only when
// Cloudflare builds that branch: in any other build every use of it is dead code. Everything else is the real site, over
// an API and a database of its own: apps/api/src/demo.

import { DAILY_LOOK, type DailyLook } from "@/lib/daily";

declare const __DEMO__: boolean;
export const DEMO_ON = __DEMO__;

export const PEOPLE = {
  entrou: "Quem entrou",
  premium: "Quem entrou e é Premium",
  nova: "Quem acabou de criar a conta",
  veio: "Quem jogou sem conta e criou uma",
  escudo: "Quem passou um dia sem jogar",
  voltou: "Quem ficou uma semana fora",
  fora: "Quem não entrou",
  fechada: "Quem entrou, com a venda fechada",
  recusado: "Quem é Premium e teve o cartão recusado",
} as const;
export type Person = keyof typeof PEOPLE;

/** Who the person looking chose to be, from the cookie that /demo writes. */
export function personIn(cookies: string | null | undefined): Person {
  const chosen = cookies?.match(/(?:^|;\s*)demo=(\w+)/)?.[1] ?? "";
  return chosen in PEOPLE ? (chosen as Person) : "entrou";
}

/** The face of the challenge of the day that is being looked at: /demo?cara= writes it. */
export const lookIn = (cookies: string | null | undefined): DailyLook => (DEMO_ON && /(?:^|;\s*)cara=folhinha/.test(cookies ?? "") ? "leaf" : DAILY_LOOK);

/** What stands for a session, or null for who did not sign in. */
export function demoToken(cookies: string | null | undefined): string | null {
  const person = personIn(cookies);
  return DEMO_ON && person !== "fora" ? `demo:${person}` : null;
}

/** Signing out: the site goes on as somebody without an account. */
export const DEMO_LEAVE = "/demo?pessoa=fora&ir=/";

/** The API of the demonstration, and nothing else: with no binding it is down, and never the real one. */
export const demoApi = (binding: unknown) =>
  (binding as { fetch(input: string, init?: RequestInit): Promise<Response> } | undefined) ?? { fetch: () => Promise.resolve(Response.json({ success: false, error: "A demonstração está fora do ar." }, { status: 503 })) };

/** Categories that do not exist, to see /explore with twenty. The last four have no icon and no colour of their own. */
export const MORE_CATEGORIES: { slug: string; name: string; aliases: string[]; icon?: string; hue?: number }[] = [
  { slug: "anime", name: "Anime", aliases: [], hue: 350, icon: "M11 3l2 5.6L18.5 10.5 13 12.5 11 18l-2-5.5L3.5 10.5 9 8.6ZM18.5 16v4.5M16.2 18.3h4.6" },
  { slug: "sports", name: "Esportes", aliases: [], hue: 130, icon: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3.5 9.7c4.7.3 8 3.6 8.5 11M20.5 14.3c-4.7-.3-8-3.6-8.5-11" },
  { slug: "food", name: "Comida", aliases: [], hue: 65, icon: "M7 3.5V9a2.7 2.7 0 0 0 5.4 0V3.5M9.7 3.5v17M17.5 20.5V14H15c0-5.5.5-9 2.5-10.5Z" },
  { slug: "animals", name: "Animais", aliases: [], hue: 110, icon: "M12 12.5c2.5 0 5.3 2.8 5.3 5.2 0 1.7-1.3 2.3-2.6 2.3-1.1 0-1.7-.5-2.7-.5s-1.6.5-2.7.5c-1.3 0-2.6-.6-2.6-2.3 0-2.4 2.8-5.2 5.3-5.2ZM5 10v.6M9.3 5.5v.8M14.7 5.5v.8M19 10v.6" },
  { slug: "travel", name: "Viagem", aliases: [], hue: 215, icon: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM15.7 8.3l-2.2 5.2-5.2 2.2 2.2-5.2Z" },
  { slug: "fashion", name: "Moda", aliases: [], hue: 320, icon: "M8.5 4L3.5 7l2 4L7.5 10v9.5h9V10l2 1 2-4-5-3c-.6 1.5-1.8 2.3-3.5 2.3S9.1 5.5 8.5 4Z" },
  { slug: "science", name: "Ciência", aliases: [], hue: 175, icon: "M9 3.5h6M10.5 3.5v6L5 18.3a1.5 1.5 0 0 0 1.3 2.2h11.4a1.5 1.5 0 0 0 1.3-2.2L13.5 9.5v-6M8 14.5h8" },
  { slug: "horror", name: "Terror", aliases: [], hue: 20, icon: "M5.5 20.5V11a6.5 6.5 0 0 1 13 0v9.5l-2.2-1.7-2.1 1.7-2.2-1.7-2.2 1.7-2.1-1.7ZM9.7 11v.1M14.3 11v.1" },
  { slug: "signs", name: "Signos", aliases: [], hue: 280, icon: "M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10Z" },
  { slug: "history", name: "História", aliases: [], hue: 75, icon: "M7 3.5h10M7 20.5h10M8 3.5C8 8.5 16 8.5 16 12s-8 3.5-8 8.5M16 3.5C16 8.5 8 8.5 8 12s8 3.5 8 8.5" },
  { slug: "books", name: "Conhecimentos gerais", aliases: [], hue: 190, icon: "M12 6.5C10 5 7 4.5 3.5 4.7v13.6c3.5-.2 6.5.3 8.5 1.8 2-1.5 5-2 8.5-1.8V4.7C17 4.5 14 5 12 6.5ZM12 6.5v13.6" },
  { slug: "cars", name: "Carros", aliases: [] },
  { slug: "tech", name: "Tecnologia", aliases: [] },
  { slug: "nature", name: "Natureza", aliases: [] },
  { slug: "memes", name: "Memes", aliases: [] },
];
