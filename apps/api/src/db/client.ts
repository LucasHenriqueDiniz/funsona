// D1 data-access layer. Raw prepared statements (no ORM) — the schema is
// small and stable enough that this stays readable, and it avoids adding
// drizzle wiring while the rest of the migration is still moving.
import { calculateLevel, DAILY, dayInBrazil, hasPointOptions, isPageHandle, KEEPS_NO_RESULT_SQL, LISTED_SQL, matchesSearch, neutralHandle, pieceKey, piecesFor, playOn, publishProblems, SEED_AUTHOR_ID, streakOn, suggestedType, type Counts, type OpenedPieces, type QuizType, type StoredQuizContent } from "@funsona/shared";
import type { Env } from "../index.js";
import { friendsOn } from "../lib/env.js";
import { storedType, typeOf, type StoredType } from "../domain/quiz-types.js";
import { outfitOf } from "./player.js";
import { readStreak, saveStreak } from "./streak.js";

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
  outfit: string | null;
  created_at: string;
  updated_at: string;
};

export function serializeProfile(row: ProfileRow) {
  return { ...row, is_premium: toBool(row.is_premium), is_admin: toBool(row.is_admin), outfit: outfitOf(row) };
}

export async function getProfileById(env: Env["Bindings"], id: string) {
  const row = await getDb(env).prepare("SELECT * FROM profiles WHERE id = ?").bind(id).first<ProfileRow>();
  return row ? serializeProfile(row) : null;
}

export async function getProfileByHandle(env: Env["Bindings"], handle: string) {
  const row = await getDb(env)
    .prepare(
      "SELECT id, handle, display_name, avatar_url, banner_url, bio, level, xp, is_premium, outfit, created_at FROM profiles WHERE handle = ?"
    )
    .bind(handle)
    .first<ProfileRow>();
  return row ? serializeProfile(row) : null;
}

export async function isAdmin(env: Env["Bindings"], userId: string) {
  const row = await getDb(env).prepare("SELECT is_admin FROM profiles WHERE id = ?").bind(userId).first<{ is_admin: number }>();
  return !!row?.is_admin;
}

/** Whether a person may take an address, or anybody new when nobody is named. The ones that others gave up do not come back. */
export async function isFreeHandle(env: Env["Bindings"], handle: string, profileId = "") {
  if (isPageHandle(handle)) return false;
  const taken = await getDb(env)
    .prepare(
      `SELECT 1 FROM profiles WHERE handle = ?1 AND id <> ?2
       UNION ALL SELECT 1 FROM retired_handles WHERE handle = ?1 AND profile_id <> ?2 LIMIT 1`
    )
    .bind(handle, profileId)
    .first();
  return !taken;
}

/** Changes the address of a profile. The old one stays closed: migration 0015. False when somebody took the new one meanwhile. */
export async function changeHandle(env: Env["Bindings"], id: string, handle: string): Promise<boolean> {
  const db = getDb(env);
  const now = nowIso();
  try {
    await db.batch([
      db.prepare("INSERT OR REPLACE INTO retired_handles (handle, profile_id, retired_at) SELECT handle, id, ?1 FROM profiles WHERE id = ?2").bind(now, id),
      db.prepare("UPDATE profiles SET handle = ?1, updated_at = ?2 WHERE id = ?3").bind(handle, now, id),
      // Also for who goes back to an old one.
      db.prepare("DELETE FROM retired_handles WHERE handle = ?1 AND profile_id = ?2").bind(handle, id),
    ]);
    return true;
  } catch (err) {
    if (err instanceof Error && err.message.includes("UNIQUE")) return false;
    throw err;
  }
}

/** The address of a new profile: the one the person asked for, with something added when it is not free, or one that says nothing. */
async function newHandle(env: Env["Bindings"], wished: string | null) {
  for (let i = 0; wished && i < 5; i++) {
    const candidate = i === 0 ? wished : `${wished}_${Math.random().toString(36).slice(2, 6)}`;
    if (await isFreeHandle(env, candidate)) return candidate;
  }
  return neutralHandle();
}

