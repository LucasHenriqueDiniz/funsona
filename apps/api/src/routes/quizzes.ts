import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  CreateQuizSchema,
  UpdateQuizSchema,
  CreateQuizResultSchema,
  DAILY,
  dayInBrazil,
  joinStreaks,
  keepsNoResult,
  nextPiece,
  NO_STREAK,
  playOn,
  publishProblems,
  QuizLanguageSchema,
  type Credits,
  type PlayedDay,
  type PlayerLook,
  type QuizTheme,
  type StoredQuizContent,
} from "@funsona/shared";
import type { Env } from "../index.js";
import { authMiddleware, requireAuth, currentUserId } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/admin.js";
import { partsOf, quizXp } from "../domain/quiz-xp.js";
import { deleteQuizImages } from "../lib/quiz-images.js";
import { pageNumber } from "../lib/page.js";
import { withinLimit, writeLimit } from "../lib/write-limit.js";
import {
  LISTED,
  getDb,
  newId,
  getQuizBySlug,
  getQuizById,
  listQuizzes,
  insertQuiz,
  updateQuiz,
  deleteQuiz,
  slugExists,
  getSlugRedirect,
  syncQuizTags,
  incrementQuizAttempts,
  likeQuiz,
  unlikeQuiz,
  hasLiked,
  insertQuizResult,
  hasPlayed,
  hasVoted,
  visitorPlay,
  openPieces,
  getProfileById,
  isAdmin,
  parseJson,
  serializeQuiz,
} from "../db/client.js";
import { challengeDay, hadDaily } from "../db/daily.js";
import { readStreak, saveStreak } from "../db/streak.js";
import { closeReportsOfDeleted } from "../db/moderation.js";
import { countFinished, countLeft, numbersOf, tallyOf } from "../db/quiz-counts.js";
import { weeklyClimb } from "../db/ranking.js";
import { endOfPlay, playStart, playTicket, readTicket, readVisitorDays, visitorDays } from "../lib/play-ticket.js";
import { takeReport } from "../lib/report.js";

const quizzesApp = new Hono<Env>();

/** A visitor in the ranking of the week, where nobody is saved. */
const VISITOR: PlayerLook = { handle: "", display_name: "Você", level: 1 };
const ClaimSchema = z.object({ claims: z.array(z.string().max(1000)).max(20), days: z.string().max(600).nullish() }).refine(({ claims, days }) => claims.length > 0 || days);
const LeftSchema = z.object({ at: z.number().int().min(0), before: z.number().int().min(0).nullish() });

/** Something that goes along with a play and is not worth losing it. */
async function extra<T>(what: string, run: () => Promise<T>): Promise<T | null> {
  try {
    return await run();
  } catch (error) {
    console.error(`[PLAY] ${what}`, error instanceof Error ? error.message : error);
    return null;
  }
}

/** Whether the votes of a play of a poll count. An account that voted already sends only the questions that the author added since
 *  then, so all of them again is a second vote. A connection has a limit, with or without an account: that is what holds whoever
 *  insists. The play itself is saved either way. */
async function votesCount(c: Context<Env>, quizId: string, { questions }: StoredQuizContent, answers: Record<string, string>): Promise<boolean> {
  const userId = c.get("userId");
  if (userId && (questions ?? []).every(({ id }) => id && id in answers) && (await hasVoted(c.env, userId, quizId))) return false;
  return withinLimit(c, "vote", quizId);
}

/** What saved plays did to the person's place in the week. Null when they brought no XP. */
async function climbOf(env: Env["Bindings"], userId: string, plays: { id: string; xp_gained: number }[]) {
  const gained = plays.reduce((sum, play) => sum + play.xp_gained, 0);
  if (gained === 0) return null;
  return extra("climb", async () => {
    const { handle, display_name, avatar_url, level, is_premium, outfit } = (await getProfileById(env, userId))!;
    return weeklyClimb(env, { handle, display_name, avatar_url, level, is_premium, outfit }, gained, { userId, playIds: plays.map(({ id }) => id) });
  });
}

