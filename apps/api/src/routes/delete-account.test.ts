import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Webhook } from "svix";
import { SECRETS, useTestApi, type TestUser } from "../test/api.js";
import { fakeClerk } from "../test/clerk.js";
import { fakeStripe } from "../test/stripe.js";
import { SEED_AUTHOR_ID } from "@funsona/shared";
import { uploadsPrefix } from "../lib/delete-account.js";

const api = useTestApi();

let stripe: ReturnType<typeof fakeStripe>;
let ana: TestUser;
let bia: TestUser;

beforeEach(async () => {
  fakeClerk.down = false;
  stripe = fakeStripe();
  vi.stubGlobal("fetch", stripe.fetch.bind(stripe));
  ana = await api.createUser();
  bia = await api.createUser();
});

afterEach(() => vi.unstubAllGlobals());

const remove = (as?: TestUser) => api.request("/api/users/me", { method: "DELETE", as });

async function userDeleted(clerkId: string) {
  const body = JSON.stringify({ type: "user.deleted", data: { id: clerkId, deleted: true } });
  const [id, at] = [`msg_${crypto.randomUUID()}`, new Date()];
  const headers = {
    "svix-id": id,
    "svix-timestamp": String(Math.floor(at.getTime() / 1000)),
    "svix-signature": new Webhook(SECRETS.CLERK_WEBHOOK_SECRET).sign(id, at, body),
  };
  return (await api.request("/api/webhooks/clerk", { method: "POST", body, headers })).status;
}

const count = async (sql: string, ...values: unknown[]) =>
  (await api.env.DB.prepare(`SELECT count(*) AS n FROM ${sql}`).bind(...values).first<{ n: number }>())?.n;
const hasProfile = async (user: TestUser) => (await count("profiles WHERE id = ?", user.id)) === 1;
const isStored = async (bucket: "QUIZ_IMAGES" | "PROFILE_MEDIA", path: string) => (await api.env[bucket].head(path)) !== null;

/** Subscriptions of `user` that are charging, one per customer. */
async function subscribe(user: TestUser, ...customers: string[]) {
  for (const customer of customers) {
    stripe.subscriptions.push({ id: `sub_${customer}`, customer, status: "active", metadata: { user_id: user.id } });
    await api.env.DB.prepare(
      "INSERT INTO subscriptions (id, customer_id, profile_id, status, created_at, synced_at) VALUES (?, ?, ?, 'active', '', '')"
    )
      .bind(`sub_${customer}`, customer, user.id)
      .run();
  }
}

test("the account goes with its content, and what belongs to other people stays", async () => {
  const mine = await api.createQuiz(ana);
  const theirs = await api.createQuiz(bia);
  const play = { result_type: "TRIVIA_SUM", result_value: "3/5" };
  for (const [user, quiz] of [[ana, theirs], [bia, mine]] as const) {
    await api.request(`/api/quizzes/${quiz.id}/like`, { method: "POST", as: user });
    await api.request(`/api/quizzes/${quiz.slug}/comments`, { method: "POST", as: user, json: { content: "Adorei" } });
    await api.request(`/api/quizzes/${quiz.id}/results`, { method: "POST", as: user, json: play });
    await api.request(`/api/quizzes/${quiz.id}/report`, { method: "POST", as: user, json: {} });
  }
  await api.request(`/api/quizzes/${theirs.id}/like`, { method: "POST", as: bia });
  expect(await count("quizzes WHERE id = ? AND likes_count = 2", theirs.id)).toBe(1);
  expect(await count("quiz_results WHERE user_id = ?", ana.id)).toBe(1);

  expect((await remove(ana)).status).toBe(200);

  expect(await hasProfile(ana)).toBe(false);
  expect(fakeClerk.users.has(ana.token)).toBe(false);
  expect((await api.request(`/api/quizzes/${mine.slug}`)).status).toBe(404);
  expect(await count("quiz_comments")).toBe(0);
  expect(await count("quiz_results WHERE quiz_id = ?", mine.id)).toBe(0);
  expect(await count("content_reports WHERE target_id = ? AND resolved_at IS NULL", mine.id)).toBe(0);

  expect((await api.request(`/api/quizzes/${theirs.slug}`)).status).toBe(200);
  expect(await count("quizzes WHERE id = ? AND likes_count = 1 AND attempts_count = 1", theirs.id)).toBe(1);
  expect(await count("quiz_results WHERE quiz_id = ? AND user_id IS NULL", theirs.id)).toBe(1);
  expect(await count("content_reports WHERE target_id = ? AND resolved_at IS NULL", theirs.id)).toBe(1);
  expect(stripe.writes).toEqual([]);
});