// Lazily creates a `profiles` row for a Clerk user the first time they're
// seen (e.g. before the user.created webhook lands, or if it's ever missed).
// Safe to call on every authenticated request — it's a no-op once the row
// exists.
export async function ensureProfileExists(
  env: Env["Bindings"],
  id: string,
  defaults: { handle: string | null; displayName: string; email: string | null; avatarUrl: string | null }
) {
  const existing = await getDb(env).prepare("SELECT id FROM profiles WHERE id = ?").bind(id).first();
  if (existing) return;

  const handle = await newHandle(env, defaults.handle);
  const now = nowIso();
  await getDb(env)
    .prepare(
      "INSERT INTO profiles (id, handle, display_name, avatar_url, avatar_source, email, created_at, updated_at) VALUES (?, ?, ?, ?, 'external', ?, ?, ?)"
    )
    .bind(id, handle, defaults.displayName || handle, defaults.avatarUrl, defaults.email, now, now)
    .run();
}

export type ClerkIdentity = {
  /** The address that the person asked for. */
  handle: string | null;
  /** Empty when Clerk has no name. */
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
        `UPDATE content_reports SET resolved_at = ?2, resolved_action = 'deleted', visitor_key = NULL
         WHERE resolved_at IS NULL AND (
           (target_type = 'quiz' AND target_id IN (SELECT id FROM quizzes WHERE author_id = ?1))
           OR (target_type = 'comment' AND target_id IN (
             SELECT id FROM quiz_comments
             WHERE user_id = ?1 OR quiz_id IN (SELECT id FROM quizzes WHERE author_id = ?1)
               OR parent_id IN (SELECT id FROM quiz_comments WHERE user_id = ?1))))`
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

/** The profile that a subscription is of: the one stored with it, or the one that the checkout wrote on it. Null when it is of nobody here. */
export async function subscriberOf(env: Env["Bindings"], subscriptionId: string, profileId?: string): Promise<string | null> {
  return getDb(env)
    .prepare("SELECT id FROM profiles WHERE id = COALESCE((SELECT profile_id FROM subscriptions WHERE id = ?1), ?2)")
    .bind(subscriptionId, profileId ?? null)
    .first<string>("id");
}

/** The subscriptions of a Stripe customer that are not over. */
export async function openSubscriptionsOf(env: Env["Bindings"], customerId: string): Promise<string[]> {
  const { results } = await getDb(env)
    .prepare("SELECT id FROM subscriptions WHERE customer_id = ? AND status NOT IN ('canceled', 'incomplete_expired')")
    .bind(customerId)
    .all<{ id: string }>();
  return results.map(({ id }) => id);
}

// ─── Quizzes ────────────────────────────────────────────────────────────────

export type QuizRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  cover_url: string | null;
  /** Any type, the newer ones too: a row comes out of readQuiz(). */
  type: QuizType;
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
  /** Null while the author did not answer. */
  others_work: number | null;
  created_at: string;
  updated_at: string;
};

type StoredQuizRow = Omit<QuizRow, "type"> & StoredType;
function readQuiz<Row extends StoredQuizRow>({ type, game, ...row }: Row) {
  return { ...row, type: typeOf({ type, game }) };
}

type QuizAuthor = { handle: string; display_name: string; avatar_url: string | null };

export function serializeQuiz(row: QuizRow, author?: QuizAuthor | null) {
  return {
    ...row,
    content: parseJson(row.content, { questions: [], outcomes: [] }),
    intro_content: parseJson(row.intro_content, null),
    settings: parseJson(row.settings, {}),
    tags: parseJson(row.tags, [] as string[]),
    ads_eligible: toBool(row.ads_eligible),
    others_work: row.others_work === null ? null : toBool(row.others_work),
    author: author ?? undefined,
  };
}

/**
 * A quiz's columns and its author in one query, so that a list costs one trip to the database: a
 * page is made of several lists, and each trip is felt when the database is far from the visitor.
 */
/** Leaves out the quizzes that only open by their link, which carry their answers: db/friends.ts reads those. What finds a quiz by its
 *  address or its id goes through here, so nothing else has to know about them. */
const FOR_EVERYBODY = "audience IS NULL";

