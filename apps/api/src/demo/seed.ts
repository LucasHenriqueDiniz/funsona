import { calculateLevel, dayInBrazil, daysBefore, rankingStart, SEED_AUTHOR_ID, type Outfit, type PlayerLook } from "@funsona/shared";
import type { Env } from "../index.js";
import { getDb, openPieces } from "../db/client.js";
import { CONVERSATION, EXAMPLE_CONTENT, MESSAGE, REPORTS } from "./words.js";
import { GAMES, TALLIES } from "./games.js";
import { CROWD } from "./people.js";

// The start of the demonstration. Everybody here is made up; the quizzes are the public ones, from demo_catalogue.

type Bindings = Env["Bindings"];
type Row = Record<string, unknown>;
const HOUR = 36e5;
const DAY = 24 * HOUR;

/** The people somebody can be. The id is what the browser sends: see clerk.ts. */
const PERSONAS = [
  { id: "entrou", handle: "pessoa_exemplo", display_name: "Pessoa de Exemplo", bio: "Perfil inventado para ver as telas. Gosto de quiz de anime e erro todas de futebol.", is_admin: 1, week: 46, before: 214, plays: 11 },
  { id: "premium", handle: "pessoa_premium", display_name: "Pessoa Premium", bio: "Perfil inventado, com tudo do Premium.", is_admin: 0, week: 335, before: 645, plays: 14, outfit: { banner: "constelacao", frame: "orbita", name: "ouro", comment: "vidro" } },
  { id: "recusado", handle: "pessoa_recusada", display_name: "Pessoa com Cartão Recusado", bio: null, is_admin: 0, week: 0, before: 120, plays: 4, outfit: { banner: "aurora", frame: "coroa", name: "ouro", comment: "vidro" } },
  { id: "escudo", handle: "pessoa_do_escudo", display_name: "Pessoa do Escudo", bio: null, is_admin: 0, week: 60, before: 180, plays: 9 },
  { id: "voltou", handle: "pessoa_que_voltou", display_name: "Pessoa que Voltou", bio: null, is_admin: 0, week: 0, before: 260, plays: 12 },
  { id: "nova", handle: "conta_nova", display_name: "Conta Nova", bio: null, is_admin: 0, week: 0, before: 0, plays: 0 },
];
const ARRIVED = { id: "veio", clerk_user_id: "veio", handle: "recem_chegada", display_name: "Recém-chegada" };

/** What each one of the crowd made this week. Then come the ones with fewer points. */
const WEEK = [412, 385, 340, 296, 251, 240, 214, 190, 172, 160, 131, 118, 96, 74, 40].map((xp) => xp + 80);
const TAIL = [78, 73, 68, 63, 58, 53, 48, 40, 22, 15, 8];

/** The quizzes that the screens of /demo open: nobody has played them, so that a play is worth XP. */
const FRESH = ["qual-personagem-overwatch-e-voce", "qual-personagem-sanrio-voce-e-descubra-seu-personagem-sanrio-favorito", "qual-personagem-jojo-e-voce-descubra-com-nosso-quiz"];

/** One INSERT for all the rows, which come as JSON: a batch of D1 has room for few statements. */
function insert(db: D1Database, table: string, rows: Row[]) {
  const columns = [...new Set(rows.flatMap(Object.keys))];
  return db
    .prepare(`INSERT INTO ${table} (${columns.join(", ")}) SELECT ${columns.map((name) => `json_extract(value, '$.${name}')`).join(", ")} FROM json_each(?)`)
    .bind(JSON.stringify(rows));
}

const CATALOGUE_COLUMNS = ["id", "slug", "title", "description", "cover_url", "type", "content", "intro_content", "language", "tags", "likes_count", "attempts_count", "completions_count", "created_at", "updated_at"];

