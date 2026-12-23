// D1 data-access layer. Raw prepared statements (no ORM) — the schema is
// small and stable enough that this stays readable, and it avoids adding
// drizzle wiring while the rest of the migration is still moving.
import { hasPointOptions, matchesSearch, publishProblems, type QuizType, type StoredQuizContent } from "@funsona/shared";
import type { Env } from "../index.js";
import { dayInBrazil, rankingStart } from "../domain/brazil-day.js";
import { nextStreak } from "../domain/streak.js";

export function getDb(env: Env["Bindings"]) {
  return env.DB;
}

export function nowIso() {
  return new Date().toISOString();
}

export function newId() {
  return crypto.randomUUID();
}

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function toBool(value: number | boolean | null | undefined) {
  return !!value;
}

// ─── Profiles ───────────────────────────────────────────────────────────────

export type ProfileRow = {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  avatar_path: string | null;
  avatar_source: string | null;
  banner_url: string | null;
  banner_path: string | null;
  banner_source: string | null;
  bio: string | null;
  email: string | null;
  xp: number;
  level: number;
  is_premium: number;
  is_admin: number;
  stripe_customer_id: string | null;
  created_at: string;
  updated_at: string;
};

export function serializeProfile(row: ProfileRow) {
  return { ...row, is_premium: toBool(row.is_premium), is_admin: toBool(row.is_admin) };
}

export async function getProfileById(env: Env["Bindings"], id: string) {
  const row = await getDb(env).prepare("SELECT * FROM profiles WHERE id = ?").bind(id).first<ProfileRow>();
  return row ? serializeProfile(row) : null;
}

export async function getProfileByHandle(env: Env["Bindings"], handle: string) {
  const row = await getDb(env)
    .prepare(
      "SELECT id, handle, display_name, avatar_url, banner_url, bio, level, xp, is_premium, created_at FROM profiles WHERE handle = ?"
    )
    .bind(handle)
    .first<ProfileRow>();
  return row ? serializeProfile(row) : null;
}

export async function isAdmin(env: Env["Bindings"], userId: string) {
  const row = await getDb(env).prepare("SELECT is_admin FROM profiles WHERE id = ?").bind(userId).first<{ is_admin: number }>();
  return !!row?.is_admin;
}

function normalizeHandle(input: string) {
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 30);
}

async function generateUniqueHandle(env: Env["Bindings"], base: string, selfId: string) {
  const db = getDb(env);
  const baseHandle = normalizeHandle(base) || `user_${Date.now().toString(36)}`;
  for (let i = 0; i < 5; i++) {
    const candidate = i === 0 ? baseHandle : `${baseHandle}_${Math.random().toString(36).slice(2, 6)}`;
    const existing = await db.prepare("SELECT id FROM profiles WHERE handle = ?").bind(candidate).first<{ id: string }>();
    if (!existing || existing.id === selfId) return candidate;
  }
  return `${baseHandle}_${crypto.randomUUID().slice(0, 6)}`;
}

// Lazily creates a `profiles` row for a Clerk user the first time they're
// seen (e.g. before the user.created webhook lands, or if it's ever missed).
// Safe to call on every authenticated request — it's a no-op once the row
// exists.
export async function ensureProfileExists(
  env: Env["Bindings"],
  id: string,
  defaults: { handleSeed: string; displayName: string; email: string | null; avatarUrl: string | null }
) {
  const existing = await getDb(env).prepare("SELECT id FROM profiles WHERE id = ?").bind(id).first();
  if (existing) return;

  const handle = await generateUniqueHandle(env, defaults.handleSeed, id);
  const now = nowIso();
  await getDb(env)
    .prepare(
      "INSERT INTO profiles (id, handle, display_name, avatar_url, avatar_source, email, created_at, updated_at) VALUES (?, ?, ?, ?, 'external', ?, ?, ?)"
    )
    .bind(id, handle, defaults.displayName || handle, defaults.avatarUrl, defaults.email, now, now)
    .run();
}

export type ClerkIdentity = {
  handleSeed: string;
  displayName: string;
  email: string | null;
  /** Whether Clerk considers `email` verified. Claiming a legacy profile by
   *  email is an account takeover vector if the address was never proven, so an
   *  unverified address is treated as if no email were supplied at all. */
  emailVerified: boolean;
  avatarUrl: string | null;
};

/**
 * The cheap half of {@link resolveProfileIdForClerkUser}: one indexed lookup,
 * no Clerk Backend API call. This is the only branch that runs for an
 * established user, so the auth middleware calls it directly on the hot path
 * and falls back to the full resolve (which may hit Clerk and create a row)
 * only when it misses.
 */
export async function findProfileIdByClerkUserId(
  env: Env["Bindings"],
  clerkUserId: string
): Promise<string | null> {
  const row = await getDb(env)
    .prepare("SELECT id FROM profiles WHERE clerk_user_id = ?")
    .bind(clerkUserId)
    .first<{ id: string }>();
  return row?.id ?? null;
}

/**
 * Maps a Clerk user id onto the internal `profiles.id`, which for users carried
 * over from Supabase is a Supabase auth UUID rather than the Clerk id.
 *
 * Resolution order:
 *   1. `clerk_user_id` — already linked, the steady state.
 *   2. verified email — a legacy row whose owner is signing in with Clerk for
 *      the first time. The row is claimed by stamping `clerk_user_id`, so this
 *      path runs at most once per user.
 *   3. otherwise create a new profile keyed by the Clerk id.
 *
 * Returns the internal profile id. Callers should use that for ownership checks
 * rather than the Clerk id.
 */