/** The pieces that plays opened, and the next one. */
const piecesAfter = (env: Env["Bindings"], userId: string) =>
  extra("pieces", async () => {
    const { opened, fresh, counts } = await openPieces(env, userId);
    return { fresh, next: nextPiece(counts, opened) };
  });

/** The settings of a quiz, with its own place and colour when the author is Premium. Without it, what was there stays: it
 *  shows again if they come back. Only the platform makes a quiz keep no result, credits its pictures, shows the right answers at
 *  the end or says which quiz is the same one in another language, straight in the database, and an edit leaves them. */
async function settingsToKeep(env: Env["Bindings"], authorId: string, sent: unknown, before?: string | null) {
  const { theme } = (sent ?? {}) as { theme?: QuizTheme | null };
  const premium = (await getProfileById(env, authorId))?.is_premium;
  const had = parseJson<{ theme?: QuizTheme | null; private_result?: boolean; credits?: Credits; show_correct_answers?: boolean; versions?: Record<string, string> }>(before, {});
  const kept = premium && theme !== undefined ? theme : had.theme;
  return {
    ...normalizeSettings(sent),
    ...(kept && { theme: kept }),
    ...(keepsNoResult({ settings: had }) && { private_result: true }),
    ...(had.credits && { credits: had.credits }),
    ...(had.show_correct_answers && { show_correct_answers: true }),
    ...(had.versions && { versions: had.versions }),
  };
}
const DEFAULT_SETTINGS = {
  show_correct_answers: true,
  randomize_questions: false,
  time_limit_seconds: null,
} as const;

type QuizSummary = {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  cover_url?: string | null;
  type: string;
  likes_count?: number | null;
  attempts_count?: number | null;
  tags?: string[] | null;
};

