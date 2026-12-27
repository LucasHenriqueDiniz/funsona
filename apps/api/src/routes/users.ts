import { Hono } from "hono";
import { z } from "zod";
import type { Env } from "../index.js";
import { authMiddleware, requireAuth, currentUserId, invalidateProfileCache } from "../middleware/auth.js";
import {
  getDb,
  getProfileById,
  updateProfile,
  changeHandle,
  getPublicQuizTotals,
  isFreeHandle,
  getUserAchievements,
  getUserCreatedQuizzes,
  getUserPlayedQuizzes,
  openPieces,
} from "../db/client.js";
import { saveOutfit } from "../db/player.js";
import { readStreak } from "../db/streak.js";
import { COLOUR_IDS, COSMETIC_SLOTS, dayInBrazil, HANDLE, HandleSchema, streakOn, wearable, type ColourId, type CosmeticSlot } from "@funsona/shared";
import { clerkClient, ifUserExists } from "../lib/clerk.js";
import { canDeleteAccount, cancelSubscriptions, deleteProfileAndFiles, uploadsPrefix } from "../lib/delete-account.js";
import { writeLimit } from "../lib/write-limit.js";

const usersApp = new Hono<Env>();

const UpdateProfileSchema = z.object({
  display_name: z.string().min(1).max(100).optional(),
  bio: z.string().max(500).nullable().optional(),
  avatar_url: z.string().url().nullable().optional(),
  banner_url: z.string().url().nullable().optional(),
});

const slotId = z.string().max(40).optional();
const OutfitSchema = z.object({
  ...(Object.fromEntries(COSMETIC_SLOTS.map((slot) => [slot, slotId])) as Record<CosmeticSlot, typeof slotId>),
  colour: z.enum(COLOUR_IDS as [ColourId, ...ColourId[]]).optional(),
});

const MEDIA_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

function getProfileMediaColumns(kind: "avatar" | "banner") {
  return kind === "avatar"
    ? { url: "avatar_url", path: "avatar_path", source: "avatar_source" }
    : { url: "banner_url", path: "banner_path", source: "banner_source" };
}

async function getStreak(env: Env["Bindings"], userId: string) {
  const streak = await readStreak(env, userId);
  return { current_streak: streakOn(streak, dayInBrazil(new Date())).days, longest_streak: streak.best, last_activity_date: streak.last };
}

usersApp.get("/me/streak", authMiddleware, requireAuth, async (c) => {
  return c.json({ success: true, data: await getStreak(c.env, currentUserId(c)) });
});

usersApp.get("/me/stats", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const db = getDb(c.env);
  const [profile, streak, resultsCount, createdCount] = await Promise.all([
    getProfileById(c.env, userId),
    getStreak(c.env, userId),
    db.prepare("SELECT count(*) as n FROM quiz_results WHERE user_id = ?").bind(userId).first<{ n: number }>(),
    db.prepare("SELECT count(*) as n FROM quizzes WHERE author_id = ? AND audience IS NULL").bind(userId).first<{ n: number }>(),
  ]);

  if (!profile) {
    return c.json({ success: false, error: "Profile not found" }, 500);
  }

  return c.json({
    success: true,
    data: {
      xp: profile.xp || 0,
      level: profile.level || 1,
      current_streak: streak.current_streak || 0,
      longest_streak: streak.longest_streak || 0,
      quizzes_played: resultsCount?.n || 0,
      quizzes_created: createdCount?.n || 0,
    },
  });
});

usersApp.get("/me/activity", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const [created, played] = await Promise.all([
    // All of them, not a sample: this list is where the author deletes a quiz.
    getUserCreatedQuizzes(c.env, userId, 500, false),
    getUserPlayedQuizzes(c.env, userId, 30, 6, false),
  ]);

  return c.json({
    success: true,
    data: { created_quizzes: created, played_quizzes: played },
  });
});

usersApp.patch("/me", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const body = await c.req.json().catch(() => null);
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ success: false, error: "Invalid input", details: parsed.error.format() }, 400);
  }

  const updates = Object.fromEntries(
    Object.entries(parsed.data).filter(([, value]) => value !== undefined)
  );

  if (Object.keys(updates).length === 0) {
    return c.json({ success: false, error: "No fields to update" }, 400);
  }

  const limited = await writeLimit(c, "edit");
  if (limited) return limited;

  const data = await updateProfile(c.env, userId, updates);
  return c.json({ success: true, data });
});

// The old address answers "not found" from here on: see migration 0015.
usersApp.put("/me/handle", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);
  const parsed = z.object({ handle: HandleSchema }).safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: HANDLE.rules }, 400);
  const { handle } = parsed.data;
  if (!(await isFreeHandle(c.env, handle, userId))) return c.json({ success: false, error: HANDLE.taken }, 409);
  const limited = await writeLimit(c, "handle");
  if (limited) return limited;
  if (!(await changeHandle(c.env, userId, handle))) return c.json({ success: false, error: HANDLE.taken }, 409);
  return c.json({ success: true, data: { handle } });
});

/** Deletes the account for good. The order is what matters: the charge stops first, so nobody pays for an account
 *  they no longer have, and the login goes before the data, so it cannot create the profile again. */