export async function resolveProfileIdForClerkUser(
  env: Env["Bindings"],
  clerkUserId: string,
  identity: ClerkIdentity
): Promise<string> {
  const db = getDb(env);

  const linked = await findProfileIdByClerkUserId(env, clerkUserId);
  if (linked) return linked;

  if (identity.email && identity.emailVerified) {
    const byEmail = await db
      .prepare("SELECT id FROM profiles WHERE LOWER(email) = LOWER(?) AND clerk_user_id IS NULL")
      .bind(identity.email)
      .first<{ id: string }>();

    if (byEmail) {
      // Conditional on clerk_user_id still being NULL so two concurrent first
      // sign-ins cannot both claim the same row.
      const claimed = await db
        .prepare("UPDATE profiles SET clerk_user_id = ?, updated_at = ? WHERE id = ? AND clerk_user_id IS NULL")
        .bind(clerkUserId, nowIso(), byEmail.id)
        .run();
      if (claimed.meta.changes > 0) return byEmail.id;

      // Lost the race — re-read to find where this Clerk id landed.
      const reread = await db
        .prepare("SELECT id FROM profiles WHERE clerk_user_id = ?")
        .bind(clerkUserId)
        .first<{ id: string }>();
      if (reread) return reread.id;
    }
  }

  await ensureProfileExists(env, clerkUserId, identity);
  await db
    .prepare("UPDATE profiles SET clerk_user_id = ? WHERE id = ? AND clerk_user_id IS NULL")
    .bind(clerkUserId, clerkUserId)
    .run();
  return clerkUserId;
}

/** Brings over what changed at Clerk. Not the name: Clerk's only starts the profile off, and from then on it is
 *  the one the person chose in Settings. */
export async function updateProfileFromClerk(
  env: Env["Bindings"],
  id: string,
  fields: { email: string | null; avatarUrl: string | null }
) {
  const existing = await getProfileById(env, id);
  if (!existing) return;
  const updates: Record<string, unknown> = {};
  if (fields.email) updates.email = fields.email;
  if (fields.avatarUrl && existing.avatar_source !== "storage") updates.avatar_url = fields.avatarUrl;
  await updateProfile(env, id, updates);
}

/** Deletes a profile. The cascade takes the quizzes, with everything other people did on them, and the person's
 *  comments, likes and progress. Their plays of other quizzes stay, without a name. */
export async function deleteProfile(env: Env["Bindings"], id: string) {
  const db = getDb(env);
  await db.batch([
    // The likes go with the person, and the counters of the quizzes they liked are not part of the cascade.
    db
      .prepare(
        `UPDATE quizzes SET likes_count = (SELECT count(*) FROM quiz_likes l WHERE l.quiz_id = quizzes.id AND l.user_id <> ?1)
         WHERE id IN (SELECT quiz_id FROM quiz_likes WHERE user_id = ?1)`
      )
      .bind(id),
    // Reports have no foreign key to what they are about: left open, they would stay in the queue about nothing.
    db
      .prepare(
        `UPDATE content_reports SET resolved_at = ?2, resolved_action = 'deleted'
         WHERE resolved_at IS NULL AND (
           (target_type = 'quiz' AND target_id IN (SELECT id FROM quizzes WHERE author_id = ?1))
           OR (target_type = 'comment' AND target_id IN (
             SELECT id FROM quiz_comments WHERE user_id = ?1 OR quiz_id IN (SELECT id FROM quizzes WHERE author_id = ?1))))`
      )
      .bind(id, nowIso()),
    db.prepare("DELETE FROM profiles WHERE id = ?").bind(id),
  ]);
}

export async function updateProfile(env: Env["Bindings"], id: string, updates: Record<string, unknown>) {
  const cols = Object.keys(updates);
  if (cols.length === 0) return getProfileById(env, id);
  const setClause = cols.map((c) => `${c} = ?`).join(", ");
  await getDb(env)
    .prepare(`UPDATE profiles SET ${setClause}, updated_at = ? WHERE id = ?`)
    .bind(...cols.map((c) => updates[c]), nowIso(), id)
    .run();
  return getProfileById(env, id);
}

// ─── Subscriptions ──────────────────────────────────────────────────────────

export type SubscriptionRow = {
  id: string;
  customer_id: string;
  profile_id: string;
  status: string;
  current_period_end: string | null;
  canceled_at: string | null;
  created_at: string;
  synced_at: string;
};

/** Stores a subscription as Stripe has it and works out `is_premium` again. Nothing else writes that column.
 *  Returns false, and stores nothing, when no profile is behind the subscription. */
export async function saveSubscription(
  env: Env["Bindings"],
  row: Omit<SubscriptionRow, "profile_id"> & { profile_id: string | null }
): Promise<boolean> {
  const db = getDb(env);
  const [, premium] = await db.batch([
    db
      .prepare(
        `INSERT INTO subscriptions (id, customer_id, profile_id, status, current_period_end, canceled_at, created_at, synced_at)
         SELECT ?1, ?2, id, ?4, ?5, ?6, ?7, ?8 FROM profiles
         WHERE id = COALESCE((SELECT profile_id FROM subscriptions WHERE id = ?1), ?3)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           current_period_end = excluded.current_period_end,
           canceled_at = excluded.canceled_at,
           synced_at = excluded.synced_at
         WHERE excluded.synced_at >= subscriptions.synced_at`
      )
      .bind(
        row.id,
        row.customer_id,
        row.profile_id,
        row.status,
        row.current_period_end,
        row.canceled_at,
        row.created_at,
        row.synced_at
      ),
    // A failed renewal (past_due) is not premium: it comes back when the card goes through.
    db
      .prepare(
        `UPDATE profiles SET
           is_premium = EXISTS (SELECT 1 FROM subscriptions WHERE profile_id = profiles.id AND status IN ('active', 'trialing')),
           stripe_customer_id = COALESCE(stripe_customer_id, ?2)
         WHERE id = (SELECT profile_id FROM subscriptions WHERE id = ?1)`
      )
      .bind(row.id, row.customer_id),
  ]);
  return premium.meta.changes > 0;
}