test("the reports about the answers to a comment close with it, and forget who reported", async () => {
  const quiz = await api.createQuiz(bia);
  const say = async (as: TestUser, json: object) =>
    ((await (await api.request(`/api/quizzes/${quiz.slug}/comments`, { method: "POST", as, json })).json()) as { data: { id: string } }).data.id;
  const comment = await say(ana, { content: "Adorei" });
  const answer = await say(bia, { content: "Eu também", parent_id: comment });
  for (const id of [comment, answer]) {
    await api.request(`/api/quizzes/${quiz.slug}/comments/${id}/report`, { method: "POST", json: {}, headers: { "CF-Connecting-IP": "1.1.1.1" } });
  }
  expect(await count("content_reports WHERE visitor_key IS NOT NULL")).toBe(2);
  expect((await remove(ana)).status).toBe(200);
  expect(await count("content_reports WHERE resolved_action = 'deleted' AND visitor_key IS NULL")).toBe(2);
});

test("every file of the person leaves both buckets, and nobody else's does", async () => {
  const { id } = await api.createQuiz(ana);
  const oldCover = `${id}/cover.png`;
  await api.env.DB.prepare("UPDATE quizzes SET cover_url = ? WHERE id = ?").bind(`https://api.funsona.com/media/quiz-images/${oldCover}`, id).run();
  const mine = [
    ["QUIZ_IMAGES", `${ana.id}/never-used.png`],
    ["QUIZ_IMAGES", oldCover],
    ["PROFILE_MEDIA", `${ana.id}/avatar/a.png`],
    ["PROFILE_MEDIA", `${ana.id}/banner/b.png`],
  ] as const;
  const others = [
    ["QUIZ_IMAGES", `${bia.id}/a.png`],
    ["QUIZ_IMAGES", "editorial/some-quiz/a.png"],
    ["PROFILE_MEDIA", `${bia.id}/avatar/a.png`],
    ["PROFILE_MEDIA", `${ana.id}0/avatar/a.png`],
  ] as const;
  for (const [bucket, path] of [...mine, ...others]) await api.env[bucket].put(path, "picture");

  await remove(ana);
  for (const [bucket, path] of mine) expect(await isStored(bucket, path), path).toBe(false);
  for (const [bucket, path] of others) expect(await isStored(bucket, path), path).toBe(true);
});

test("more files than one page of the bucket", async () => {
  const bucket = api.env.QUIZ_IMAGES;
  for (let i = 0; i < 5; i++) await bucket.put(`${ana.id}/${i}.png`, "x");
  api.env.QUIZ_IMAGES = {
    list: (options?: R2ListOptions) => bucket.list({ ...options, limit: 2 }),
    delete: (keys: string[]) => bucket.delete(keys),
  } as unknown as R2Bucket;
  try {
    expect((await remove(ana)).status).toBe(200);
  } finally {
    api.env.QUIZ_IMAGES = bucket;
  }
  expect((await bucket.list({ prefix: `${ana.id}/` })).objects).toHaveLength(0);
});

test.each(["", " ", "/", ".", "user_", "user_a/b", "editorial", "00000000", SEED_AUTHOR_ID])("%j is not an id to list files by", (id) => {
  expect(() => uploadsPrefix(id)).toThrow();
});

test("a profile whose id names a folder that is not theirs is left whole", async () => {
  await api.env.DB.prepare("INSERT INTO profiles (id, clerk_user_id, handle, display_name) VALUES ('editorial', 'user_odd', 'odd', 'Odd')").run();
  fakeClerk.add("user_odd");
  await api.env.QUIZ_IMAGES.put("editorial/some-quiz/a.png", "picture");
  const odd = { id: "editorial", token: "user_odd" };
  expect((await remove(odd)).status).toBe(500);
  expect(fakeClerk.users.has(odd.token)).toBe(true);
  expect(await userDeleted(odd.token)).toBe(500);
  expect(await hasProfile(odd)).toBe(true);
  expect(await isStored("QUIZ_IMAGES", "editorial/some-quiz/a.png")).toBe(true);
});

test("every subscription is cancelled, and a checkout left open is closed", async () => {
  await subscribe(ana, "cus_1", "cus_2");
  await subscribe(bia, "cus_3");
  stripe.sessions.push({ id: "cs_1", customer: "cus_1", status: "open", url: "" });
  expect((await remove(ana)).status).toBe(200);
  expect(stripe.subscriptions.map((s) => s.status)).toEqual(["canceled", "canceled", "active"]);
  expect(stripe.sessions[0].status).toBe("expired");
  expect(await count("subscriptions")).toBe(1);
});

