import { createClerkClient } from "@clerk/backend";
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