function uniqueById(items: QuizSummary[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

// Explicit transliteration map for characters common in pt/es titles.
// Applied before Unicode normalization so encoding quirks that break NFD
// decomposition (e.g. mojibake) can't silently drop the base letter.
const TRANSLITERATION_MAP: Record<string, string> = {
  á: "a", à: "a", â: "a", ã: "a", ä: "a", å: "a",
  é: "e", è: "e", ê: "e", ë: "e",
  í: "i", ì: "i", î: "i", ï: "i",
  ó: "o", ò: "o", ô: "o", õ: "o", ö: "o",
  ú: "u", ù: "u", û: "u", ü: "u",
  ç: "c", ñ: "n", ý: "y", ÿ: "y",
};

// Generate slug from title
function slugify(title: string) {
  const transliterated = title
    .toLowerCase()
    .replace(/[áàâãäåéèêëíìîïóòôõöúùûüçñýÿ]/g, (char) => TRANSLITERATION_MAP[char] ?? char);

  const slug = transliterated
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

  // Titles that are entirely emoji/symbols/non-Latin script can collapse to "".
  // Never return an empty slug — fall back to a short random suffix.
  return slug || `quiz-${Math.random().toString(36).slice(2, 8)}`;
}

// POST /quizzes stores a client-supplied slug verbatim, which is how
// machine-generated duplicates such as `internet-das-coisas-iot-1777921094606`
// (a clean slug plus a raw Date.now()) got published alongside the clean
// `internet-das-coisas-iot`. Google reads those pairs as scaled/duplicate
// content. Strip the timestamp and re-slugify so a duplicate now collides with
// the original and is rejected with 409 instead of silently becoming a twin.
function normalizeRequestedSlug(requested: string | undefined): string | undefined {
  if (!requested) return undefined;
  const withoutTimestamp = requested.trim().replace(/-\d{10,}$/, "");
  const normalized = slugify(withoutTimestamp || requested);
  return normalized || undefined;
}

function normalizeTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const normalized = tags
    .map((tag) => String(tag || "").trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 20);
  return [...new Set(normalized)];
}

function normalizeSettings(settings: unknown) {
  if (!settings || typeof settings !== "object") return undefined;
  const source = settings as Record<string, unknown>;
  const normalized = {
    show_correct_answers:
      typeof source.show_correct_answers === "boolean"
        ? source.show_correct_answers
        : DEFAULT_SETTINGS.show_correct_answers,
    randomize_questions:
      typeof source.randomize_questions === "boolean"
        ? source.randomize_questions
        : DEFAULT_SETTINGS.randomize_questions,
    time_limit_seconds:
      typeof source.time_limit_seconds === "number" && Number.isFinite(source.time_limit_seconds)
        ? Math.max(0, Math.floor(source.time_limit_seconds))
        : null,
  };
  const isDefault =
    normalized.show_correct_answers === DEFAULT_SETTINGS.show_correct_answers &&
    normalized.randomize_questions === DEFAULT_SETTINGS.randomize_questions &&
    normalized.time_limit_seconds === DEFAULT_SETTINGS.time_limit_seconds;
  return isDefault ? undefined : normalized;
}

/** The language of the page that asks. Without one, or with one that no quiz can have, it is Portuguese. */
const languageOf = (c: Context<Env>) => QuizLanguageSchema.catch("pt").parse(c.req.query("lang"));

// List / Search quizzes
quizzesApp.get("/", async (c) => {
  const { search, tag, page = "1", limit = "20", sort, min_attempts } = c.req.query();
  const pageNum = pageNumber(page);
  // `|| default`: parseInt of a non-number is NaN, which D1 refused to bind, so ?limit=abc was a 500.
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const minAttemptsNum = Math.max(0, parseInt(min_attempts || "0") || 0);

  const { data, total } = await listQuizzes(c.env, {
    language: languageOf(c),
    search,
    tag,
    page: pageNum,
    limit: limitNum,
    sort,
    minAttempts: minAttemptsNum,
  });

  return c.json({
    success: true,
    data,
    meta: { page: pageNum, limit: limitNum, total },
  });
});

// Look up a redirect target for a slug that no longer resolves directly
// (e.g. after the slugify() transliteration fix corrected broken slugs).
quizzesApp.get("/redirect/:oldSlug", async (c) => {
  const oldSlug = c.req.param("oldSlug");
  const newSlug = await getSlugRedirect(c.env, oldSlug);

  if (!newSlug) {
    return c.json({ success: false, error: "No redirect found" }, 404);
  }

  return c.json({ success: true, data: { new_slug: newSlug } });
});

// Get single quiz by slug
quizzesApp.get("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const data = await getQuizBySlug(c.env, slug);

  if (!data) {
    return c.json({ success: false, error: "Quiz not found" }, 404);
  }

  return c.json({ success: true, data });
});

// Recommended quizzes for authenticated users
quizzesApp.get("/recommended/for-me", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);
  const language = languageOf(c);

  const db = getDb(c.env);

  const { results: playedRows } = await db
    .prepare("SELECT qr.quiz_id, q.tags FROM quiz_results qr JOIN quizzes q ON q.id = qr.quiz_id WHERE qr.user_id = ? ORDER BY qr.created_at DESC LIMIT 200")
    .bind(userId)
    .all<{ quiz_id: string; tags: string }>();

  const playedIds = new Set(playedRows.map((r) => r.quiz_id));

  const tagCounts = new Map<string, number>();
  for (const row of playedRows) {
    const tags: string[] = JSON.parse(row.tags || "[]");
    for (const tag of tags) {
      const key = String(tag || "").trim().toLowerCase();
      if (!key) continue;
      tagCounts.set(key, (tagCounts.get(key) || 0) + 1);
    }
  }

  const preferredTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([tag]) => tag);

  const baseSelect = "id, slug, title, description, cover_url, COALESCE(game, type) AS type, likes_count, attempts_count, tags";

  let personalized: QuizSummary[] = [];
  if (preferredTags.length > 0) {
    // instr(), not LIKE: D1 refuses a LIKE pattern over 50 bytes, and a tag has no length limit.
    const tagClauses = preferredTags.map(() => "instr(lower(tags), ?) > 0").join(" OR ");
    const { results } = await db
      .prepare(`SELECT ${baseSelect} FROM quizzes WHERE ${LISTED} AND language = ? AND (${tagClauses}) ORDER BY attempts_count DESC LIMIT 48`)
      .bind(language, ...preferredTags.map((t) => JSON.stringify(t)))
      .all<QuizSummary & { tags: string }>();
    personalized = results.map((r) => ({ ...r, tags: JSON.parse((r as unknown as { tags: string }).tags || "[]") }));
  }

  const { results: popularData } = await db
    .prepare(`SELECT ${baseSelect} FROM quizzes WHERE ${LISTED} AND language = ? ORDER BY attempts_count DESC LIMIT 80`)
    .bind(language)
    .all<QuizSummary & { tags: string }>();
  const popular = popularData.map((r) => ({ ...r, tags: JSON.parse((r as unknown as { tags: string }).tags || "[]") }));

  const merged = uniqueById([...personalized, ...popular])
    .filter((quiz) => !playedIds.has(quiz.id))
    .slice(0, 12);

  return c.json({
    success: true,
    data: merged,
    meta: {
      based_on_tags: preferredTags,
      excluded_played_count: playedIds.size,
    },
  });
});