/** Every Stripe customer a person has been. One, unless they subscribed before the checkout reused it. */
export async function stripeCustomersOf(env: Env["Bindings"], profileId: string): Promise<string[]> {
  const { results } = await getDb(env)
    .prepare(
      `SELECT customer_id FROM subscriptions WHERE profile_id = ?1
       UNION SELECT stripe_customer_id FROM profiles WHERE id = ?1 AND stripe_customer_id IS NOT NULL`
    )
    .bind(profileId)
    .all<{ customer_id: string }>();
  return results.map((row) => row.customer_id);
}

// ─── Quizzes ────────────────────────────────────────────────────────────────

export type QuizRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  cover_url: string | null;
  type: "TRIVIA" | "PERSONALITY";
  status: string;
  content: string;
  intro_content: string | null;
  settings: string | null;
  author_id: string;
  language: string;
  tags: string;
  likes_count: number;
  favorites_count: number;
  attempts_count: number;
  completions_count: number;
  ads_eligible: number;
  created_at: string;
  updated_at: string;
};

type QuizAuthor = { handle: string; display_name: string; avatar_url: string | null };

export function serializeQuiz(row: QuizRow, author?: QuizAuthor | null) {
  return {
    ...row,
    content: parseJson(row.content, { questions: [], outcomes: [] }),
    intro_content: parseJson(row.intro_content, null),
    settings: parseJson(row.settings, {}),
    tags: parseJson(row.tags, [] as string[]),
    ads_eligible: toBool(row.ads_eligible),
    author: author ?? undefined,
  };
}

/**
 * A quiz's columns and its author in one query, so that a list costs one trip to the database: a
 * page is made of several lists, and each trip is felt when the database is far from the visitor.
 */
const QUIZ_WITH_AUTHOR = `SELECT *, (
  SELECT json_object('handle', handle, 'display_name', display_name, 'avatar_url', avatar_url)
  FROM profiles WHERE profiles.id = quizzes.author_id
) AS author FROM quizzes`;

type QuizWithAuthorRow = QuizRow & { author: string | null };

function serializeQuizWithAuthor({ author, ...row }: QuizWithAuthorRow) {
  return serializeQuiz(row, parseJson<QuizAuthor | null>(author, null));
}

export async function getQuizBySlug(env: Env["Bindings"], slug: string, statusFilter: string | null = "PUBLISHED") {
  const query = statusFilter
    ? getDb(env).prepare(`${QUIZ_WITH_AUTHOR} WHERE slug = ? AND status = ?`).bind(slug, statusFilter)
    : getDb(env).prepare(`${QUIZ_WITH_AUTHOR} WHERE slug = ?`).bind(slug);
  const row = await query.first<QuizWithAuthorRow>();
  return row ? serializeQuizWithAuthor(row) : null;
}

export async function getQuizById(env: Env["Bindings"], id: string) {
  const row = await getDb(env).prepare("SELECT * FROM quizzes WHERE id = ?").bind(id).first<QuizRow>();
  return row;
}

export type ListQuizzesFilters = {
  search?: string;
  tag?: string;
  page: number;
  limit: number;
  sort?: string;
  minAttempts: number;
};

/** The seed account that authored the editorial catalogue (see 0004 and 0005). */
export const SEED_AUTHOR_ID = "00000000-0000-0000-0000-000000000000";

/** Ids of the listed quizzes whose title, description or tags match `search`.
 *  Compared here because SQLite's LIKE does not fold accents and D1 refuses a pattern over 50 bytes. Nothing
 *  is stored for it on purpose: the editorial scripts write titles straight to D1, and a copy would go stale. */
async function searchQuizIds(env: Env["Bindings"], search: string): Promise<string[]> {
  const { results } = await getDb(env)
    .prepare("SELECT id, title, description, tags FROM quizzes WHERE status = 'PUBLISHED' AND ads_eligible = 1")
    .all<{ id: string; title: string; description: string | null; tags: string | null }>();
  return results
    .filter((quiz) => matchesSearch(search, [quiz.title, quiz.description, ...(JSON.parse(quiz.tags || "[]") as string[])]))
    .map((quiz) => quiz.id);
}

/** Every public listing goes through here — home, explore, search, related,
 *  the result screen and the sitemap — so this is where curation applies:
 *  only quizzes with ads_eligible = 1 are listed. A non-curated quiz is still
 *  served by slug, it just is not linked from anywhere a crawler or an AdSense
 *  reviewer browses. See docs/plans/adsense-low-value-content/slice-02. */
