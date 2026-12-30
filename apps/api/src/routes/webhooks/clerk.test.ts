import { beforeEach, expect, test } from "vitest";
import { Webhook } from "svix";
import { SECRETS, useTestApi, type TestUser } from "../../test/api.js";
import { fakeClerk } from "../../test/clerk.js";

const api = useTestApi();

let ana: TestUser;

beforeEach(async () => {
  fakeClerk.down = false;
  ana = await api.createUser();
});

/** A notice from Clerk about a user. */
async function receive(type: string, id: string) {
  const body = JSON.stringify({ type, data: { id } });
  const [messageId, at] = [`msg_${crypto.randomUUID()}`, new Date()];
  const headers = {
    "svix-id": messageId,
    "svix-timestamp": String(Math.floor(at.getTime() / 1000)),
    "svix-signature": new Webhook(SECRETS.CLERK_WEBHOOK_SECRET).sign(messageId, at, body),
  };
  return (await api.request("/api/webhooks/clerk", { method: "POST", body, headers })).status;
}

const profile = (clerkId: string) =>
  api.env.DB.prepare("SELECT id, display_name, email, avatar_url FROM profiles WHERE clerk_user_id = ?").bind(clerkId).first();
const setName = (name: string) => api.request("/api/users/me", { method: "PATCH", as: ana, json: { display_name: name } });

test("user.updated brings the email and the photo, never the name", async () => {
  await setName("Apelido");
  fakeClerk.add(ana.token, "nova@example.com");
  expect(await receive("user.updated", ana.token)).toBe(200);
  expect(await profile(ana.token)).toEqual({
    id: ana.id,
    display_name: "Apelido",
    email: "nova@example.com",
    avatar_url: "https://img.clerk.com/ana",
  });
});

test("a user.created that arrives after the profile exists keeps the name", async () => {
  await setName("Apelido");
  fakeClerk.add(ana.token, "nova@example.com");
  expect(await receive("user.created", ana.token)).toBe(200);
  expect(await profile(ana.token)).toMatchObject({ display_name: "Apelido", email: "nova@example.com" });
});

test("a photo the person uploaded stays", async () => {
  await api.env.DB.prepare("UPDATE profiles SET avatar_url = 'mine', avatar_source = 'storage' WHERE id = ?").bind(ana.id).run();
  await receive("user.updated", ana.token);
  expect(await profile(ana.token)).toMatchObject({ avatar_url: "mine", email: "ana@example.com" });
});

const handleOf = (clerkId: string) => api.env.DB.prepare("SELECT handle FROM profiles WHERE clerk_user_id = ?").bind(clerkId).first<string>("handle");

test("the address chosen at sign-up is the one of the profile, and who chose none gets one that says nothing", async () => {
  fakeClerk.add("user_email", "bia@example.com", "Bia_Quiz");
  fakeClerk.add("user_google", "caio@example.com");
  await receive("user.created", "user_email");
  await receive("user.created", "user_google");
  expect(await handleOf("user_email")).toBe("bia_quiz");
  expect(await handleOf("user_google")).toMatch(/^fun_[0-9a-f]{8}$/);
});

test("nothing of the email is in what others see of a new account, not even when Clerk has no name", async () => {
  fakeClerk.add("user_google", "caio.prado77@example.com", undefined, { firstName: null, lastName: null });
  await receive("user.created", "user_google");
  const handle = (await handleOf("user_google"))!;
  const shown = await (await api.request(`/api/profiles/${handle}`)).text();
  expect(JSON.parse(shown).data).toMatchObject({ handle, display_name: handle });
  expect(shown).not.toMatch(/caio|prado|example/i);
});

test("a chosen address that is taken, or that is a page of the site, gets something added", async () => {
  fakeClerk.add("user_first", "um@example.com", "bia_quiz");
  fakeClerk.add("user_second", "dois@example.com", "bia_quiz");
  fakeClerk.add("user_page", "tres@example.com", "customize");
  for (const id of ["user_first", "user_second", "user_page"]) await receive("user.created", id);
  expect(await handleOf("user_second")).toMatch(/^bia_quiz_\w+$/);
  expect(await handleOf("user_page")).toMatch(/^customize_\w+$/);
});

test("what the browser wrote as an address is only a wish", async () => {
  fakeClerk.add("user_odd", "eva@example.com", "../<b>É eu</b>");
  fakeClerk.add("user_empty", "ivo@example.com", "___");
  await receive("user.created", "user_odd");
  await receive("user.created", "user_empty");
  expect(await handleOf("user_odd")).toBe("b_e_eu_b");
  expect(await handleOf("user_empty")).toMatch(/^fun_[0-9a-f]{8}$/);
});

test("a new user gets a profile with the name from Clerk, once", async () => {
  fakeClerk.add("user_new");
  expect(await receive("user.created", "user_new")).toBe(200);
  expect(await receive("user.created", "user_new")).toBe(200);
  expect(await profile("user_new")).toMatchObject({ id: "user_new", display_name: "Ana Souza", email: "ana@example.com" });
});

test("a new user takes over the profile that has their verified email, and its name", async () => {
  await api.env.DB.prepare("INSERT INTO profiles (id, handle, display_name, email) VALUES ('old-id', 'ana', 'Aninha', 'ANA@example.com')").run();
  fakeClerk.add("user_new");
  await receive("user.created", "user_new");
  expect(await profile("user_new")).toMatchObject({ id: "old-id", display_name: "Aninha", avatar_url: "https://img.clerk.com/ana" });
});

test("no notice that arrives after user.deleted brings the profile back", async () => {
  fakeClerk.users.delete(ana.token);
  expect(await receive("user.deleted", ana.token)).toBe(200);
  expect(await receive("user.updated", ana.token)).toBe(200);
  expect(await receive("user.created", ana.token)).toBe(200);
  expect(await profile(ana.token)).toBeNull();
});

test("user.created fails when Clerk does not answer, so that the notice comes again", async () => {
  fakeClerk.add("user_new");
  fakeClerk.down = true;
  expect(await receive("user.created", "user_new")).toBe(500);
  expect(await profile("user_new")).toBeNull();
});