test("a subscription that only Stripe knows about is cancelled too", async () => {
  stripe.subscriptions.push({ id: "sub_old", customer: "cus_old", status: "active", metadata: { user_id: ana.id } });
  await api.env.DB.prepare("UPDATE profiles SET stripe_customer_id = 'cus_new' WHERE id = ?").bind(ana.id).run();
  await subscribe(bia, "cus_3");
  expect((await remove(ana)).status).toBe(200);
  expect(stripe.subscriptions.map((s) => s.status)).toEqual(["canceled", "active"]);
});

test("someone with no sign of a subscription can leave while Stripe is down", async () => {
  stripe.down = true;
  expect((await remove(ana)).status).toBe(200);
  expect(await hasProfile(ana)).toBe(false);
});

test("a customer deleted at Stripe does not keep the account from being deleted", async () => {
  await subscribe(ana, "cus_1", "cus_2");
  stripe.deletedCustomers.add("cus_1");
  expect((await remove(ana)).status).toBe(200);
  expect(stripe.subscriptions[1].status).toBe("canceled");
});

test("nothing is deleted when the subscription cannot be cancelled", async () => {
  await subscribe(ana, "cus_1");
  await api.env.PROFILE_MEDIA.put(`${ana.id}/avatar/a.png`, "picture");
  stripe.down = true;
  const response = await remove(ana);
  expect(response.status).toBe(502);
  expect(await response.text()).toContain("nada foi excluído");
  expect(fakeClerk.users.has(ana.token)).toBe(true);
  expect(await hasProfile(ana)).toBe(true);
  expect(await isStored("PROFILE_MEDIA", `${ana.id}/avatar/a.png`)).toBe(true);
});

test("the data stays when Clerk does not delete the login", async () => {
  fakeClerk.down = true;
  expect((await remove(ana)).status).toBe(502);
  expect(await hasProfile(ana)).toBe(true);
});

test("when it stops after the login is gone, trying again or the notice from Clerk finishes it", async () => {
  const bucket = api.env.PROFILE_MEDIA;
  const broken = { list: () => Promise.reject(new Error("R2 is down")) } as unknown as R2Bucket;
  for (const [user, finish] of [
    [ana, async () => (await remove(ana)).status],
    [bia, () => userDeleted(bia.token)],
  ] as const) {
    await bucket.put(`${user.id}/avatar/a.png`, "picture");
    api.env.PROFILE_MEDIA = broken;
    try {
      expect((await remove(user)).status).toBe(502);
      expect(fakeClerk.users.has(user.token)).toBe(false);
      expect(await hasProfile(user)).toBe(true);
    } finally {
      api.env.PROFILE_MEDIA = bucket;
    }
    expect(await finish()).toBe(200);
    expect(await hasProfile(user)).toBe(false);
    expect(await isStored("PROFILE_MEDIA", `${user.id}/avatar/a.png`)).toBe(false);
  }
});

test("a user deleted at Clerk takes everything too, and the notice may come again", async () => {
  await subscribe(ana, "cus_1");
  await api.env.QUIZ_IMAGES.put(`${ana.id}/a.png`, "picture");
  expect(await userDeleted(ana.token)).toBe(200);
  expect(await hasProfile(ana)).toBe(false);
  expect(stripe.subscriptions[0].status).toBe("canceled");
  expect(await isStored("QUIZ_IMAGES", `${ana.id}/a.png`)).toBe(false);
  expect(await userDeleted(ana.token)).toBe(200);
  expect(await hasProfile(bia)).toBe(true);
});

test("neither an admin nor the seed account can be deleted, and without the role the account can again", async () => {
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(ana.id).run();
  await api.env.DB.prepare("UPDATE profiles SET id = ? WHERE id = ?").bind(SEED_AUTHOR_ID, bia.id).run();
  bia.id = SEED_AUTHOR_ID;
  for (const user of [ana, bia]) {
    expect((await remove(user)).status).toBe(403);
    expect(fakeClerk.users.has(user.token)).toBe(true);
    expect(await userDeleted(user.token)).toBe(200);
    expect(await hasProfile(user)).toBe(true);
  }
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 0 WHERE id = ?").bind(ana.id).run();
  expect((await remove(ana)).status).toBe(200);
  expect(await hasProfile(ana)).toBe(false);
});

test("the session of a deleted account is nobody's", async () => {
  expect((await remove(ana)).status).toBe(200);
  expect((await remove(ana)).status).toBe(401);
  expect(await hasProfile(ana)).toBe(false);
});

test("only who is signed in deletes an account", async () => {
  expect((await remove()).status).toBe(401);
  expect(await hasProfile(ana)).toBe(true);
});