export async function listQuizzes(env: Env["Bindings"], filters: ListQuizzesFilters) {
  const offset = (filters.page - 1) * filters.limit;
  const where: string[] = ["status = 'PUBLISHED'", "ads_eligible = 1"];
  const params: unknown[] = [];

  if (filters.tag) {
    // tags is stored as a JSON array string; match a quoted element. instr() because of LIKE's 50 bytes.
    where.push("instr(lower(tags), ?) > 0");
    params.push(JSON.stringify(filters.tag.toLowerCase()));
  }
  if (filters.minAttempts > 0) {
    where.push("attempts_count >= ?");
    params.push(filters.minAttempts);
  }
  if (filters.search) {
    where.push("id IN (SELECT value FROM json_each(?))");
    params.push(JSON.stringify(await searchQuizIds(env, filters.search)));
  }

  const orderBy =
    filters.sort === "likes" ? "likes_count DESC" : filters.sort === "plays" ? "attempts_count DESC" : "created_at DESC";

  const whereClause = where.join(" AND ");
  const db = getDb(env);
  const [quizzes, count] = await db.batch([
    db.prepare(`${QUIZ_WITH_AUTHOR} WHERE ${whereClause} ORDER BY ${orderBy} LIMIT ? OFFSET ?`).bind(...params, filters.limit, offset),
    db.prepare(`SELECT count(*) as n FROM quizzes WHERE ${whereClause}`).bind(...params),
  ]);

  return {
    data: (quizzes.results as QuizWithAuthorRow[]).map(serializeQuizWithAuthor),
    total: (count.results as { n: number }[])[0]?.n ?? 0,
  };
}

