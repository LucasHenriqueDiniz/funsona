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
import { clerkClient, ifUserExists } from "../../lib/clerk.js";
import { canDeleteAccount, cancelSubscriptions, deleteProfileAndFiles } from "../../lib/delete-account.js";
import { secret } from "../../lib/env.js";

const clerkWebhookApp = new Hono<Env>();

type ClerkUserEvent = {
  type: string;
  data: {
    id: string;
    username: string | null;
    first_name: string | null;
    last_name: string | null;
    image_url: string | null;
    // `verification.status` gates claiming a pre-existing profile by email, so
    // an unverified address can never be used to take over another account.
    email_addresses: Array<{
      id: string;
      email_address: string;
      verification?: { status?: string } | null;
    }>;
    primary_email_address_id: string | null;
  };
};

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
    const user = event.data;
    const emailRecord = user.email_addresses.find((e) => e.id === user.primary_email_address_id)
      ?? user.email_addresses[0]
      ?? null;
    const primaryEmail = emailRecord?.email_address ?? null;

    let profileId = await findProfileIdByClerkUserId(c.env, user.id);
    if (event.type === "user.created") {
      // Notices arrive late or twice. For a profile that exists, this one is old news. After user.deleted it would
      // bring the profile back, so Clerk has the last word on who exists.
      const isNew = !profileId && (await ifUserExists(clerkClient(c.env).users.getUser(user.id)));
      // Claims the profile a returning Supabase-era user already has, instead of giving them a second, empty one
      // keyed by the Clerk id.
      profileId = isNew
        ? await resolveProfileIdForClerkUser(c.env, user.id, {
            handleSeed: user.username || primaryEmail?.split("@")[0] || `user_${user.id.slice(-8)}`,
            displayName: [user.first_name, user.last_name].filter(Boolean).join(" ") || user.username || primaryEmail?.split("@")[0] || "user",
            email: primaryEmail,
            emailVerified: emailRecord?.verification?.status === "verified",
            avatarUrl: user.image_url || null,
          })
        : null;
    }

    // A user.updated never creates a profile: authMiddleware does, on the first visit.
    if (profileId) await updateProfileFromClerk(c.env, profileId, { email: primaryEmail, avatarUrl: user.image_url || null });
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