// Create quiz (auth required)
quizzesApp.post("/", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const body = await c.req.json().catch(() => null);
  const parsed = CreateQuizSchema.safeParse(body);
  if (!parsed.success) {
    // Only the publish rule speaks to the author. The rest of the schema speaks to whoever calls the API.
    const problem = parsed.error.issues.find((issue) => issue.code === "custom");
    return c.json({ success: false, error: problem?.message ?? "Invalid input", details: parsed.error.format() }, 400);
  }
  const { type } = parsed.data;

  const slug =
    normalizeRequestedSlug(parsed.data.slug) || `${slugify(parsed.data.title)}-${Date.now().toString(36)}`;

  if (await slugExists(c.env, slug)) {
    return c.json({ success: false, error: "Slug already exists" }, 409);
  }

  const limited = await writeLimit(c, "quiz");
  if (limited) return limited;

  const normalizedTags = normalizeTags(parsed.data.tags);
  const id = newId();

  const inserted = await insertQuiz(c.env, {
    id,
    slug,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    cover_url: parsed.data.cover_url ?? null,
    type,
    status: parsed.data.status ?? "DRAFT",
    content: parsed.data.content,
    intro_content: (parsed.data as Record<string, unknown>).intro_content ?? null,
    settings: await settingsToKeep(c.env, userId, parsed.data.settings),
    author_id: userId,
    language: parsed.data.language ?? "pt",
    tags: normalizedTags,
    others_work: parsed.data.others_work,
  });

  await syncQuizTags(c.env, id, normalizedTags);

  return c.json({ success: true, data: serializeQuiz(inserted!) }, 201);
});

// Update quiz (auth required)
quizzesApp.patch("/:id", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const id = c.req.param("id");
  const body = await c.req.json().catch(() => null);
  const parsed = UpdateQuizSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ success: false, error: "Invalid input" }, 400);
  }
  if (Object.keys(parsed.data).length === 0) {
    return c.json({ success: false, error: "No fields to update" }, 400);
  }

  const quiz = await getQuizById(c.env, id);
  if (!quiz || quiz.author_id !== userId) {
    return c.json({ success: false, error: "Forbidden" }, 403);
  }

  const byAdmin = await isAdmin(c.env, userId);

  // ARCHIVED is how moderation hides a quiz (routes/moderation.ts), so only moderation lifts it.
  if (quiz.status === "ARCHIVED" && (parsed.data.status ?? "ARCHIVED") !== "ARCHIVED" && !byAdmin) {
    return c.json({ success: false, error: "Archived quiz" }, 403);
  }

  // Only when the edit touches what the rule reads: a quiz published before the rule can still get a new title.
  const { type, status, content } = parsed.data;
  if (type !== undefined || status !== undefined || content !== undefined) {
    const [problem] = publishProblems({
      type: type ?? quiz.type,
      status: status ?? quiz.status,
      content: content ?? parseJson<StoredQuizContent>(quiz.content, {}),
    });
    if (problem) return c.json({ success: false, error: problem.message }, 400);
  }

  const limited = byAdmin ? null : await writeLimit(c, "edit");
  if (limited) return limited;

  const normalizedTags = parsed.data.tags !== undefined ? normalizeTags(parsed.data.tags) : undefined;
  const updates = {
    ...parsed.data,
    ...(normalizedTags !== undefined ? { tags: normalizedTags } : {}),
    ...(parsed.data.settings !== undefined ? { settings: await settingsToKeep(c.env, userId, parsed.data.settings, quiz.settings) } : {}),
    // The approval is for the text an admin read, so an edit sends the quiz back to review.
    ...(quiz.ads_eligible && !byAdmin ? { ads_eligible: 0 } : {}),
  };

  const updated = await updateQuiz(c.env, id, updates);

  if (normalizedTags !== undefined) {
    await syncQuizTags(c.env, id, normalizedTags);
  }
  // The edit is saved whatever happens to the pictures it left out.
  await deleteQuizImages(c.env, quiz, updated!).catch((error) => console.error("Pictures left after an edit:", error));

  return c.json({ success: true, data: serializeQuiz(updated!) });
});