usersApp.delete("/me", authMiddleware, requireAuth, async (c) => {
  const auth = c.get("authState");
  if (auth?.state !== "signed-in") throw new Error("requireAuth let through a request without a user");

  const profile = await getProfileById(c.env, auth.profileId);
  if (!profile) return c.json({ success: false, error: "Profile not found" }, 404);
  if (!canDeleteAccount(profile)) {
    return c.json({ success: false, error: "Contas de administrador não podem ser excluídas por aqui." }, 403);
  }
  // Throws on an id that is not one, while nothing is deleted yet.
  uploadsPrefix(profile.id);

  const steps: [string, () => Promise<unknown>][] = [
    [
      "Não deu para cancelar sua assinatura, então nada foi excluído. Tente de novo em alguns minutos.",
      () => cancelSubscriptions(c.env, profile.id),
    ],
    [
      "Não deu para excluir sua conta agora. Tente de novo em alguns minutos.",
      () => ifUserExists(clerkClient(c.env).users.deleteUser(auth.clerkUserId)),
    ],
    [
      "Seu login foi excluído, mas parte dos seus dados ainda não. Tente de novo agora ou escreva para support@funsona.com.",
      () => deleteProfileAndFiles(c.env, profile.id),
    ],
  ];
  for (const [failure, run] of steps) {
    try {
      await run();
    } catch (err) {
      console.error("account deletion stopped:", failure, err instanceof Error ? err.message : err);
      return c.json({ success: false, error: failure }, 502);
    }
  }

  // Only a cache: it expires in an hour, and Clerk no longer accepts this user.
  await invalidateProfileCache(c.env, auth.clerkUserId).catch(() => null);
  return c.json({ success: true });
});

usersApp.post("/me/media", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const body = await c.req.parseBody();
  const kindRaw = body.kind;
  const fileRaw = body.file;

  const kind = typeof kindRaw === "string" ? kindRaw : "";
  if (kind !== "avatar" && kind !== "banner") {
    return c.json({ success: false, error: "Invalid media kind" }, 400);
  }

  if (!(fileRaw instanceof File)) {
    return c.json({ success: false, error: "Missing file" }, 400);
  }

  if (!MEDIA_TYPES.has(fileRaw.type)) {
    return c.json({ success: false, error: "Unsupported media type" }, 400);
  }

  if (fileRaw.size > MAX_MEDIA_BYTES) {
    return c.json({ success: false, error: "File too large" }, 400);
  }

  const limited = await writeLimit(c, "image");
  if (limited) return limited;

  const ext = (() => {
    const byType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/avif": "avif",
    };
    return byType[fileRaw.type] || "jpg";
  })();

  const objectPath = `${userId}/${kind}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const fileBuffer = await fileRaw.arrayBuffer();

  const { url: urlColumn, path: pathColumn, source: sourceColumn } = getProfileMediaColumns(kind);

  const profile = await getProfileById(c.env, userId);
  if (!profile) {
    return c.json({ success: false, error: "Profile not found" }, 500);
  }

  const previousPath = (profile as Record<string, unknown>)[pathColumn] as string | null;

  await c.env.PROFILE_MEDIA.put(objectPath, fileBuffer, {
    httpMetadata: { contentType: fileRaw.type, cacheControl: "public, max-age=3600" },
  });

  const publicUrl = `${new URL(c.req.url).origin}/media/profile-media/${objectPath}`;

  try {
    await updateProfile(c.env, userId, {
      [urlColumn]: publicUrl,
      [pathColumn]: objectPath,
      [sourceColumn]: "storage",
    });
  } catch (err) {
    await c.env.PROFILE_MEDIA.delete(objectPath).catch(() => null);
    return c.json({ success: false, error: err instanceof Error ? err.message : "Update failed" }, 500);
  }

  if (previousPath && previousPath !== objectPath) {
    await c.env.PROFILE_MEDIA.delete(previousPath).catch((err) => {
      console.error("profile media cleanup failed", { userId, kind, previousPath, error: String(err) });
    });
  }

  return c.json({ success: true, data: { publicUrl, path: objectPath, kind } });
});

// Get current user achievements
usersApp.get("/me/achievements", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);

  const data = await getUserAchievements(c.env, userId, true);
  return c.json({ success: true, data });
});

// What the person has already opened by playing. Whatever was due and was not opened yet opens here.
usersApp.get("/me/pieces", authMiddleware, requireAuth, async (c) => c.json({ success: true, data: await openPieces(c.env, currentUserId(c)) }));

// What to wear in the slots that were sent. An item the person may not wear is refused, so nothing is kept that others would see.
usersApp.put("/me/outfit", authMiddleware, requireAuth, async (c) => {
  const userId = currentUserId(c);
  const parsed = OutfitSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);

  const [profile, { opened }] = await Promise.all([getProfileById(c.env, userId), openPieces(c.env, userId)]);
  const chosen = parsed.data;
  const outfit = wearable(chosen, { is_premium: Boolean(profile?.is_premium), opened });
  if (COSMETIC_SLOTS.some((slot) => chosen[slot] && outfit[slot] !== chosen[slot])) return c.json({ success: false, error: "Você ainda não tem essa peça." }, 403);

  const limited = await writeLimit(c, "outfit");
  if (limited) return limited;

  return c.json({ success: true, data: await saveOutfit(c.env, userId, chosen) });
});

// Get achievements for any user by ID (public)
usersApp.get("/:id/achievements", async (c) => {
  const userId = c.req.param("id");
  const data = await getUserAchievements(c.env, userId);
  return c.json({ success: true, data });
});

usersApp.get("/:id/activity", async (c) => {
  const userId = c.req.param("id");

  const [created, played, totals] = await Promise.all([
    getUserCreatedQuizzes(c.env, userId, 6, true),
    getUserPlayedQuizzes(c.env, userId, 30, 6, true),
    getPublicQuizTotals(c.env, userId),
  ]);

  return c.json({
    success: true,
    data: { created_quizzes: created, played_quizzes: played, totals },
  });
});

export { usersApp };