export async function seed(env: Bindings, now: Date) {
  const db = getDb(env);
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
  const site = (env as Bindings & { SITE: string }).SITE;

  const { results: tables } = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name NOT IN ('achievements', 'd1_migrations', 'demo_catalogue', 'write_limits')")
    .all<{ name: string }>();
  const { results: catalogue } = await db.prepare("SELECT id, json_extract(row, '$.slug') AS slug FROM demo_catalogue ORDER BY id").all<{ id: string; slug: string }>();
  const played = catalogue.filter(({ slug }) => !FRESH.includes(slug));
  const talked = catalogue.find(({ slug }) => slug === FRESH[0]);

  // ── People ──
  const crowd = [
    ...CROWD.map((player, i) => ({ player, week: WEEK[i] })),
    ...TAIL.map((week, i) => ({ player: { handle: `pessoa${i + 1}`, display_name: `Pessoa ${i + 1}` } as PlayerLook, week })),
  ].map(({ player, week }) => ({ id: `p-${player.handle}`, week, before: Math.round(week * 5.5), plays: 6, bio: null, is_admin: 0, ...player }));
  const people = [...PERSONAS, ...crowd] as (Omit<(typeof crowd)[number], "outfit"> & { outfit?: Partial<Outfit> | null })[];
  const profiles = people.map(({ id, handle, display_name, bio, is_admin, avatar_url, is_premium, outfit, week, before }) => ({
    id, clerk_user_id: id, handle, display_name, bio, is_admin, avatar_url: avatar_url ?? null, is_premium: Number(is_premium || id === "premium"),
    outfit: outfit ? JSON.stringify(outfit) : null, xp: week + before, level: calculateLevel(week + before), created_at: ago(90 * DAY), updated_at: ago(HOUR),
  }));

  // ── Plays: the XP of before, over the last weeks, and one play in this one ──
  const weekStart = Date.parse(rankingStart("weekly", now)!);
  const plays = people.flatMap(({ id, week, before, plays: count }, n) => [
    ...Array.from({ length: count }, (_, i) => ({ quiz: i + n, xp: Math.floor(before / count) + (i < before % count ? 1 : 0), at: ago((9 + i * 3) * DAY + n * HOUR / 7) })),
    ...(week ? [{ quiz: count + n, xp: week, at: new Date(weekStart + (now.getTime() - weekStart) * (0.2 + (n % 7) / 10)).toISOString() }] : []),
  ].map(({ quiz, xp, at }, i) => ({ id: `r-${id}-${i}`, quiz_id: played[quiz % played.length]?.id, user_id: id, quiz_type: "PERSONALITY", result_type: "PERSONALITY_TALLY", result_value: "", xp_gained: xp, created_at: at })));

  // ── Quizzes that people made ──
  const example = (id: string, author_id: string, more: Row = {}) => ({
    id, slug: id, author_id, type: "PERSONALITY", game: null, status: "PUBLISHED", title: "Que hora do dia combina com você?",
    description: "Um quiz inventado para mostrar a edição. Responda três perguntas e descubra a sua hora.",
    cover_url: "https://api.funsona.com/media/quiz-images/editorial/qual-personagem-e-mais-parecido-com-voce/cover-c8591b82b9.webp",
    content: JSON.stringify(EXAMPLE_CONTENT), settings: "{}", tags: '["personality"]', likes_count: 1, attempts_count: 12, created_at: ago(13 * DAY), updated_at: ago(13 * DAY), ...more,
  });
  const quizzes = [
    example("quiz-de-exemplo", "entrou"),
    example("quiz-premium-de-exemplo", "premium", { settings: JSON.stringify({ theme: { scene: null, hue: 275 } }), attempts_count: 1027 }),
    example("rascunho-de-exemplo", "entrou", { status: "DRAFT", title: "Que tipo de viajante é você?", description: null, attempts_count: 0, likes_count: 0 }),
    // Published before the rules of today, so its profile card says what to fix.
    example("quiz-com-problema-de-exemplo", "entrou", {
      type: "TRIVIA", title: "Você conhece o céu à noite?", description: "Três perguntas sobre estrelas e planetas.", attempts_count: 4, likes_count: 0,
      cover_url: "https://api.funsona.com/media/quiz-images/editorial/teste-de-personalidade-divertido-e-revelador-3/cover-3c3b8a8117.webp",
      content: JSON.stringify({ questions: ["Qual é o planeta mais perto do Sol?", "Qual estrela aponta o sul?", "Quantas luas tem Marte?"].map((text, i) => ({ id: `q${i}`, text, options: ["Mercúrio", "Vênus"].map((name, n) => ({ id: "ab"[n], text: name, is_correct: i < 2 && n === 0 })) })) }),
    }),
    ...Object.entries(GAMES).map(([slug, { type, title, description, cover_url, content }]) =>
      example(slug, "entrou", { type: type === "GUESS" ? "TRIVIA" : "PERSONALITY", game: type, title, description, cover_url, content: JSON.stringify(content).replaceAll('"/demo/', `"${site}/demo/`) })
    ),
  ];

  // ── What was counted ──
  const count = (quiz_id: string, kind: string, counts: Record<string, number>) => Object.entries(counts).map(([key, n]) => ({ quiz_id, kind, key, n }));
  const counts = [
    ...["quiz-de-exemplo", "quiz-premium-de-exemplo"].flatMap((id) => [...count(id, "reached", { 0: 73, 1: 149, 2: 35, end: 1027 }), ...count(id, "result", { noite: 498, tarde: 334, manha: 195 })]),
    ...Object.entries(TALLIES).flatMap(([slug, tally]) => count(slug, "pick", Object.fromEntries(Object.entries(tally).flatMap(([part, votes]) => Object.entries(votes).map(([choice, n]) => [`${part}:${choice}`, n]))))),
  ];

  // ── Conversation ──
  const comments = CONVERSATION.map(({ id, who, hours, content, parent }) => ({
    id, quiz_id: talked?.id, user_id: who === "site" ? SEED_AUTHOR_ID : PERSONAS.some((one) => one.id === who) ? who : `p-${who}`, content, parent_id: parent ?? null, created_at: ago(hours * HOUR), updated_at: ago(hours * HOUR),
  }));
  const likes = CONVERSATION.flatMap(({ id, likes: total }) => crowd.slice(0, total).map((one) => ({ comment_id: id, user_id: one.id, created_at: ago(HOUR) })));

  // ── Achievements, the day each one came ──
  const earned = (user_id: string, list: [string, number][]) => list.map(([slug, days]) => ({ user_id, achievement_id: `ach_${slug}`, earned_at: ago(days * DAY) }));
  const achievements = [
    ...earned("entrou", [["first_quiz", 39], ["quizzes_10", 9], ["xp_100", 24], ["streak_3", 1], ["creator_first", 13]]),
    ...earned("premium", [["first_quiz", 48], ["quizzes_10", 21], ["xp_100", 39], ["xp_500", 15], ["streak_3", 30], ["streak_7", 26], ["creator_first", 13]]),
    ...crowd.flatMap(({ id }) => earned(id, [["first_quiz", 30], ["xp_100", 20]])),
  ];
  const today = dayInBrazil(now);

  await db.batch([
    db.prepare("PRAGMA defer_foreign_keys = on"),
    ...tables.map(({ name }) => db.prepare(`DELETE FROM ${name}`)),
    insert(db, "profiles", [{ id: SEED_AUTHOR_ID, handle: "admin", display_name: "Equipe FunSona", xp: 0, level: 1, avatar_url: `${site}/android-chrome-192x192.png` }]),
    insert(db, "profiles", profiles),
    db
      .prepare(`INSERT INTO quizzes (${CATALOGUE_COLUMNS.join(", ")}, author_id, status, ads_eligible) SELECT ${CATALOGUE_COLUMNS.map((name) => `json_extract(row, '$.${name}')`).join(", ")}, ?, 'PUBLISHED', 1 FROM demo_catalogue`)
      .bind(SEED_AUTHOR_ID),
    insert(db, "quizzes", quizzes),
    insert(db, "quiz_results", plays),
    db.prepare("INSERT INTO leaderboard (user_id, xp_all_time, updated_at) SELECT id, xp, updated_at FROM profiles WHERE xp > 0"),
    insert(db, "user_streaks", [
      { user_id: "entrou", current_streak: 4, longest_streak: 4, last_activity_date: daysBefore(today, 1), run: "PPPP" },
      { user_id: "premium", current_streak: 9, longest_streak: 12, last_activity_date: daysBefore(today, 1), run: "PPPPPPP" },
      { user_id: "escudo", current_streak: 5, longest_streak: 8, last_activity_date: daysBefore(today, 2), run: "PPPPP" },
      { user_id: "voltou", current_streak: 12, longest_streak: 12, last_activity_date: daysBefore(today, 8), run: "PPPPPPP" },
    ]),
    insert(db, "user_achievements", achievements),
    insert(db, "quiz_counts", counts),
    insert(db, "quiz_comments", comments),
    insert(db, "comment_likes", likes),
    insert(db, "subscriptions", [{ id: "demo_year_premium", customer_id: "demo", profile_id: "premium", status: "active", current_period_end: new Date(now.getTime() + 362 * DAY).toISOString(), created_at: ago(3 * DAY), synced_at: ago(3 * DAY) }, { id: "demo_month_recusado", customer_id: "demo", profile_id: "recusado", status: "past_due", current_period_end: new Date(now.getTime() + 29 * DAY).toISOString(), created_at: ago(32 * DAY), synced_at: ago(DAY) }]),
    insert(db, "content_reports", REPORTS.map(({ hours, ...report }) => ({ ...report, created_at: ago(hours * HOUR) }))),
    insert(db, "contact_messages", [{ ...MESSAGE, created_at: ago(DAY) }]),
    db.prepare("INSERT INTO demo_state (key, value) VALUES ('seeded_on', ?)").bind(dayInBrazil(now)),
  ]);
  // What they played for is already open, so nobody is told about it on the first visit.
  for (const { id } of PERSONAS) await openPieces(env, id);
  await newAccount(env, now);
}

/** Somebody who has just signed up, with nothing of who did it before. */
export async function newAccount(env: Bindings, now: Date) {
  const db = getDb(env);
  await db.batch([
    db.prepare("DELETE FROM quiz_results WHERE user_id = ?").bind(ARRIVED.id),
    db.prepare("DELETE FROM profiles WHERE id = ?").bind(ARRIVED.id),
    insert(db, "profiles", [{ ...ARRIVED, xp: 0, level: 1, created_at: now.toISOString() }]),
  ]);
}