// Delete quiz (auth required)
quizzesApp.delete("/:id", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const id = c.req.param("id");
  const quiz = await getQuizById(c.env, id);
  if (!quiz) {
    return c.json({ success: false, error: "Quiz not found" }, 404);
  }
  if (quiz.author_id !== userId) {
    return c.json({ success: false, error: "Forbidden" }, 403);
  }

  // Pictures first: if the bucket fails, the quiz is still there and the author can try again. The other way
  // round would leave them public with no row that names them.
  await deleteQuizImages(c.env, quiz);
  await deleteQuiz(c.env, id);
  await closeReportsOfDeleted(c.env, "quiz", id);
  return c.json({ success: true });
});

// A play started. Nothing is stored: the browser keeps this, and sends it back with a result that had to wait for a connection.
quizzesApp.get("/:id/start", async (c) => {
  const playId = z.string().uuid().safeParse(c.req.query("play"));
  if (!playId.success) return c.json({ success: false, error: "Invalid input" }, 400);
  c.header("Cache-Control", "no-store");
  return c.json({ success: true, data: { start: await playStart(c.env, c.req.param("id"), playId.data) } });
});

// Submit quiz result
quizzesApp.post("/:id/results", authMiddleware, async (c) => {
  const quizId = c.req.param("id");
  const userId = c.get("userId");
  const body = await c.req.json().catch(() => null);
  const parsed = CreateQuizResultSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ success: false, error: "Invalid input" }, 400);
  }

  const quiz = await getQuizById(c.env, quizId);
  if (!quiz || quiz.status !== "PUBLISHED") {
    return c.json({ success: false, error: "Quiz not found" }, 404);
  }

  const limited = await writeLimit(c, "play");
  if (limited) return limited;

  const keeps = !keepsNoResult({ settings: parseJson(quiz.settings, {}) });
  const resultValue = keeps ? (parsed.data.result_value ?? null) : null;
  const content = parseJson<StoredQuizContent>(quiz.content, {});
  const xp = quizXp(quiz.type, partsOf(quiz.type, content), resultValue);
  const { answers, left_at, days, play_id: playId } = parsed.data;
  const now = new Date();
  const today = dayInBrazil(now);
  let ended = await endOfPlay(c.env, quizId, parsed.data, now);
  const votes = answers && quiz.type === "DUEL" ? await votesCount(c, quizId, content, answers) : true;
  const count = () =>
    extra("counts", () => countFinished(c.env, { id: quizId, type: quiz.type, content }, { result: resultValue, answers: votes ? answers : undefined, leftAt: left_at }));

  if (!userId) {
    const { first, arrived } = playId ? await visitorPlay(c.env, playId, now) : { first: true, arrived: now };
    if (arrived < ended) ended = arrived;
    // Together: the database is far from who plays, and one after the other the person waits for each trip.
    const [daily] = await Promise.all([extra("daily", () => challengeDay(c.env, quizId, ended)), first && incrementQuizAttempts(c.env, quizId), first && count()]);
    // Nothing of a visitor is kept. The ticket makes the play theirs if they sign up, and the place is the one it would take today.
    const before = (days && (await readVisitorDays(c.env, days))) || { streak: NO_STREAK, daily: null };
    const doubled = Boolean(daily) && before.daily !== daily;
    const worth = doubled ? xp * DAILY.times : xp;
    const streak = playOn(before.streak, daily ?? dayInBrazil(ended));
    const [claim, token, climb] = await Promise.all([
      playTicket(c.env, { quizId, resultValue, xp, daily: doubled ? daily : null, playId }),
      visitorDays(c.env, { streak, daily: daily ?? before.daily }),
      extra("climb", () => weeklyClimb(c.env, VISITOR, worth)),
    ]);
    const day: PlayedDay = { today, streak, grew: streak !== before.streak, daily: daily ? { day: daily, doubled } : null, token };
    return c.json({ success: true, data: { xp_gained: 0, climb: null, day, guest: climb && { xp: worth, claim, climb } } }, 201);
  }

  const challenge = await extra("daily", () => challengeDay(c.env, quizId, ended));
  const { streak, grew, daily, doubled, repeated, ...saved } = await insertQuizResult(c.env, { quizId, userId, quizType: quiz.type, resultValue, xpGained: xp, daily: challenge, ended, playId });
  const day: PlayedDay = { today, streak, grew, daily: daily ? { day: daily, doubled } : null };
  const [climb, pieces] = await Promise.all([climbOf(c.env, userId, [saved]), piecesAfter(c.env, userId), !repeated && count()]);
  return c.json({ success: true, data: { ...saved, day, climb, pieces } }, 201);
});

