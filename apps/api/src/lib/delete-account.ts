import type { Env } from "../index.js";
import { deleteProfile, SEED_AUTHOR_ID, stripeCustomersOf } from "../db/client.js";
import { deleteAuthorImages } from "./quiz-images.js";
import { customerIdOf, getStripe, ifAtStripe, openSubscriptions } from "./subscriptions.js";

/** The seed account holds the editorial catalogue, and without an admin nobody moderates: neither is deleted. */
export function canDeleteAccount(profile: { id: string; is_admin: boolean }) {
  return profile.id !== SEED_AUTHOR_ID && !profile.is_admin;
}

/** The customers of someone who subscribed before this API kept them: the checkout has always written the profile's id
 *  on the subscription. Nothing here says that this person pays, so when Stripe does not answer they can still leave. */
async function customersOnlyAtStripe(env: Env["Bindings"], profileId: string): Promise<string[]> {
  try {
    const { data } = await getStripe(env).subscriptions.search({ query: `metadata['user_id']:'${profileId}'`, limit: 100 });
    return data.map(customerIdOf);
  } catch (err) {
    console.error("account deletion: could not look for old subscriptions", err instanceof Error ? err.message : err);
    return [];
  }
}

/** Stops every charge of a person. */
export async function cancelSubscriptions(env: Env["Bindings"], profileId: string) {
  const known = await stripeCustomersOf(env, profileId);
  const customers = known.length > 0 ? known : new Set(await customersOnlyAtStripe(env, profileId));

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
