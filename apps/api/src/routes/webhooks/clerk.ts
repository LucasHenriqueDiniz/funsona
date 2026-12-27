import { Hono } from "hono";
import { Webhook } from "svix";
import type { Env } from "../../index.js";
import {
  updateProfileFromClerk,
  findProfileIdByClerkUserId,
  getProfileById,
  resolveProfileIdForClerkUser,
} from "../../db/client.js";
import { invalidateProfileCache } from "../../middleware/auth.js";
import { clerkClient, identityOf, ifUserExists } from "../../lib/clerk.js";
import { canDeleteAccount, cancelSubscriptions, deleteProfileAndFiles } from "../../lib/delete-account.js";
import { secret } from "../../lib/env.js";

const clerkWebhookApp = new Hono<Env>();

type ClerkUserEvent = { type: string; data: { id: string } };

clerkWebhookApp.post("/", async (c) => {
  const payload = await c.req.raw.text();
  const headers = {
    "svix-id": c.req.header("svix-id") ?? "",
    "svix-timestamp": c.req.header("svix-timestamp") ?? "",
    "svix-signature": c.req.header("svix-signature") ?? "",
  };

  let event: ClerkUserEvent;
  try {
    const wh = new Webhook(secret(c.env, "CLERK_WEBHOOK_SECRET"));
    event = wh.verify(payload, headers) as ClerkUserEvent;
  } catch (err) {
    console.error("Clerk webhook signature verification failed", err);
    return c.json({ success: false, error: "Invalid signature" }, 400);
  }

  if (event.type === "user.created" || event.type === "user.updated") {
    // Notices arrive late, twice and out of order, so this one only says whom to ask Clerk about. After user.deleted
    // there is nobody to ask about, and the profile does not come back.
    const user = await ifUserExists(clerkClient(c.env).users.getUser(event.data.id));
    if (user) {
      const identity = identityOf(user);
      const profileId =
        event.type === "user.created"
          ? // Claims the profile a returning Supabase-era user already has, instead of giving them a second, empty one
            // keyed by the Clerk id.
            await resolveProfileIdForClerkUser(c.env, user.id, identity)
          : // Never creates a profile: authMiddleware does, on the first visit.
            await findProfileIdByClerkUserId(c.env, user.id);
      if (profileId) await updateProfileFromClerk(c.env, profileId, identity);
    }
  } else if (event.type === "user.deleted") {
    // DELETE /api/users/me already did all of this, unless it stopped halfway or the user was deleted at Clerk.
    // A profile's id is not the Clerk id for users carried over from Supabase.
    const profileId = (await findProfileIdByClerkUserId(c.env, event.data.id)) ?? event.data.id;
    const profile = await getProfileById(c.env, profileId);
    if (profile && canDeleteAccount(profile)) {
      await cancelSubscriptions(c.env, profile.id);
      await deleteProfileAndFiles(c.env, profile.id);
    } else if (profile) {
      console.error("clerk webhook: kept the profile of an admin whose Clerk user was deleted");
    }
    // authMiddleware caches the Clerk id -> profile id mapping in KV for an
    // hour; without this a deleted user keeps resolving until it expires.
    await invalidateProfileCache(c.env, event.data.id);
  }

  return c.json({ success: true });
});

export { clerkWebhookApp };