const QUIZ_WITH_AUTHOR = `SELECT *, (
  SELECT json_object('handle', handle, 'display_name', display_name, 'avatar_url', avatar_url)
  FROM profiles WHERE profiles.id = quizzes.author_id
) AS author, (SELECT is_premium FROM profiles WHERE profiles.id = quizzes.author_id) AS author_premium FROM quizzes`;

type QuizWithAuthorRow = StoredQuizRow & { author: string | null; author_premium: number | null };

/** A quiz as the site shows it. The author's own place and colour are Premium, and are kept but not shown without it. */
function serializeQuizWithAuthor({ author, author_premium, ...row }: QuizWithAuthorRow) {
  const { settings, ...quiz } = serializeQuiz(readQuiz(row), parseJson<QuizAuthor | null>(author, null));
  const { theme, ...rest } = settings as { theme?: unknown };
  return { ...quiz, settings: theme && author_premium ? { ...rest, theme } : rest };
}

export async function getQuizBySlug(env: Env["Bindings"], slug: string, statusFilter: string | null = "PUBLISHED") {
  const query = statusFilter
    ? getDb(env).prepare(`${QUIZ_WITH_AUTHOR} WHERE slug = ? AND ${FOR_EVERYBODY} AND status = ?`).bind(slug, statusFilter)
    : getDb(env).prepare(`${QUIZ_WITH_AUTHOR} WHERE slug = ? AND ${FOR_EVERYBODY}`).bind(slug);
  const row = await query.first<QuizWithAuthorRow>();
  return row ? serializeQuizWithAuthor(row) : null;
}

export async function getQuizById(env: Env["Bindings"], id: string) {
  const row = await getDb(env).prepare(`SELECT * FROM quizzes WHERE id = ? AND ${FOR_EVERYBODY}`).bind(id).first<StoredQuizRow>();
  return row && readQuiz(row);
}

export type ListQuizzesFilters = {
  /** A quiz has one language, and a list has the quizzes of one. */
  language: string;
  search?: string;
  tag?: string;
  page: number;
  limit: number;
  sort?: string;
  minAttempts: number;
};

/** Which quizzes the public lists have. */
export const LISTED = `status = 'PUBLISHED' AND ${LISTED_SQL}`;

/** Ids of the listed quizzes whose title, description or tags match `search`.
 *  Compared here because SQLite's LIKE does not fold accents and D1 refuses a pattern over 50 bytes. Nothing
 *  is stored for it on purpose: the editorial scripts write titles straight to D1, and a copy would go stale. */
async function searchQuizIds(env: Env["Bindings"], search: string): Promise<string[]> {
  const { results } = await getDb(env)
    .prepare(`SELECT id, title, description, tags FROM quizzes WHERE ${LISTED}`)
    .all<{ id: string; title: string; description: string | null; tags: string | null }>();
  return results
    .filter((quiz) => matchesSearch(search, [quiz.title, quiz.description, ...(JSON.parse(quiz.tags || "[]") as string[])]))
    .map((quiz) => quiz.id);
}

/** Every public listing goes through here — home, explore, search, related,
 *  the result screen and the sitemap — so this is where curation applies:
 *  only what LISTED lets in. A non-curated quiz is still
 *  served by slug, it just is not linked from anywhere a crawler or an AdSense
 *  reviewer browses. See docs/plans/adsense-low-value-content/slice-02. */