// The plays from before the account, by the tickets that the browser kept, and the days in a row. A quiz that the person has
// played since then, or a ticket handed in twice, brings nothing.
quizzesApp.post("/results/claim", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);
  const parsed = ClaimSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const limited = await writeLimit(c, "claim");
  if (limited) return limited;

  const today = dayInBrazil(new Date());
  const plays = (await Promise.all(parsed.data.claims.map((ticket) => readTicket(c.env, ticket)))).filter((play) => play !== null).sort((a, b) => a.at - b.at);
  // Before the plays, which look at the streak to give achievements. A browser from before the streak was signed has only the tickets.
  const visitor = parsed.data.days ? await readVisitorDays(c.env, parsed.data.days) : null;
  const own = await readStreak(c.env, userId);
  const streak = joinStreaks(own, visitor?.streak ?? plays.reduce((state, { at }) => playOn(state, dayInBrazil(new Date(at))), NO_STREAK), today);
  if (streak.last && (streak.days !== own.days || streak.last !== own.last || streak.best !== own.best)) await saveStreak(c.env, userId, streak);

  const saved: { id: string; xp_gained: number; doubled: boolean }[] = [];
  for (const { quizId, resultValue, xp, daily, playId } of plays) {
    const quiz = await getQuizById(c.env, quizId);
    if (!quiz || quiz.status !== "PUBLISHED") continue;
    const newDaily = daily && !(await hadDaily(c.env, userId, daily)) ? daily : null;
    if (!newDaily && (await hasPlayed(c.env, userId, quiz.id))) continue;
    const { repeated, ...play } = await insertQuizResult(c.env, { quizId: quiz.id, userId, quizType: quiz.type, resultValue, xpGained: xp, daily: newDaily, counted: true, playId });
    if (!repeated) saved.push(play);
  }
  const xp_gained = saved.reduce((sum, play) => sum + play.xp_gained, 0);
  const daily = plays.at(-1)?.daily;
  const day: PlayedDay = { today, streak, grew: false, daily: daily ? { day: daily, doubled: saved.at(-1)?.doubled ?? false } : null };
  return c.json({ success: true, data: { xp_gained, day, climb: await climbOf(c.env, userId, saved), pieces: await piecesAfter(c.env, userId) } }, 201);
});

