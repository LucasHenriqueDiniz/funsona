import { beforeEach, expect, test } from "vitest";
import { Webhook } from "svix";
import { useTestApi, type TestUser } from "../../test/api.js";
import { fakeClerk } from "../../test/clerk.js";

const api = useTestApi();

let ana: TestUser;

beforeEach(async () => {
  fakeClerk.down = false;
  ana = await api.createUser();
});

/** A user as Clerk's notices carry it. */
const user = (id: string, email = "ana@example.com") => ({
  id,
  username: null,
  first_name: "Ana",
  last_name: "Souza",
  image_url: "https://img.clerk.com/ana",
  email_addresses: [{ id: "idn_1", email_address: email, verification: { status: "verified" } }],
  primary_email_address_id: "idn_1",
});

async function receive(type: string, data: Record<string, unknown>) {
  const body = JSON.stringify({ type, data });
  const [id, at] = [`msg_${crypto.randomUUID()}`, new Date()];
  const headers = {
    "svix-id": id,
    "svix-timestamp": String(Math.floor(at.getTime() / 1000)),
    "svix-signature": new Webhook(api.env.CLERK_WEBHOOK_SECRET).sign(id, at, body),
  };
  return (await api.request("/api/webhooks/clerk", { method: "POST", body, headers })).status;
}

const profile = (clerkId: string) =>
  api.env.DB.prepare("SELECT id, display_name, email, avatar_url FROM profiles WHERE clerk_user_id = ?").bind(clerkId).first();
const setName = (name: string) => api.request("/api/users/me", { method: "PATCH", as: ana, json: { display_name: name } });

test("user.updated brings the email and the photo, never the name", async () => {
  await setName("Apelido");
  expect(await receive("user.updated", user(ana.token, "nova@example.com"))).toBe(200);
  expect(await profile(ana.token)).toEqual({
    id: ana.id,
    display_name: "Apelido",
    email: "nova@example.com",
    avatar_url: "https://img.clerk.com/ana",
  });
});

test("a user.created that arrives after the profile exists changes nothing", async () => {
  await setName("Apelido");
  await receive("user.updated", user(ana.token, "nova@example.com"));
  expect(await receive("user.created", user(ana.token, "antiga@example.com"))).toBe(200);
  expect(await profile(ana.token)).toMatchObject({ display_name: "Apelido", email: "nova@example.com" });
});

test("a photo the person uploaded stays", async () => {
  await api.env.DB.prepare("UPDATE profiles SET avatar_url = 'mine', avatar_source = 'storage' WHERE id = ?").bind(ana.id).run();
  await receive("user.updated", user(ana.token));
  expect(await profile(ana.token)).toMatchObject({ avatar_url: "mine", email: "ana@example.com" });
});

test("a new user gets a profile with the name from Clerk, once", async () => {
  fakeClerk.users.add("user_new");
  expect(await receive("user.created", user("user_new"))).toBe(200);
  expect(await receive("user.created", user("user_new"))).toBe(200);
  expect(await profile("user_new")).toMatchObject({ id: "user_new", display_name: "Ana Souza", email: "ana@example.com" });
});

test("a new user takes over the profile that has their verified email, and its name", async () => {
  await api.env.DB.prepare("INSERT INTO profiles (id, handle, display_name, email) VALUES ('old-id', 'ana', 'Aninha', 'ANA@example.com')").run();
  fakeClerk.users.add("user_new");
  await receive("user.created", user("user_new"));
  expect(await profile("user_new")).toMatchObject({ id: "old-id", display_name: "Aninha", avatar_url: "https://img.clerk.com/ana" });
});

test("no notice that arrives after user.deleted brings the profile back", async () => {
  fakeClerk.users.delete(ana.token);
  expect(await receive("user.deleted", { id: ana.token, deleted: true })).toBe(200);
  expect(await receive("user.updated", user(ana.token))).toBe(200);
  expect(await receive("user.created", user(ana.token))).toBe(200);
  expect(await profile(ana.token)).toBeNull();
});

test("user.created fails when Clerk does not answer, so that the notice comes again", async () => {
  fakeClerk.users.add("user_new");
  fakeClerk.down = true;
  expect(await receive("user.created", user("user_new"))).toBe(500);
  expect(await profile("user_new")).toBeNull();
});
