import { readsThroughOwnServer } from "@/lib/public-env";

// Only in the branch visual/b-logado, which is never merged: a made-up person, so that the screens behind the login can
// be seen on a preview, where Clerk does not work. Nothing here reaches the API.
export const isDemo = (hostname: string) => readsThroughOwnServer(hostname);

export const DEMO_USER = {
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
} as unknown as UserProfile;

const day = (n: number) => new Date(Date.UTC(2026, 11, 20 - n)).toISOString();
const person = (n: number) => ({ handle: `exemplo${n}`, display_name: `Pessoa de exemplo ${n}`, avatar_url: null, level: 9 - n });

const DATA: [RegExp, unknown][] = [
  [/^\/auth\/me$/, DEMO_USER],
  [/^\/profiles\/pessoa_exemplo$/, DEMO_USER],
  [/^\/users\/me\/stats$/, { current_streak: 4, quizzes_played: 12, quizzes_created: 2 }],
  [
    /^\/users\/(me|exemplo-eu)\/achievements$/,
    [
      ["first_quiz", "🎯", 10, 12], ["quizzes_10", "🔎", 50, 3], ["quizzes_50", "🎮", 200, null], ["quizzes_100", "👑", 500, null],
      ["xp_100", "⚡", 20, 6], ["xp_1000", "🚀", 100, null], ["streak_7", "🔥", 70, null],
    ].map(([slug, icon, xp_reward, ago], i) => ({ id: String(i), slug, icon, criteria_type: "", criteria_value: 1, xp_reward, earned: ago !== null, earned_at: ago === null ? null : day(ago as number) })),
  ],
  [
    /^\/moderation\/reports$/,
    [
      { id: "1", target_type: "comment", target_id: "c1", reason: "Ofensa", created_at: day(1), reporter: person(1), target: { content: "Comentário de exemplo que alguém denunciou.", quiz_id: "q", hidden: false, deleted_at: null } },
      { id: "2", target_type: "quiz", target_id: "q1", reason: null, created_at: day(3), reporter: person(2), target: { title: "Quiz de exemplo", slug: "qual-personagem-overwatch-e-voce", status: "PUBLISHED" } },
    ],
  ],
  [
    /^\/leaderboard\?/,
    [1840, 1420, 990, 760, 510, 430, 220, 90].map((xp, i) => ({ xp_all_time: xp, xp_weekly: xp / 10, xp_monthly: xp / 2, profiles: person(i + 1) })),
  ],
  [
    /^\/quizzes\/[^/]+\/comments/,
    [
      ["1", "Deu Mercy, e eu só jogo de Mercy. Me senti observada.", 1, person(1)],
      ["2", "Refiz mudando duas respostas e virei Winston. Faz sentido.", 2, { ...DEMO_USER }],
    ].map(([id, content, ago, user]) => ({ id, content, created_at: day(ago as number), updated_at: day(ago as number), user: { id: (user as { id?: string }).id ?? `p${id}`, ...(user as object) } })),
  ],
];

/** The made-up answer for a path, or undefined to ask the real API. */
export function demoAnswer(path: string): unknown {
  return DATA.find(([pattern]) => pattern.test(path))?.[1];
}