export async function listQuizzes(env: Env["Bindings"], filters: ListQuizzesFilters) {
  const offset = (filters.page - 1) * filters.limit;
  const where: string[] = [LISTED, "language = ?"];
  const params: unknown[] = [filters.language];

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
    type: QuizType;
    status: string;
    content: unknown;
    intro_content: unknown;
    settings: unknown;
    author_id: string;
    language: string;
    tags: string[];
    others_work?: boolean;
  }
) {
  const now = nowIso();
  const { type, game } = storedType(quiz.type);
  await getDb(env)
    .prepare(
      `INSERT INTO quizzes (id, slug, title, description, cover_url, type, game, status, content, intro_content, settings, author_id, language, tags, others_work, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      quiz.id,
      quiz.slug,
      quiz.title,
      quiz.description ?? null,
      quiz.cover_url ?? null,
      type,
      game,
      quiz.status ?? "DRAFT",
      JSON.stringify(quiz.content),
      quiz.intro_content ? JSON.stringify(quiz.intro_content) : null,
      JSON.stringify(quiz.settings ?? {}),
      quiz.author_id,
      quiz.language ?? "pt",
      JSON.stringify(quiz.tags ?? []),
      quiz.others_work ?? null,
      now,
      now
    )
    .run();
  await checkCreatorAchievements(env, quiz.author_id);
  return getQuizById(env, quiz.id);
}

export async function updateQuiz(env: Env["Bindings"], id: string, { type, ...changes }: Record<string, unknown> & { type?: QuizType }) {
  const updates: Record<string, unknown> = type ? { ...changes, ...storedType(type) } : changes;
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

/** The id of the published quiz that an address is of: its page, or a picture in it, in any of the sizes the site makes. */
export async function publishedQuizAt(env: Env["Bindings"], link: string): Promise<string | null> {
  const db = getDb(env);
  const slug = link.match(/\/quiz\/([\w-]+)/)?.[1];
  if (slug) {
    const row = await db.prepare("SELECT id FROM quizzes WHERE slug = ? AND status = 'PUBLISHED'").bind((await getSlugRedirect(env, slug)) ?? slug).first<{ id: string }>();
    return row?.id ?? null;
  }
  const picture = link.match(/\/media\/quiz-images\/[\w./-]+/)?.[0].replace(/(\.[wm]\d+|\.share)?\.\w+$/, ".");
  if (!picture?.endsWith(".")) return null;
  const row = await db.prepare("SELECT id FROM quizzes WHERE status = 'PUBLISHED' AND (instr(cover_url, ?1) > 0 OR instr(content, ?1) > 0) LIMIT 1").bind(picture).first<{ id: string }>();
  return row?.id ?? null;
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

/** Writes the level that goes with `xp`, only while the profile still has that much: of two awards landing
 *  together, the later one sets it. */
async function setLevel(env: Env["Bindings"], userId: string, xp: number) {
  await getDb(env).prepare("UPDATE profiles SET level = ? WHERE id = ? AND xp = ?").bind(calculateLevel(xp), userId, xp).run();
}

export async function insertQuizResult(
  env: Env["Bindings"],
  input: {
    quizId: string;
    userId: string;
    quizType: QuizType;
    resultValue: string | null;
    xpGained: number;
    /** The day whose challenge this play is. */
    daily?: string | null;
    /** When it ended, for one that arrives later. */
    ended?: Date;
    /** The code of the play. One that was already saved is not saved again, and the answer is the one of the first time. */
    playId?: string | null;
    /** It was played with no account, and is in attempts_count since then. Its day is already in the streak. */
    counted?: boolean;
  }
) {
  const resultType = storedType(input.quizType).type === "TRIVIA" ? "TRIVIA_SUM" : "PERSONALITY_TALLY";
  const db = getDb(env);
  const id = newId();
  const now = nowIso();
  const [daily, playId] = [input.daily ?? null, input.playId ?? null];

  // One batch, which is one transaction: the saved play is what says the XP was paid, so if the profile did
  // not get it, the play must not stay. The statements after the first read the XP it saved.
  const [inserted, , profile] = await db.batch<SavedResult & { xp: number }>([
    // Only the first play of each quiz earns XP. The INSERT itself decides, so of two plays arriving together
    // one is the first. A unique index cannot do it: repeated plays are kept, and there are many already.
    // The first play of the challenge of the day earns the double, for who had played that quiz before too.
    db
      .prepare(
        `INSERT INTO quiz_results (id, quiz_id, user_id, quiz_type, result_type, result_value, created_at, play_id, daily, xp_gained)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?8, ?10, taken, CASE
           WHEN taken IS NOT NULL THEN ?7 * ${DAILY.times}
           WHEN EXISTS (SELECT 1 FROM quiz_results WHERE user_id = ?3 AND quiz_id = ?2) THEN 0
           ELSE ?7 END
         FROM (SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM quiz_results WHERE user_id = ?3 AND daily = ?9) THEN ?9 END AS taken)
         WHERE NOT EXISTS (SELECT 1 FROM quiz_results WHERE user_id = ?3 AND play_id = ?10)
         RETURNING id, xp_gained, daily, created_at`
      )
      .bind(id, input.quizId, input.userId, input.quizType, resultType, input.resultValue ?? "", input.xpGained, now, daily, playId),
    db
      .prepare("UPDATE quizzes SET attempts_count = attempts_count + ?1, completions_count = completions_count + 1 WHERE id = ?2 AND EXISTS (SELECT 1 FROM quiz_results WHERE id = ?3)")
      .bind(input.counted ? 0 : 1, input.quizId, id),
    db
      .prepare(
        `UPDATE profiles SET xp = COALESCE(xp, 0) + (SELECT xp_gained FROM quiz_results WHERE id = ?1), updated_at = ?2
         WHERE id = ?3 AND EXISTS (SELECT 1 FROM quiz_results WHERE id = ?1) RETURNING xp`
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
           -- When they got to this XP, which is who is in front of two people with the same.
           updated_at = CASE WHEN excluded.xp_all_time > 0 THEN excluded.updated_at ELSE updated_at END`
      )
      .bind(id),
  ]);
  const repeated = inserted.results.length === 0;
  const saved: SavedResult = repeated
    ? (await db.prepare("SELECT id, xp_gained, daily, created_at FROM quiz_results WHERE user_id = ? AND play_id = ?").bind(input.userId, playId).first<SavedResult>())!
    : inserted.results[0];
  if (!repeated && saved.xp_gained > 0) await setLevel(env, input.userId, profile.results[0].xp);

  // What comes from here on may have failed the first time, and does nothing the second. The play ended before it was first saved.
  const ended = new Date(Math.min(Date.parse(saved.created_at), input.ended?.getTime() ?? Infinity));
  const day = saved.daily ?? daily ?? dayInBrazil(ended);
  const before = await readStreak(env, input.userId);
  const streak = input.counted ? before : playOn(before, day);
  if (streak !== before) await saveStreak(env, input.userId, streak);

  await checkUserAchievements(env, input.userId);

  return {
    ...saved, quiz_id: input.quizId, user_id: input.userId, quiz_type: input.quizType, result_type: resultType, result_value: input.resultValue,
    daily: saved.daily ?? daily, doubled: saved.daily !== null, streak, grew: streak !== before || (repeated && streak.last === day), repeated,
  };
}
interface SavedResult {
  id: string;
  xp_gained: number;
  /** The day whose double it took. */
  daily: string | null;
  created_at: string;
}