// Somebody closed the page in the middle of a quiz. It is only a count: which question, not who.
quizzesApp.post("/:id/left", async (c) => {
  const parsed = LeftSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const quiz = await getQuizById(c.env, c.req.param("id"));
  if (!quiz || quiz.status !== "PUBLISHED") return c.json({ success: false, error: "Quiz not found" }, 404);
  const parts = partsOf(quiz.type, parseJson<StoredQuizContent>(quiz.content, {}));
  const { at, before = null } = parsed.data;
  if (at >= parts || (before ?? 0) >= parts) return c.json({ success: false, error: "Invalid input" }, 400);
  const limited = await writeLimit(c, "left");
  if (limited) return limited;
  await countLeft(c.env, quiz.id, at, before);
  return c.json({ success: true });
});

// What everybody chose, for the types that show it.
quizzesApp.get("/:slug/tally", async (c) => {
  const quiz = await getQuizBySlug(c.env, c.req.param("slug"));
  if (!quiz) return c.json({ success: false, error: "Quiz not found" }, 404);
  return c.json({ success: true, data: await tallyOf(c.env, quiz.id) });
});

// What happened with a quiz, for its author. Premium.
quizzesApp.get("/:id/numbers", authMiddleware, requireAuth, async (c) => {
  const quiz = await getQuizById(c.env, c.req.param("id"));
  if (!quiz || quiz.author_id !== currentUserId(c)) return c.json({ success: false, error: "Quiz not found" }, 404);
  if (!(await getProfileById(c.env, quiz.author_id))?.is_premium) return c.json({ success: false, error: "Os números são do Premium." }, 403);
  return c.json({ success: true, data: await numbersOf(c.env, { id: quiz.id, type: quiz.type, content: parseJson<StoredQuizContent>(quiz.content, {}) }) });
});

// Like a quiz
quizzesApp.post("/:id/like", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const quizId = c.req.param("id");
  if (!(await getQuizById(c.env, quizId))) {
    return c.json({ success: false, error: "Quiz not found" }, 404);
  }

  const limited = await writeLimit(c, "like");
  if (limited) return limited;

  await likeQuiz(c.env, quizId, userId);
  return c.json({ success: true });
});

// Unlike a quiz
quizzesApp.delete("/:id/like", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const quizId = c.req.param("id");
  const limited = await writeLimit(c, "like");
  if (limited) return limited;

  await unlikeQuiz(c.env, quizId, userId);
  return c.json({ success: true });
});

// Check if user liked a quiz
quizzesApp.get("/:id/like", authMiddleware, async (c) => {
  const userId = c.get("userId");
  if (!userId) return c.json({ success: true, data: { liked: false } });

  const quizId = c.req.param("id");
  const liked = await hasLiked(c.env, quizId, userId);
  return c.json({ success: true, data: { liked } });
});

// Report a quiz, with an account or without
quizzesApp.post("/:id/report", authMiddleware, async (c) => {
  const quizId = c.req.param("id");
  return takeReport(c, "quiz", quizId, async () => Boolean(await getQuizById(c.env, quizId)));
});

// Community quizzes publish instantly with no review (see POST "/" above),
// so ads are gated separately: a quiz only shows AdSlot once an admin has
// looked at it and flipped this flag. See migration 0004_ads_eligible.sql.
// One about somebody else's work never shows them: packages/shared/src/listing.ts.
quizzesApp.post("/:id/approve-ads", authMiddleware, requireAdmin, async (c) => {
  const quizId = c.req.param("id");
  const updated = await updateQuiz(c.env, quizId, { ads_eligible: 1 });
  if (!updated) return c.json({ success: false, error: "Quiz not found" }, 404);
  return c.json({ success: true, data: serializeQuiz(updated) });
});

quizzesApp.post("/:id/revoke-ads", authMiddleware, requireAdmin, async (c) => {
  const quizId = c.req.param("id");
  const updated = await updateQuiz(c.env, quizId, { ads_eligible: 0 });
  if (!updated) return c.json({ success: false, error: "Quiz not found" }, 404);
  return c.json({ success: true, data: serializeQuiz(updated) });
});

export { quizzesApp };
