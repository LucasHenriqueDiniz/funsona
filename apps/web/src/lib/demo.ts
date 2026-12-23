// The demonstration: made-up people, so that the screens behind the login can be seen where Clerk does not work.
// It lives only in the branch visual/b-logado, which is never merged, and astro.config.mjs turns __DEMO__ on only when
// Cloudflare builds that branch: in any other build every use of it is dead code. Nothing here writes to the API.
declare const __DEMO__: boolean;
export const DEMO_ON = __DEMO__;

export const PEOPLE = {
  entrou: "Quem entrou",
  premium: "Quem entrou e é Premium",
  nova: "Quem acabou de criar a conta",
  fora: "Quem não entrou",
} as const;
export type Person = keyof typeof PEOPLE;

/** Who the person looking chose to be, from the cookie that /demo writes. */
export function personIn(cookies: string | null | undefined): Person {
  const chosen = cookies?.match(/(?:^|;\s*)demo=(\w+)/)?.[1] ?? "";
  return chosen in PEOPLE ? (chosen as Person) : "entrou";
}
export const demoPerson = (cookies: string | null | undefined): Person | null => (DEMO_ON ? personIn(cookies) : null);
export const browserPerson = (): Person | null => (DEMO_ON && typeof document !== "undefined" ? personIn(document.cookie) : null);

const BASE = {
  id: "exemplo-eu",
  handle: "pessoa_exemplo",
  display_name: "Pessoa de Exemplo",
  bio: "Perfil inventado para ver as telas. Gosto de quiz de anime e erro todas de futebol.",
  avatar_url: null,
  banner_url: null,
  xp: 260,
  level: 3,
  is_premium: false,
  is_admin: true,
  stripe_customer_id: null,
};

export function demoUser(person: Person | null): UserProfile | null {
  if (!person || person === "fora") return null;
  const user = {
    entrou: BASE,
    premium: { ...BASE, display_name: "Pessoa Premium", is_premium: true, xp: 980, level: 5 },
    nova: { ...BASE, display_name: "Conta Nova", bio: null, xp: 0, level: 1, is_admin: false },
  }[person];
  return user as unknown as UserProfile;
}

const day = (n: number) => new Date(Date.UTC(2026, 11, 20 - n)).toISOString();
const someone = (n: number) => ({ handle: `exemplo${n}`, display_name: `Pessoa de exemplo ${n}`, avatar_url: null, level: 9 - n });
const ACHIEVEMENTS: [string, string, number, number | null][] = [
  ["first_quiz", "🎯", 10, 12], ["quizzes_10", "🔎", 50, 3], ["quizzes_50", "🎮", 200, null], ["quizzes_100", "👑", 500, null],
  ["xp_100", "⚡", 20, 6], ["xp_1000", "🚀", 100, null], ["streak_7", "🔥", 70, null],
];

const options = (texts: [string, string][]) => texts.map(([text, outcome_key], i) => ({ id: `o${i}`, text, outcome_key }));
/** A quiz in the format that the editor opens whole. The catalogue's own are older, and there it edits only the texts. */
export const EXAMPLE_QUIZ = {
  id: "quiz-exemplo",
  slug: "quiz-de-exemplo",
  author_id: BASE.id,
  author: BASE,
  ads_eligible: false,
  status: "PUBLISHED",
  language: "pt",
  title: "Que hora do dia combina com você?",
  description: "Um quiz inventado para mostrar a edição. Responda três perguntas e descubra a sua hora.",
  cover_url: "https://api.funsona.com/media/quiz-images/editorial/qual-personagem-e-mais-parecido-com-voce/cover-c8591b82b9.webp",
  type: "PERSONALITY",
  tags: ["personality"],
  intro_content: { context: "", what_youll_learn: "", how_scoring_works: "" },
  likes_count: 3,
  attempts_count: 12,
  created_at: "2026-12-10T12:00:00.000Z",
  updated_at: "2026-12-10T12:00:00.000Z",
  content: {
    questions: [
      { id: "q1", text: "O despertador tocou. E agora?", options: options([["Já estava de pé", "manha"], ["Mais cinco minutos", "tarde"], ["Que despertador?", "noite"]]) },
      { id: "q2", text: "Onde você rende mais?", options: options([["Na rua, com sol", "manha"], ["Numa mesa com café", "tarde"], ["No quarto, em silêncio", "noite"]]) },
      { id: "q3", text: "Qual convite você aceita na hora?", options: options([["Café na padaria", "manha"], ["Cinema às quatro", "tarde"], ["Show que começa tarde", "noite"]]) },
    ],
    outcomes: [
      { key: "manha", title: "Manhã", description: "Você resolve o dia antes do almoço e ainda sobra tempo." },
      { key: "tarde", title: "Tarde", description: "Você engrena devagar e, quando engrena, ninguém para." },
      { key: "noite", title: "Noite", description: "Suas melhores ideias chegam quando a casa já dormiu." },
    ],
  },
};

/** The made-up answer for a path, or undefined to ask the real API. */
export function demoAnswer(path: string, person: Person | null): unknown {
  if (!DEMO_ON) return undefined;
  const user = demoUser(person ?? "entrou");
  const empty = person === "nova";
  if (path === "/auth/me") return user ?? undefined;
  if (path === "/profiles/pessoa_exemplo") return user ?? demoUser("entrou");
  if (path === "/users/me/stats") return empty ? { current_streak: 0, quizzes_played: 0, quizzes_created: 0 } : { current_streak: 4, quizzes_played: 12, quizzes_created: 2 };
  if (path === "/users/me/activity" && empty) return { created_quizzes: [], played_quizzes: [] };
  if (/^\/users\/(me|exemplo-eu)\/achievements$/.test(path)) {
    return ACHIEVEMENTS.map(([slug, icon, xp_reward, ago], i) => ({
      id: String(i), slug, icon, criteria_type: "", criteria_value: 1, xp_reward,
      earned: !empty && ago !== null, earned_at: empty || ago === null ? null : day(ago),
    }));
  }
  if (path === "/quizzes/quiz-de-exemplo") return EXAMPLE_QUIZ;
  if (path === "/moderation/reports") {
    return [
      { id: "1", target_type: "comment", target_id: "c1", reason: "Ofensa", created_at: day(1), reporter: someone(1), target: { content: "Comentário de exemplo que alguém denunciou.", quiz_id: "q", hidden: false, deleted_at: null } },
      { id: "2", target_type: "quiz", target_id: "q1", reason: null, created_at: day(3), reporter: someone(2), target: { title: "Quiz de exemplo", slug: "qual-personagem-overwatch-e-voce", status: "PUBLISHED" } },
    ];
  }
  if (path.startsWith("/leaderboard?")) {
    return [1840, 1420, 990, 760, 510, 430, 220, 90].map((xp, i) => ({ xp_all_time: xp, xp_weekly: xp / 10, xp_monthly: xp / 2, profiles: someone(i + 1) }));
  }
  if (/^\/quizzes\/[^/]+\/comments/.test(path)) {
    return [
      { id: "1", content: "Deu Mercy, e eu só jogo de Mercy. Me senti observada.", created_at: day(1), updated_at: day(1), user: { id: "p1", ...someone(1) } },
      { id: "2", content: "Refiz mudando duas respostas e virei Winston. Faz sentido.", created_at: day(2), updated_at: day(2), user: user ?? { id: "p2", ...someone(2) } },
    ];
  }
  return undefined;
}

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