/** Counts a play of who has no account. Says when it first arrived, and whether that is now. */
export async function visitorPlay(env: Env["Bindings"], playId: string, now: Date): Promise<{ first: boolean; arrived: Date }> {
  const row = await getDb(env)
    .prepare("INSERT INTO visitor_plays (play_id, created_at) VALUES (?, ?) ON CONFLICT(play_id) DO UPDATE SET times = times + 1 RETURNING times, created_at")
    .bind(playId, now.toISOString())
    .first<{ times: number; created_at: string }>();
  return { first: row!.times === 1, arrived: new Date(row!.created_at) };
}

export async function hasPlayed(env: Env["Bindings"], userId: string, quizId: string) {
  return Boolean(await getDb(env).prepare("SELECT 1 FROM quiz_results WHERE user_id = ? AND quiz_id = ? LIMIT 1").bind(userId, quizId).first());
}

/** Whether the person already voted in a quiz that is a poll now. A poll saves "votes with most people/votes", and what the
 *  quiz was before saves the right answers of a trivia or the key of a result. */
export async function hasVoted(env: Env["Bindings"], userId: string, quizId: string) {
  return Boolean(
    await getDb(env)
      .prepare("SELECT 1 FROM quiz_results WHERE user_id = ? AND quiz_id = ? AND result_type = 'PERSONALITY_TALLY' AND result_value GLOB '[0-9]*/[0-9]*' LIMIT 1")
      .bind(userId, quizId)
      .first()
  );
}

type AchievementRow = { id: string; criteria_type: string; criteria_value: number; xp_reward: number };

