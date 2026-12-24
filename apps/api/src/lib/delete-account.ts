import type { Env } from "../index.js";
import { SEED_AUTHOR_ID } from "@funsona/shared";
import { deleteProfile, stripeCustomersOf } from "../db/client.js";
import { deleteAuthorImages } from "./quiz-images.js";
import { customersOf, getStripe, ifAtStripe, openSubscriptions } from "./subscriptions.js";

/** The seed account holds the editorial catalogue, and without an admin nobody moderates: neither is deleted. */
export function canDeleteAccount(profile: { id: string; is_admin: boolean }) {
  return profile.id !== SEED_AUTHOR_ID && !profile.is_admin;
}

/** Stops every charge of a person. */
export async function cancelSubscriptions(env: Env["Bindings"], profileId: string) {
  let customers: Set<string>;
  try {
    customers = await customersOf(env, getStripe(env), profileId);
  } catch (err) {
    if ((await stripeCustomersOf(env, profileId)).length > 0) throw err;
    // Nothing here says that this person pays, so they can leave while Stripe does not answer.
    console.error("account deletion: could not look for old subscriptions", err instanceof Error ? err.message : err);
    return;
  }

  for (const customer of customers) {
    const stripe = getStripe(env);
    // A checkout left open in another tab could still be paid, for an account that is gone.
    const open = await ifAtStripe(stripe.checkout.sessions.list({ customer, status: "open", limit: 100 }));
    for (const session of open?.data ?? []) await stripe.checkout.sessions.expire(session.id);
    for (const subscription of await openSubscriptions(stripe, customer)) await ifAtStripe(stripe.subscriptions.cancel(subscription.id));
  }
}

const PROFILE_ID = /^(user_[A-Za-z0-9]+|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;

/** Where a person's uploads are, in both buckets. Anything that is not a person's id throws: an empty one would
 *  name the whole bucket. */
export function uploadsPrefix(profileId: string) {
  if (!PROFILE_ID.test(profileId) || profileId === SEED_AUTHOR_ID) throw new Error("Not the id of a profile that can be deleted");
  return `${profileId}/`;
}

async function deleteFolder(bucket: R2Bucket, prefix: string) {
  let cursor: string | undefined;
  do {
    // A page has at most 1000 objects, which is also the most that one delete takes.
    const page = await bucket.list({ prefix, cursor });
    if (page.objects.length > 0) await bucket.delete(page.objects.map((object) => object.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

/** Deletes a profile, what hangs from it in the database, and its files. Files first, as when a quiz is deleted:
 *  if a bucket fails, the profile is still there to say what is left, and running this again finishes it. */
export async function deleteProfileAndFiles(env: Env["Bindings"], profileId: string) {
  const prefix = uploadsPrefix(profileId);
  await deleteAuthorImages(env, profileId);
  await deleteFolder(env.QUIZ_IMAGES, prefix);
  await deleteFolder(env.PROFILE_MEDIA, prefix);
  await deleteProfile(env, profileId);
}