export async function insertQuiz(
  env: Env["Bindings"],
  quiz: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    cover_url: string | null;
    type: "TRIVIA" | "PERSONALITY";
    status: string;
    content: unknown;
    intro_content: unknown;
    settings: unknown;
    author_id: string;
    language: string;
    tags: string[];
  }
) {
  const now = nowIso();
  await getDb(env)
    .prepare(
      `INSERT INTO quizzes (id, slug, title, description, cover_url, type, status, content, intro_content, settings, author_id, language, tags, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      quiz.id,
      quiz.slug,
      quiz.title,
      quiz.description ?? null,
      quiz.cover_url ?? null,
      quiz.type,
      quiz.status ?? "DRAFT",
      JSON.stringify(quiz.content),
      quiz.intro_content ? JSON.stringify(quiz.intro_content) : null,
      JSON.stringify(quiz.settings ?? {}),
      quiz.author_id,
      quiz.language ?? "pt",
      JSON.stringify(quiz.tags ?? []),
      now,
      now
    )
    .run();
  await checkCreatorAchievements(env, quiz.author_id);
  return getQuizById(env, quiz.id);
}

export async function updateQuiz(env: Env["Bindings"], id: string, updates: Record<string, unknown>) {
  const jsonCols = new Set(["content", "intro_content", "settings", "tags"]);
  const cols = Object.keys(updates);
  if (cols.length === 0) return getQuizById(env, id);
  const setClause = cols.map((c) => `${c} = ?`).join(", ");
  const values = cols.map((c) => (jsonCols.has(c) ? JSON.stringify(updates[c]) : updates[c]));
  await getDb(env)
    .prepare(`UPDATE quizzes SET ${setClause}, updated_at = ? WHERE id = ?`)
    .bind(...values, nowIso(), id)
    .run();
  return getQuizById(env, id);
}

export async function deleteQuiz(env: Env["Bindings"], id: string) {
  await getDb(env).prepare("DELETE FROM quizzes WHERE id = ?").bind(id).run();
}

export async function slugExists(env: Env["Bindings"], slug: string) {
  const row = await getDb(env).prepare("SELECT id FROM quizzes WHERE slug = ?").bind(slug).first<{ id: string }>();
  return !!row;
}

export async function getSlugRedirect(env: Env["Bindings"], oldSlug: string) {
  const row = await getDb(env)
    .prepare("SELECT new_slug FROM quiz_slug_redirects WHERE old_slug = ?")
    .bind(oldSlug)
    .first<{ new_slug: string }>();
  return row?.new_slug ?? null;
}

export async function incrementQuizAttempts(env: Env["Bindings"], quizId: string) {
  await getDb(env).prepare("UPDATE quizzes SET attempts_count = attempts_count + 1 WHERE id = ?").bind(quizId).run();
}

export async function incrementQuizLikes(env: Env["Bindings"], quizId: string) {
  await getDb(env).prepare("UPDATE quizzes SET likes_count = likes_count + 1 WHERE id = ?").bind(quizId).run();
}

export async function decrementQuizLikes(env: Env["Bindings"], quizId: string) {
  await getDb(env)
    .prepare("UPDATE quizzes SET likes_count = MAX(0, likes_count - 1) WHERE id = ?")
    .bind(quizId)
    .run();
}

// ─── Tags ───────────────────────────────────────────────────────────────────

// Ported from supabase's sync_quiz_tags(): normalizes, replaces the join
// rows, and recomputes each tag's quiz_count. One batch, so the number of
// queries does not grow with the tags table and a failure leaves no half-done sync.
export async function syncQuizTags(env: Env["Bindings"], quizId: string, rawTags: string[]) {
  const db = getDb(env);
  const normalized = [...new Set(rawTags.map((t) => t.trim().toLowerCase()).filter(Boolean))].sort().slice(0, 20);
  const slugs = JSON.stringify(normalized);
  const now = nowIso();

  await db.batch([
    db.prepare("DELETE FROM quiz_tags WHERE quiz_id = ?").bind(quizId),
    ...normalized.map((slug) =>
      db.prepare("INSERT OR IGNORE INTO tags (id, slug, name, created_at) VALUES (?, ?, ?, ?)").bind(newId(), slug, slug, now)
    ),
    db
      .prepare("INSERT INTO quiz_tags (quiz_id, tag_id) SELECT ?, id FROM tags WHERE slug IN (SELECT value FROM json_each(?))")
      .bind(quizId, slugs),
    db.prepare("UPDATE quizzes SET tags = ? WHERE id = ?").bind(slugs, quizId),
    db.prepare(
      `UPDATE tags SET quiz_count = c.n
       FROM (SELECT t.id, count(qt.quiz_id) AS n FROM tags t LEFT JOIN quiz_tags qt ON qt.tag_id = t.id GROUP BY t.id) c
       WHERE c.id = tags.id AND tags.quiz_count IS NOT c.n`
    ),
  ]);
}

// ─── Likes ──────────────────────────────────────────────────────────────────

export async function likeQuiz(env: Env["Bindings"], quizId: string, userId: string) {
  const existing = await getDb(env)
    .prepare("SELECT 1 FROM quiz_likes WHERE quiz_id = ? AND user_id = ?")
    .bind(quizId, userId)
    .first();
  if (existing) return;
  await getDb(env)
    .prepare("INSERT INTO quiz_likes (quiz_id, user_id, created_at) VALUES (?, ?, ?)")
    .bind(quizId, userId, nowIso())
    .run();
  await incrementQuizLikes(env, quizId);
}

export async function unlikeQuiz(env: Env["Bindings"], quizId: string, userId: string) {
  const { meta } = await getDb(env)
    .prepare("DELETE FROM quiz_likes WHERE quiz_id = ? AND user_id = ?")
    .bind(quizId, userId)
    .run();
  if (meta.changes > 0) await decrementQuizLikes(env, quizId);
  return meta.changes > 0;
}

export async function hasLiked(env: Env["Bindings"], quizId: string, userId: string) {
  const row = await getDb(env)
    .prepare("SELECT 1 as x FROM quiz_likes WHERE quiz_id = ? AND user_id = ?")
    .bind(quizId, userId)
    .first();
  return !!row;
}

// ─── Quiz results + XP/streak/leaderboard/achievements ─────────────────────
// Ported from handle_quiz_result() (003_functions.sql) and
// check_user_achievements()/check_creator_achievements() (006_achievements.sql).

export function calculateLevel(xp: number) {
  return Math.max(1, Math.floor(Math.sqrt(xp / 50)) + 1);
}

/** Writes the level that goes with `xp`, only while the profile still has that much: of two awards landing
 *  together, the later one sets it. */
async function setLevel(env: Env["Bindings"], userId: string, xp: number) {
  await getDb(env).prepare("UPDATE profiles SET level = ? WHERE id = ? AND xp = ?").bind(calculateLevel(xp), userId, xp).run();
}

export async function insertQuizResult(
  env: Env["Bindings"],
  input: { quizId: string; userId: string; quizType: "TRIVIA" | "PERSONALITY"; resultType: string; resultValue: string | null; xpGained: number }
) {
  const db = getDb(env);
  const id = newId();
  const now = nowIso();
  const today = dayInBrazil(new Date(now));

  // One batch, which is one transaction: the saved play is what says the XP was paid, so if the profile did
  // not get it, the play must not stay. The statements after the first read the XP it saved.
  const [saved, , profile] = await db.batch<{ xp_gained: number; xp: number }>([
    // Only the first play of each quiz earns XP. The INSERT itself decides, so of two plays arriving together
    // one is the first. A unique index cannot do it: repeated plays are kept, and there are many already.
    db
      .prepare(
        `INSERT INTO quiz_results (id, quiz_id, user_id, quiz_type, result_type, result_value, xp_gained, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, CASE WHEN EXISTS (SELECT 1 FROM quiz_results WHERE user_id = ?3 AND quiz_id = ?2) THEN 0 ELSE ?7 END, ?8)
         RETURNING xp_gained`
      )
      .bind(id, input.quizId, input.userId, input.quizType, input.resultType, input.resultValue ?? "", input.xpGained, now),
    db
      .prepare("UPDATE quizzes SET attempts_count = attempts_count + 1, completions_count = completions_count + 1 WHERE id = ?")
      .bind(input.quizId),
    db
      .prepare(
        `UPDATE profiles SET xp = COALESCE(xp, 0) + (SELECT xp_gained FROM quiz_results WHERE id = ?), updated_at = ?
         WHERE id = ? RETURNING xp`
      )
      .bind(id, now, input.userId),
    db
      .prepare(
        `INSERT INTO leaderboard (user_id, xp_all_time, xp_weekly, xp_monthly, updated_at)
         SELECT user_id, xp_gained, xp_gained, xp_gained, created_at FROM quiz_results WHERE id = ?
         ON CONFLICT(user_id) DO UPDATE SET
           xp_all_time = xp_all_time + excluded.xp_all_time,
           xp_weekly = xp_weekly + excluded.xp_weekly,
           xp_monthly = xp_monthly + excluded.xp_monthly,
           updated_at = excluded.updated_at`
      )
      .bind(id),
  ]);
  const xpGained = saved.results[0].xp_gained;
  if (xpGained > 0) await setLevel(env, input.userId, profile.results[0].xp);

  const streak = await db
    .prepare("SELECT current_streak, longest_streak, last_activity_date FROM user_streaks WHERE user_id = ?")
    .bind(input.userId)
    .first<{ current_streak: number; longest_streak: number; last_activity_date: string | null }>();

  if (!streak) {
    // DO NOTHING: a play landing at the same time may have just created the row, for the same day.
    await db
      .prepare(
        "INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date, updated_at) VALUES (?, 1, 1, ?, ?) ON CONFLICT(user_id) DO NOTHING"
      )
      .bind(input.userId, today, now)
      .run();
  } else if ((streak.last_activity_date ?? "") < today) {
    // `<`, not `!==`: rows written when the day was still UTC's can be one day ahead.
    const next = nextStreak(streak.last_activity_date, streak.current_streak, today);
    await db
      .prepare(
        "UPDATE user_streaks SET current_streak = ?, longest_streak = MAX(longest_streak, ?), last_activity_date = ?, updated_at = ? WHERE user_id = ?"
      )
      .bind(next, next, today, now, input.userId)
      .run();
  }

  await checkUserAchievements(env, input.userId);

  return { id, quiz_id: input.quizId, user_id: input.userId, quiz_type: input.quizType, result_type: input.resultType, result_value: input.resultValue, xp_gained: xpGained, created_at: now };
}

type AchievementRow = { id: string; criteria_type: string; criteria_value: number; xp_reward: number };

export async function checkUserAchievements(env: Env["Bindings"], userId: string) {
  const db = getDb(env);
  const profile = await db.prepare("SELECT xp FROM profiles WHERE id = ?").bind(userId).first<{ xp: number }>();
  const streak = await db.prepare("SELECT current_streak FROM user_streaks WHERE user_id = ?").bind(userId).first<{ current_streak: number }>();
  const quizCount = await db.prepare("SELECT count(*) as n FROM quiz_results WHERE user_id = ?").bind(userId).first<{ n: number }>();
  const quizCreated = await db.prepare("SELECT count(*) as n FROM quizzes WHERE author_id = ?").bind(userId).first<{ n: number }>();
  const likesReceived = await db
    .prepare("SELECT COALESCE(SUM(likes_count), 0) as n FROM quizzes WHERE author_id = ?")
    .bind(userId)
    .first<{ n: number }>();

  const stats: Record<string, number> = {
    quiz_count: quizCount?.n ?? 0,
    xp: profile?.xp ?? 0,
    streak: streak?.current_streak ?? 0,
    quiz_created: quizCreated?.n ?? 0,
    likes_received: likesReceived?.n ?? 0,
  };

  const { results: achievements } = await db.prepare("SELECT id, criteria_type, criteria_value, xp_reward FROM achievements").all<AchievementRow>();
  const { results: earned } = await db.prepare("SELECT achievement_id FROM user_achievements WHERE user_id = ?").bind(userId).all<{ achievement_id: string }>();
  const earnedIds = new Set(earned.map((e) => e.achievement_id));

  for (const a of achievements) {
    if (earnedIds.has(a.id)) continue;
    const current = stats[a.criteria_type];
    if (current !== undefined && current >= a.criteria_value) {
      // One batch, for the reason insertQuizResult() has one. The reward goes first and only to who does not
      // have the achievement yet: a check running at the same time may have just given it.
      const [rewarded] = await db.batch<{ xp: number }>([
        db
          .prepare(
            `UPDATE profiles SET xp = COALESCE(xp, 0) + ?1
             WHERE id = ?2 AND NOT EXISTS (SELECT 1 FROM user_achievements WHERE user_id = ?2 AND achievement_id = ?3)
             RETURNING xp`
          )
          .bind(a.xp_reward, userId, a.id),
        db.prepare("INSERT OR IGNORE INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, ?, ?)").bind(userId, a.id, nowIso()),
      ]);
      if (rewarded.results.length > 0) await setLevel(env, userId, rewarded.results[0].xp);
    }
  }
}

export async function checkCreatorAchievements(env: Env["Bindings"], authorId: string) {
  await checkUserAchievements(env, authorId);
}

// ─── Leaderboard windows ────────────────────────────────────────────────────
// Ported from get_leaderboard_window()/get_my_leaderboard_rank() (008_leaderboard_windows.sql).

export type LeaderboardEntry = { user_id: string; xp: number; handle: string; display_name: string; avatar_url: string | null; level: number };

export async function getLeaderboardWindow(env: Env["Bindings"], window: string, limit: number, offset: number): Promise<LeaderboardEntry[]> {
  const db = getDb(env);
  if (window === "weekly" || window === "monthly") {
    const since = rankingStart(window, new Date());
    const { results } = await db
      .prepare(
        `SELECT qr.user_id as user_id, SUM(qr.xp_gained) as xp, p.handle as handle, p.display_name as display_name, p.avatar_url as avatar_url, p.level as level
         FROM quiz_results qr JOIN profiles p ON p.id = qr.user_id
         WHERE qr.user_id IS NOT NULL AND qr.created_at >= ?
         GROUP BY qr.user_id, p.handle, p.display_name, p.avatar_url, p.level
         HAVING SUM(qr.xp_gained) > 0
         ORDER BY xp DESC LIMIT ? OFFSET ?`
      )
      .bind(since, limit, offset)
      .all<LeaderboardEntry>();
    return results;
  }
  const { results } = await db
    .prepare(
      `SELECT l.user_id as user_id, l.xp_all_time as xp, p.handle as handle, p.display_name as display_name, p.avatar_url as avatar_url, p.level as level
       FROM leaderboard l JOIN profiles p ON p.id = l.user_id
       ORDER BY l.xp_all_time DESC LIMIT ? OFFSET ?`
    )
    .bind(limit, offset)
    .all<LeaderboardEntry>();
  return results;
}

// RANK() semantics (matches the ported Postgres RANK() OVER (ORDER BY xp DESC)):
// one plus the number of users with more XP, so tied scores share a rank and
// the next distinct score skips ahead.
export async function getMyLeaderboardRank(env: Env["Bindings"], userId: string, window: string) {
  const db = getDb(env);
  const since = rankingStart(window, new Date());
  const statement = since
    ? db
        .prepare(
          `WITH totals AS (
             SELECT user_id, SUM(xp_gained) AS xp FROM quiz_results
             WHERE user_id IS NOT NULL AND created_at >= ? GROUP BY user_id HAVING SUM(xp_gained) > 0
           )
           SELECT me.xp AS xp, (SELECT count(*) FROM totals t WHERE t.xp > me.xp) + 1 AS rank
           FROM totals me WHERE me.user_id = ?`
        )
        .bind(since, userId)
    : db
        .prepare(
          `SELECT me.xp_all_time AS xp, (SELECT count(*) FROM leaderboard l WHERE l.xp_all_time > me.xp_all_time) + 1 AS rank
           FROM leaderboard me WHERE me.user_id = ?`
        )
        .bind(userId);
  const ranked = await statement.first<{ xp: number; rank: number }>();
  if (!ranked) return null;
  const profile = await getProfileById(env, userId);
  return { rank: ranked.rank, xp: ranked.xp, handle: profile?.handle, display_name: profile?.display_name, avatar_url: profile?.avatar_url, level: profile?.level };
}

// ─── Comments ───────────────────────────────────────────────────────────────

export async function listQuizComments(env: Env["Bindings"], quizId: string, limit: number, offset: number) {
  const db = getDb(env);
  const { results } = await db
    .prepare(
      `SELECT c.id, c.content, c.created_at, c.updated_at, p.id as user_id, p.handle, p.display_name, p.avatar_url
       FROM quiz_comments c JOIN profiles p ON p.id = c.user_id
       WHERE c.quiz_id = ? AND c.hidden = 0 AND c.deleted_at IS NULL
       ORDER BY c.created_at DESC LIMIT ? OFFSET ?`
    )
    .bind(quizId, limit, offset)
    .all<{ id: string; content: string; created_at: string; updated_at: string; user_id: string; handle: string; display_name: string; avatar_url: string | null }>();
  const countRow = await db
    .prepare("SELECT count(*) as n FROM quiz_comments WHERE quiz_id = ? AND hidden = 0 AND deleted_at IS NULL")
    .bind(quizId)
    .first<{ n: number }>();

  const data = results.map((r) => ({
    id: r.id,
    content: r.content,
    created_at: r.created_at,
    updated_at: r.updated_at,
    user: { id: r.user_id, handle: r.handle, display_name: r.display_name, avatar_url: r.avatar_url },
  }));
  return { data, total: countRow?.n ?? 0 };
}

export async function createQuizComment(env: Env["Bindings"], quizId: string, userId: string, content: string) {
  const db = getDb(env);
  const id = newId();
  const now = nowIso();
  await db
    .prepare("INSERT INTO quiz_comments (id, quiz_id, user_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, quizId, userId, content, now, now)
    .run();
  const profile = await getProfileById(env, userId);
  return {
    id,
    content,
    created_at: now,
    updated_at: now,
    user: { id: userId, handle: profile?.handle, display_name: profile?.display_name, avatar_url: profile?.avatar_url },
  };
}

export async function getCommentOwner(env: Env["Bindings"], commentId: string) {
  const row = await getDb(env).prepare("SELECT user_id FROM quiz_comments WHERE id = ?").bind(commentId).first<{ user_id: string }>();
  return row?.user_id ?? null;
}

export async function deleteComment(env: Env["Bindings"], commentId: string) {
  await getDb(env).prepare("DELETE FROM quiz_comments WHERE id = ?").bind(commentId).run();
  await resolveOpenReports(env, "comment", commentId, "deleted");
}

export async function hideComment(env: Env["Bindings"], commentId: string) {
  await getDb(env).prepare("UPDATE quiz_comments SET hidden = 1 WHERE id = ?").bind(commentId).run();
  await resolveOpenReports(env, "comment", commentId, "hidden");
}

// ─── Content reports ────────────────────────────────────────────────────────

export async function createReport(env: Env["Bindings"], targetType: "comment" | "quiz", targetId: string, reporterId: string, reason: string | null) {
  const db = getDb(env);
  const existing = await db
    .prepare("SELECT id FROM content_reports WHERE target_type = ? AND target_id = ? AND reporter_id = ? AND resolved_at IS NULL")
    .bind(targetType, targetId, reporterId)
    .first();
  if (existing) return; // duplicate open report — treat as success
  await db
    .prepare("INSERT INTO content_reports (id, target_type, target_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(newId(), targetType, targetId, reporterId, reason, nowIso())
    .run();
}

export async function resolveOpenReports(env: Env["Bindings"], targetType: "comment" | "quiz", targetId: string, action: string) {
  await getDb(env)
    .prepare("UPDATE content_reports SET resolved_at = ?, resolved_action = ? WHERE target_type = ? AND target_id = ? AND resolved_at IS NULL")
    .bind(nowIso(), action, targetType, targetId)
    .run();
}

export async function dismissReports(env: Env["Bindings"], ids: string[]) {
  await getDb(env)
    .prepare(
      "UPDATE content_reports SET resolved_at = ?, resolved_action = 'dismissed' WHERE id IN (SELECT value FROM json_each(?)) AND resolved_at IS NULL"
    )
    .bind(nowIso(), JSON.stringify(ids))
    .run();
}

export async function listUnresolvedReports(env: Env["Bindings"], limit: number) {
  const db = getDb(env);
  const { results: reports } = await db
    .prepare(
      `SELECT r.id, r.target_type, r.target_id, r.reason, r.created_at, p.handle, p.display_name
       FROM content_reports r LEFT JOIN profiles p ON p.id = r.reporter_id
       WHERE r.resolved_at IS NULL ORDER BY r.created_at DESC LIMIT ?`
    )
    .bind(limit)
    .all<{ id: string; target_type: string; target_id: string; reason: string | null; created_at: string; handle: string | null; display_name: string | null }>();

  const commentIds = reports.filter((r) => r.target_type === "comment").map((r) => r.target_id);
  const quizIds = reports.filter((r) => r.target_type === "quiz").map((r) => r.target_id);

  const commentsById = new Map<string, unknown>();
  if (commentIds.length) {
    const placeholders = commentIds.map(() => "?").join(", ");
    const { results } = await db
      .prepare(`SELECT id, content, quiz_id, hidden, deleted_at FROM quiz_comments WHERE id IN (${placeholders})`)
      .bind(...commentIds)
      .all<{ id: string }>();
    for (const row of results) commentsById.set(row.id, row);
  }

  const quizzesById = new Map<string, unknown>();
  if (quizIds.length) {
    const placeholders = quizIds.map(() => "?").join(", ");
    const { results } = await db
      .prepare(`SELECT id, title, slug, status FROM quizzes WHERE id IN (${placeholders})`)
      .bind(...quizIds)
      .all<{ id: string }>();
    for (const row of results) quizzesById.set(row.id, row);
  }

  return reports.map((r) => ({
    id: r.id,
    target_type: r.target_type,
    target_id: r.target_id,
    reason: r.reason,
    created_at: r.created_at,
    reporter: { handle: r.handle, display_name: r.display_name },
    target: r.target_type === "comment" ? commentsById.get(r.target_id) ?? null : quizzesById.get(r.target_id) ?? null,
  }));
}

// ─── Achievements (public listing) ─────────────────────────────────────────

export async function getUserAchievements(env: Env["Bindings"], userId: string) {
  const db = getDb(env);
  const { results: earned } = await db.prepare("SELECT achievement_id, earned_at FROM user_achievements WHERE user_id = ?").bind(userId).all<{ achievement_id: string; earned_at: string }>();
  const { results: all } = await db
    .prepare("SELECT id, slug, icon, criteria_type, criteria_value, xp_reward, created_at FROM achievements ORDER BY criteria_type, criteria_value")
    .all<{ id: string }>();

  const earnedMap = new Map(earned.map((e) => [e.achievement_id, e.earned_at]));
  return all.map((a) => ({ ...a, earned: earnedMap.has(a.id), earned_at: earnedMap.get(a.id) ?? null }));
}

// ─── User activity ──────────────────────────────────────────────────────────

/** On a public profile only published quizzes show, and the seed account shows
 *  only its curated ones — its profile is linked from every seed quiz page, so
 *  it would otherwise lead straight into the non-curated catalogue. A user's own
 *  view (publicView = false) keeps drafts and everything else, and says what to fix in each published quiz. */
const PUBLIC_QUIZ_FILTER = `q.status = 'PUBLISHED' AND (q.ads_eligible = 1 OR q.author_id != '${SEED_AUTHOR_ID}')`;

export async function getUserCreatedQuizzes(env: Env["Bindings"], userId: string, limit: number, publicView: boolean) {
  const visibility = publicView ? `AND ${PUBLIC_QUIZ_FILTER}` : "";
  const { results } = await getDb(env)
    .prepare(
      `SELECT q.id, q.slug, q.title, q.description, q.cover_url, q.type, q.status, q.likes_count, q.attempts_count, q.created_at${publicView ? "" : ", CASE q.status WHEN 'PUBLISHED' THEN q.content END AS content"}
       FROM quizzes q WHERE q.author_id = ? ${visibility} ORDER BY q.created_at DESC LIMIT ?`
    )
    .bind(userId, limit)
    .all<{ type: QuizType; status: string; content?: string | null }>();
  if (publicView) return results;

  return results.map(({ content: stored, ...quiz }) => {
    const content = parseJson<StoredQuizContent>(stored, {});
    // The author cannot fix a question that the editor does not open.
    const problems = hasPointOptions(quiz.type, content) ? [] : publishProblems({ ...quiz, content });
    return { ...quiz, problems: problems.map(({ message }) => message) };
  });
}

/** Counts over every quiz {@link getUserCreatedQuizzes} would list, not just the page it returns. */
export async function getUserCreatedQuizTotals(env: Env["Bindings"], userId: string, publicView: boolean) {
  const visibility = publicView ? `AND ${PUBLIC_QUIZ_FILTER}` : "";
  const row = await getDb(env)
    .prepare(
      `SELECT count(*) AS created_quizzes, COALESCE(SUM(q.attempts_count), 0) AS plays_received,
              COALESCE(SUM(q.likes_count), 0) AS likes_received
       FROM quizzes q WHERE q.author_id = ? ${visibility}`
    )
    .bind(userId)
    .first<{ created_quizzes: number; plays_received: number; likes_received: number }>();
  return row ?? { created_quizzes: 0, plays_received: 0, likes_received: 0 };
}

export async function getUserPlayedQuizzes(
  env: Env["Bindings"],
  userId: string,
  resultLimit: number,
  quizLimit: number,
  publicView: boolean
) {
  const db = getDb(env);
  const visibility = publicView ? `AND ${PUBLIC_QUIZ_FILTER}` : "";
  const { results } = await db
    .prepare(
      `SELECT qr.quiz_id, qr.created_at, q.id as q_id, q.slug, q.title, q.description, q.cover_url, q.type, q.likes_count, q.attempts_count
       FROM quiz_results qr JOIN quizzes q ON q.id = qr.quiz_id
       WHERE qr.user_id = ? ${visibility} ORDER BY qr.created_at DESC LIMIT ?`
    )
    .bind(userId, resultLimit)
    .all<{ quiz_id: string; q_id: string; slug: string; title: string; description: string | null; cover_url: string | null; type: string; likes_count: number; attempts_count: number }>();

  const seen = new Set<string>();
  const played: unknown[] = [];
  for (const row of results) {
    if (seen.has(row.q_id)) continue;
    seen.add(row.q_id);
    played.push({
      id: row.q_id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      cover_url: row.cover_url,
      type: row.type,
      likes_count: row.likes_count,
      attempts_count: row.attempts_count,
    });
    if (played.length >= quizLimit) break;
  }
  return played;
}
