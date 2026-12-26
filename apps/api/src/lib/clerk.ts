import { createClerkClient, type User } from "@clerk/backend";
import { handleFrom } from "@funsona/shared";
import type { ClerkIdentity } from "../db/client.js";
import type { Env } from "../index.js";
import { secret } from "./env.js";

export function clerkClient(env: Env["Bindings"]) {
  return createClerkClient({
    secretKey: secret(env, "CLERK_SECRET_KEY"),
    publishableKey: secret(env, "CLERK_PUBLISHABLE_KEY"),
  });
}

/** Runs a Clerk call about one user. Returns null when Clerk says that user does not exist. */
export async function ifUserExists<T>(call: Promise<T>): Promise<T | null> {
  try {
    return await call;
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }
}

/** What a profile takes from the Clerk user behind it. */
export function identityOf(user: User): ClerkIdentity {
  const primaryEmail = user.primaryEmailAddress ?? user.emailAddresses[0] ?? null;
  const email = primaryEmail?.emailAddress ?? null;
  // What the person chose at sign-up (RegisterForm). Who comes from Google chose nothing. The browser writes it, so it is only a wish:
  // ensureProfileExists() cleans it, and gives another when it is taken.
  const chosen = user.unsafeMetadata.handle;
  return {
    handleSeed: (typeof chosen === "string" && handleFrom(chosen)) || user.username || email?.split("@")[0] || `user_${user.id.slice(-8)}`,
    displayName: [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username || email?.split("@")[0] || "user",
    email,
    emailVerified: primaryEmail?.verification?.status === "verified",
    avatarUrl: user.imageUrl || null,
  };
}
