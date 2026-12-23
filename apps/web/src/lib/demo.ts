// The demonstration: made-up people, so that the screens behind the login can be seen where Clerk does not work.
// It lives only in the branch visual/b-logado, which is never merged, and astro.config.mjs turns __DEMO__ on only when
// Cloudflare builds that branch: in any other build every use of it is dead code. Nothing here writes to the API.
import { rankingEnd, type Outfit, type PlayerLook, type RankedPlayer, type RankingClimb, type RankingGlance, type RankingWindow } from "@funsona/shared";
import { ALL_PREMIUM, CROWD, person } from "@/lib/demo-people";
import { gameQuiz, gameTally } from "@/lib/demo-quizzes";

declare const __DEMO__: boolean;
export const DEMO_ON = __DEMO__;

export const PEOPLE = {
  entrou: "Quem entrou",
  premium: "Quem entrou e é Premium",
  nova: "Quem acabou de criar a conta",
  veio: "Quem jogou sem conta e criou uma",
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

/** The equip screen saves here, so that what was chosen shows on the other screens. */
const OUTFIT_COOKIE = "demo_roupa";
export function keepOutfit(person: Person, outfit: unknown) {
  document.cookie = `${OUTFIT_COOKIE}_${person}=${encodeURIComponent(String(outfit))}; path=/; samesite=lax`;
}
function outfitIn(cookies: string, person: Person): Partial<Outfit> | null {
  const kept = cookies.match(new RegExp(`(?:^|;\\s*)${OUTFIT_COOKIE}_${person}=([^;]+)`))?.[1];
  try {
    return kept ? JSON.parse(decodeURIComponent(kept)) : null;
  } catch {
    return null;
  }
}

export function demoUser(person: Person | null, cookies = typeof document === "undefined" ? "" : document.cookie): UserProfile | null {
  if (!person || person === "fora") return null;
  const user = {
    entrou: BASE,
    premium: { ...BASE, display_name: "Pessoa Premium", is_premium: true, xp: 980, level: 5, outfit: { banner: "constelacao", frame: "orbita", name: "ouro", comment: "vidro" } },
    nova: { ...BASE, display_name: "Conta Nova", bio: null, xp: 0, level: 1, is_admin: false },
    veio: { ...BASE, handle: "recem_chegada", display_name: "Recém-chegada", bio: null, xp: 25, level: 1, is_admin: false },
  }[person];
  return { ...user, outfit: outfitIn(cookies, person) ?? ("outfit" in user ? user.outfit : null) } as unknown as UserProfile;
}

let bonus = 0;
// ── The ranking ──────────────────────────────────────────────────────────────
const WEEK = [412, 385, 340, 296, 251, 240, 214, 190, 172, 160, 131, 118, 96, 74, 40];
const TAIL = [78, 73, 68, 63, 58, 53, 48, 40, 22, 15, 8];
const others = (n: number): PlayerLook => ({ handle: `pessoa${n}`, display_name: `Pessoa ${n}`, level: 2 + (n % 3) });
/** Twenty-six people, and the one looking among them. */
function ranking(window: string, person: Person | null, cookies?: string): RankedPlayer[] {
  if (person === "nova" && window === "weekly") return [];
  const user = demoUser(person, cookies);
  const crowd = window === "monthly" ? ALL_PREMIUM : CROWD;
  const times = { weekly: 1, monthly: 3.4, all_time: 9 }[window] ?? 1;
  const list = [
    ...crowd.map((player, i) => ({ player, xp: Math.round(WEEK[i] * times) + 80 })),
    ...TAIL.map((xp, i) => ({ player: others(i + 1), xp: Math.round(xp * times) })),
  ];
  if (user && person !== "nova") list.push({ player: user, xp: person === "premium" ? Math.round(255 * times) + 80 + bonus : person === "veio" ? 25 + bonus : Math.round(46 * times) + bonus });
  return list.sort((a, b) => b.xp - a.xp).map((entry, i) => ({ ...entry, rank: i + 1 }));
}
function glance(person: Person | null, cookies?: string): RankingGlance {
  const window: RankingWindow = person === "nova" ? "monthly" : "weekly";
  const list = ranking(window, person, cookies);
  const user = demoUser(person, cookies);
  const at = user ? list.findIndex(({ player }) => player.handle === user.handle) : -1;
  return {
    window,
    ends_at: rankingEnd(window, new Date()),
    top: list.slice(0, 5),
    me: user && { rank: at < 0 ? null : list[at].rank, xp: at < 0 ? 0 : list[at].xp, player: user, next: at > 0 ? list[at - 1] : null },
    offer: !user?.is_premium,
  };
}
const PLAY_XP = 25;
/** The way of somebody up the week with `gained` more XP: from the one above them to the last one they passed. */
function climb(player: PlayerLook, had: number, gained: number, rest: { player: PlayerLook; xp: number }[]): RankingClimb {
  const from = had ? rest.filter(({ xp }) => xp >= had).length + 1 : null;
  const list = [...rest, { player, xp: had + gained }].sort((a, b) => b.xp - a.xp).map((entry, i) => ({ ...entry, rank: i + 1, mine: entry.player === player }));
  const to = list.findIndex(({ mine }) => mine) + 1;
  return { window: "weekly", from, to, around: list.slice(Math.max(0, to - 2), Math.min(from ?? list.length, to + 6)) };
}
/** The answer to a finished quiz. With no account it says the place this play would take. */
export function demoPlay(person: Person): { xp_gained: number; climb: RankingClimb | null; guest?: { xp: number; claim: string; climb: RankingClimb } } {
  const user = demoUser(person);
  const rest = (person === "nova" ? [] : ranking("weekly", person)).filter(({ player }) => player.handle !== user?.handle);
  if (!user) return { xp_gained: 0, climb: null, guest: { xp: PLAY_XP, claim: "exemplo", climb: climb({ handle: "", display_name: "Você", level: 1 }, 0, PLAY_XP, rest) } };
  const had = ranking("weekly", person).find(({ player }) => player.handle === user.handle)?.xp ?? 0;
  bonus = PLAY_XP;
  return { xp_gained: PLAY_XP, climb: climb(user, had, PLAY_XP, rest) };
}
/** The plays made before the account, now with an owner. */
function demoClaim(person: Person) {
  const user = demoUser(person);
  if (!user || person !== "veio") return { xp_gained: 0, climb: null };
  return { xp_gained: PLAY_XP, climb: climb(user, 0, PLAY_XP, ranking("weekly", person).filter(({ player }) => player.handle !== user.handle)) };
}

const day = (n: number) => new Date(Date.UTC(2026, 11, 20 - n)).toISOString();
const ACHIEVEMENTS: [string, string, number, string, number, number][] = [
  ["first_quiz", "🎯", 10, "quiz_count", 1, 12], ["quizzes_10", "📚", 25, "quiz_count", 10, 3], ["quizzes_50", "🔥", 50, "quiz_count", 50, 0], ["quizzes_100", "👑", 100, "quiz_count", 100, 0],
  ["xp_100", "⭐", 0, "xp", 100, 6], ["xp_500", "🌟", 0, "xp", 500, 2], ["xp_1000", "💎", 0, "xp", 1000, 0], ["xp_5000", "🏅", 0, "xp", 5000, 0],
  ["streak_3", "🔥", 15, "streak", 3, 1], ["streak_7", "⚡", 30, "streak", 7, 0], ["streak_30", "🌙", 100, "streak", 30, 0],
  ["creator_first", "✍️", 20, "quiz_created", 1, 9], ["creator_10", "🎬", 50, "quiz_created", 10, 0], ["liked_5", "❤️", 10, "likes_received", 5, 0], ["liked_50", "💜", 50, "likes_received", 50, 0],
];
function achievements(user: UserProfile, own: boolean) {
  const xp = user.xp ?? 0;
  const have: Record<string, number> = xp <= 25 ? { xp, quiz_count: xp ? 1 : 0 } : { quiz_count: 12, xp, streak: 4, quiz_created: 2, likes_received: 3 };
  return ACHIEVEMENTS.map(([slug, icon, xp_reward, criteria_type, criteria_value, ago], i) => {
    const current = have[criteria_type] ?? 0;
    const earned = current >= criteria_value;
    return { id: String(i), slug, icon, criteria_type, criteria_value, xp_reward, earned, earned_at: earned ? day(ago) : null, ...(own ? { current } : {}) };
  });
}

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

const NUMBERS = {
  started: 1284,
  finished: 1027,
  outcomes: [{ title: "Noite", count: 498 }, { title: "Tarde", count: 334 }, { title: "Manhã", count: 195 }],
  questions: [{ text: "O despertador tocou. E agora?", reached: 1284 }, { text: "Onde você rende mais?", reached: 1211 }, { text: "Qual convite você aceita na hora?", reached: 1062 }],
};

const hours = (n: number) => new Date(Date.now() - n * 36e5).toISOString();
/** The author of the catalogue's quizzes, so that one comment is theirs. */
const AUTHOR_ID = "00000000-0000-0000-0000-000000000000";
function conversation(user: UserProfile | null) {
  const says = (id: string, handle: string, ago: number, likes: number, content: string, more: object = {}) => ({
    id, content, likes, liked: false, parent_id: null, created_at: hours(ago), updated_at: hours(ago), user: { id: `p-${handle}`, ...person(handle) }, ...more,
  });
  return [
    says("c1", "marinaprado", 0.4, 14, "Deu Mercy, e eu só jogo de Mercy. Me senti observada.", { liked: true }),
    says("c1a", "caiodz", 0.3, 5, "Eu tirei Reaper e jogo de Lúcio, então alguém aqui respondeu mentindo.", { parent_id: "c1" }),
    says("c1b", "marinaprado", 0.2, 2, "Foi você 😂", { parent_id: "c1" }),
    says("c2", "igor_", 3, 0, "certeiro demais"),
    says("c3", "leonardo.m", 9, 8, "Fiz com o meu irmão do lado e a gente discutiu cada pergunta. Ele jurava que eu ia tirar Reinhardt porque eu entro na frente em tudo, e eu achava que ia dar Zenyatta porque no jogo eu fico quieto atrás e só curo.\n\nDeu Winston. Ele riu cinco minutos.\n\nRelendo o resultado, faz sentido: a parte de explicar tudo para o grupo antes de agir sou eu inteiro. A pergunta 6 é a melhor, porque nenhuma resposta parece certa e você acaba marcando a verdadeira. Só acho que podia ter mais uma opção para quem prefere não escolher lado nenhum."),
    says("c3a", "x", 8, 11, "Valeu, Leonardo! Vou pensar nessa opção para a pergunta 6.", { parent_id: "c3", user: { id: AUTHOR_ID, handle: "funsona", display_name: "FunSona", avatar_url: "/android-chrome-192x192.png", level: 12 } }),
    says("c4", "duda.reis", 26, 6, "Mandei no grupo da faculdade e ninguém tirou o mesmo que eu. Somos sete."),
    ...(user ? [says("c5", "x", 30, 1, "Refiz mudando duas respostas e virei outra pessoa. Faz sentido.", { user })] : []),
    says("c6", "sofiaaa", 75, 3, "Queria muito tirar D.Va, mas fui honesta."),
    says("c7", "pedrohq", 200, 0, "Bom."),
  ];
}

const SUBSCRIPTION = { plan: "year", amount: 3900, renews_at: "2027-12-20T12:00:00.000Z", ends_at: null, refund_until: new Date(Date.now() + 4 * 864e5).toISOString() };

/** What a write answers. Nothing leaves the browser; undefined says that this one is refused. */
export function demoWrite(path: string, method: string, body: unknown, who: Person): unknown {
  const sent = typeof body === "string" ? JSON.parse(body || "{}") : {};
  if (/^\/quizzes\/[^/]+\/results$/.test(path)) return demoPlay(who);
  if (path === "/quizzes/results/claim") return demoClaim(who);
  if (path === "/users/me/outfit") {
    keepOutfit(who, body);
    return {};
  }
  if (path === "/stripe/cancel") return sent.refund ? null : { ...SUBSCRIPTION, ends_at: SUBSCRIPTION.renews_at };
  if (path === "/stripe/resume") return SUBSCRIPTION;
  if (/\/comments$/.test(path) && method === "POST") {
    const now = new Date().toISOString();
    return { id: `novo-${now}`, content: sent.content, likes: 0, liked: false, parent_id: sent.parent_id ?? null, created_at: now, updated_at: now, user: demoUser(who) };
  }
  if (path === "/moderation/keys") return { id: "k2", key: "fsmod_exemplo_que_nao_abre_nada_0000000000000000000000000000" };
  if (path.startsWith("/moderation/")) return {};
  if (/\/(like|report)$/.test(path) || /\/comments\/[^/]+$/.test(path) || path === "/contact") return {};
  return undefined;
}

/** The made-up answer for a path, or undefined to ask the real API. */
export function demoAnswer(path: string, person: Person | null, cookies?: string): unknown {
  if (!DEMO_ON) return undefined;
  const user = demoUser(person ?? "entrou", cookies);
  const empty = person === "nova" || person === "veio";
  if (path === "/auth/me") return user ?? undefined;
  if (path === "/profiles/pessoa_exemplo") return user ?? demoUser("entrou", cookies);
  if (path === "/users/me/stats") return empty ? { current_streak: 0, quizzes_played: 0, quizzes_created: 0 } : { current_streak: 4, quizzes_played: 12, quizzes_created: 2 };
  if (path === "/users/me/activity" && empty) return { created_quizzes: [], played_quizzes: [] };
  if (/^\/users\/(me|exemplo-eu)\/achievements$/.test(path) && user) return achievements(user, path.includes("/me/"));
  if (path === "/quizzes/quiz-de-exemplo") return EXAMPLE_QUIZ;
  const [, game, more] = path.match(/^\/quizzes\/([\w-]+-de-exemplo)(\/tally|\/comments.*)?$/) ?? [];
  if (game && !more) return gameQuiz(game, BASE);
  if (game && more === "/tally") return gameTally(game);
  if (game && more && game !== "quiz-de-exemplo") return [];
  if (path === `/quizzes/${EXAMPLE_QUIZ.id}/numbers`) return NUMBERS;
  if (path === "/moderation/queue") {
    const report = (id: string, reason: string, ago: number, details: string | null = null, signed_in = true) => ({ id, reason, details, created_at: day(ago), signed_in });
    return [
      { target_type: "comment", target_id: "c1", content: "Comentário de exemplo que duas pessoas denunciaram.", hidden: false, catalogue: false, quiz: { slug: "qual-personagem-overwatch-e-voce", title: "Qual herói de Overwatch combina com o seu estilo?" }, reports: [report("1", "offense", 1), report("2", "spam", 1, "Já postou a mesma coisa em outros três quizzes.", false)] },
      { target_type: "quiz", target_id: "q1", content: "Quiz de exemplo\nUm quiz inventado, escrito por uma pessoa.", hidden: false, catalogue: false, quiz: { slug: "quiz-de-exemplo", title: "Quiz de exemplo" }, reports: [report("3", "copy", 3, "O texto é igual ao de outro site.")] },
    ];
  }
  if (path === "/moderation/messages") return [{ id: "m1", email: "exemplo@exemplo.com", message: "Oi! No quiz de Overwatch, a pergunta 4 repete uma resposta. Dá para arrumar?", created_at: day(1) }];
  if (path === "/moderation/actions") {
    return [
      { id: "a1", agent: "Agente de moderação", action: "hide", target_type: "comment", content: "Comentário de exemplo com propaganda.", note: "Propaganda repetida em quatro quizzes.", created_at: day(1), undone_at: null },
      { id: "a2", agent: null, action: "dismiss", target_type: "quiz", content: "Quiz de exemplo", note: null, created_at: day(2), undone_at: null },
    ];
  }
  if (path === "/moderation/keys") return [{ id: "k1", name: "Agente de moderação", created_at: day(6), last_used_at: day(1) }];
  if (path === "/settings/public") return { stripe_enabled: true };
  if (path === "/leaderboard/glance") return glance(person, cookies);
  if (path.startsWith("/leaderboard?")) {
    const window = new URLSearchParams(path.split("?")[1]).get("window") ?? "all_time";
    return ranking(window, person, cookies).map(({ player, xp }) => ({ [`xp_${window}`]: xp, profiles: player }));
  }
  if (/^\/quizzes\/[^/]+\/comments/.test(path)) return person === "nova" ? [] : conversation(user);
  if (path === "/stripe/subscription") return user?.is_premium ? SUBSCRIPTION : undefined;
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