/** How far a person is in everything that an achievement or a piece asks for. A quiz played twice is one quiz. */
async function countsOf(env: Env["Bindings"], userId: string): Promise<Counts> {
  const counts = getDb(env)
    .prepare(
      `SELECT
         COALESCE((SELECT xp FROM profiles WHERE id = ?1), 0) AS xp,
         (SELECT COUNT(DISTINCT quiz_id) FROM quiz_results WHERE user_id = ?1) AS quiz_count,
         (SELECT COUNT(*) FROM quizzes WHERE author_id = ?1 AND ${FOR_EVERYBODY}) AS quiz_created,
         (SELECT COALESCE(SUM(likes_count), 0) FROM quizzes WHERE author_id = ?1) AS likes_received`
    )
    .bind(userId)
    .first<Omit<Counts, "streak">>();
  const [row, streak] = await Promise.all([counts, readStreak(env, userId)]);
  return { ...row!, streak: streakOn(streak, dayInBrazil(new Date())).days };
}

/** Opens every piece that the person has already played for, and says which ones opened just now. */
export async function openPieces(env: Env["Bindings"], userId: string): Promise<OpenedPieces> {
  const db = getDb(env);
  const [counts, { results }] = await Promise.all([
    countsOf(env, userId),
    db.prepare("SELECT piece FROM opened_pieces WHERE user_id = ?").bind(userId).all<{ piece: string }>(),
  ]);
  const before = results.map(({ piece }) => piece);
  const due = piecesFor(counts).map(pieceKey).filter((piece) => !before.includes(piece));
  // Two answers at the same time: only the one that wrote the row says that it opened.
  const added = due.length === 0 ? [] : await db.batch<{ piece: string }>(due.map((piece) => db.prepare("INSERT OR IGNORE INTO opened_pieces (user_id, piece) VALUES (?, ?) RETURNING piece").bind(userId, piece)));
  return { opened: [...before, ...due], fresh: added.flatMap(({ results }) => results.map(({ piece }) => piece)), counts };
}

/** Gives the person every achievement that they are due and do not have. */
export async function checkUserAchievements(env: Env["Bindings"], userId: string): Promise<void> {
  const db = getDb(env);
  const [counts, { results: achievements }, { results: earned }]: [Record<string, number>, D1Result<AchievementRow>, D1Result<{ achievement_id: string }>] = await Promise.all([
    countsOf(env, userId),
    db.prepare("SELECT id, criteria_type, criteria_value, xp_reward FROM achievements").all<AchievementRow>(),
    db.prepare("SELECT achievement_id FROM user_achievements WHERE user_id = ?").bind(userId).all<{ achievement_id: string }>(),
  ]);
  const earnedIds = new Set(earned.map((e) => e.achievement_id));
  let gotXp = false;

  for (const a of achievements) {
    if (earnedIds.has(a.id)) continue;
    const current = counts[a.criteria_type];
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
      gotXp ||= a.xp_reward > 0;
    }
  }
  // What was missing for the next one may be the XP of this one.
  if (gotXp) await checkUserAchievements(env, userId);
}

export async function checkCreatorAchievements(env: Env["Bindings"], authorId: string) {
  await checkUserAchievements(env, authorId);
}

// ─── Achievements (public listing) ─────────────────────────────────────────

/** `own` adds how far the person is in each one: that is only for them to see. It also gives what is due: a play and a new quiz
 *  give theirs at once, but not what somebody else does, such as a like, nor what was done before achievements were given. */
export async function getUserAchievements(env: Env["Bindings"], userId: string, own = false) {
  if (own) await checkUserAchievements(env, userId);
  const db = getDb(env);
  const { results: earned } = await db.prepare("SELECT achievement_id, earned_at FROM user_achievements WHERE user_id = ?").bind(userId).all<{ achievement_id: string; earned_at: string }>();
  const { results: all } = await db
    .prepare("SELECT id, slug, icon, criteria_type, criteria_value, xp_reward, created_at FROM achievements ORDER BY criteria_type, criteria_value")
    .all<{ id: string; slug: string; criteria_type: string }>();
  const counts: Record<string, number> | null = own ? await countsOf(env, userId) : null;

  const earnedMap = new Map(earned.map((e) => [e.achievement_id, e.earned_at]));
  return all.map((a) => ({ ...a, earned: earnedMap.has(a.id), earned_at: earnedMap.get(a.id) ?? null, ...(counts && { current: counts[a.criteria_type] ?? 0 }) }));
}

// ─── User activity ──────────────────────────────────────────────────────────

/** On a public profile only published quizzes show, and the seed account shows
 *  only its curated ones — its profile is linked from every seed quiz page, so
 *  it would otherwise lead straight into the non-curated catalogue. A user's own
 *  view (publicView = false) keeps drafts and everything else, and says what to fix in each published quiz and which type
 *  would suit it better. */
const PUBLIC_QUIZ_FILTER = `q.status = 'PUBLISHED' AND q.audience IS NULL AND (q.ads_eligible = 1 OR q.author_id != '${SEED_AUTHOR_ID}')`;

export async function getUserCreatedQuizzes(env: Env["Bindings"], userId: string, limit: number, publicView: boolean) {
  const visibility = publicView ? `AND ${PUBLIC_QUIZ_FILTER}` : "";
  const { results } = await getDb(env)
    .prepare(
      `SELECT q.id, q.slug, q.title, q.description, q.cover_url, COALESCE(q.game, q.type) AS type, q.status, q.likes_count, q.attempts_count, q.tags, q.created_at${publicView ? "" : ", q.ads_eligible, q.audience, (SELECT count(*) FROM friend_plays f WHERE f.quiz_id = q.id) AS friends, CASE q.status WHEN 'PUBLISHED' THEN q.content END AS content"}
       FROM quizzes q WHERE q.author_id = ? ${visibility} ORDER BY q.created_at DESC LIMIT ?`
    )
    .bind(userId, limit)
    .all<{ title: string; type: QuizType; status: string; tags: string; audience?: string | null; content?: string | null }>();
  const quizzes = results.map((quiz) => ({ ...quiz, tags: parseJson<string[]>(quiz.tags, []) }));
  if (publicView) return quizzes;

  return quizzes.map(({ content: stored, ...quiz }) => {
    if (quiz.audience) return { ...quiz, problems: [], suggests: null };
    const content = parseJson<StoredQuizContent>(stored, {});
    // The author cannot fix a question that the editor does not open.
    const problems = hasPointOptions(quiz.type, content) ? [] : publishProblems({ ...quiz, content });
    return { ...quiz, problems: problems.map(({ message }) => message), suggests: suggestedType({ ...quiz, content }, friendsOn(env)) };
  });
}

/** What the quizzes on a public profile add up to: all of them, where the list there is only the latest ones. */
export async function getPublicQuizTotals(env: Env["Bindings"], userId: string) {
  return (await getDb(env)
    .prepare(
      `SELECT count(*) AS quizzes, COALESCE(SUM(q.attempts_count), 0) AS plays, COALESCE(SUM(q.likes_count), 0) AS likes
       FROM quizzes q WHERE q.author_id = ? AND ${PUBLIC_QUIZ_FILTER}`
    )
    .bind(userId)
    .first<{ quizzes: number; plays: number; likes: number }>())!;
}

export async function getUserPlayedQuizzes(
  env: Env["Bindings"],
  userId: string,
  resultLimit: number,
  quizLimit: number,
  publicView: boolean
) {
  const db = getDb(env);
  const visibility = publicView ? `AND ${PUBLIC_QUIZ_FILTER} AND NOT ${KEEPS_NO_RESULT_SQL}` : "";
  const { results } = await db
    .prepare(
      `SELECT qr.quiz_id, qr.created_at, q.id as q_id, q.slug, q.title, q.description, q.cover_url, COALESCE(q.game, q.type) AS type, q.likes_count, q.attempts_count, q.tags
       FROM quiz_results qr JOIN quizzes q ON q.id = qr.quiz_id
       WHERE qr.user_id = ? ${visibility} ORDER BY qr.created_at DESC LIMIT ?`
    )
    .bind(userId, resultLimit)
    .all<{ quiz_id: string; q_id: string; slug: string; title: string; description: string | null; cover_url: string | null; type: string; likes_count: number; attempts_count: number; tags: string }>();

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
      tags: parseJson<string[]>(row.tags, []),
    });
    if (played.length >= quizLimit) break;
  }
  return played;
}
