import { beforeEach, describe, expect, test } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";
import { HANDLE } from "@funsona/shared";

const api = useTestApi();

let ana: TestUser;
let bia: TestUser;
/** Her address until now. */
const old = "ana_souza";

const change = (handle: unknown, as: TestUser | undefined = ana) => api.request("/api/users/me/handle", { method: "PUT", as, json: { handle } });
const handleOf = (user: TestUser) => api.env.DB.prepare("SELECT handle FROM profiles WHERE id = ?").bind(user.id).first<string>("handle");
const opens = async (handle: string) => (await api.request(`/api/profiles/${handle}`)).status;
const free = async (handle: string) => ((await (await api.request(`/api/profiles/${handle}/free`)).json()) as { data: { free: boolean } }).data.free;

beforeEach(async () => {
  ana = await api.createUser();
  bia = await api.createUser();
  await api.env.DB.prepare("UPDATE profiles SET handle = ? WHERE id = ?").bind(old, ana.id).run();
});

describe("changing the address of a profile", () => {
  test("the new one opens the profile, and the old one opens nothing and does not say where it went", async () => {
    const response = await change("Ana_Quiz");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: { handle: "ana_quiz" } });
    expect(await opens("ana_quiz")).toBe(200);

    const gone = await api.request(`/api/profiles/${old}`);
    expect(gone.status).toBe(404);
    expect(await gone.text()).not.toContain("ana_quiz");
  });

  test("her quizzes say the new one", async () => {
    const quiz = await api.createQuiz(ana);
    await change("ana_quiz");
    const { data } = (await (await api.request(`/api/quizzes/${quiz.slug}`)).json()) as { data: { author: { handle: string } } };
    expect(data.author.handle).toBe("ana_quiz");
  });

  test("nobody else takes an old one, and she can go back to it", async () => {
    await change("ana_quiz");
    expect(await free(old)).toBe(false);
    expect((await change(old, bia)).status).toBe(409);
    expect((await change(old)).status).toBe(200);
    expect(await opens(old)).toBe(200);
    expect(await opens("ana_quiz")).toBe(404);
  });

  test("the old ones go with the account", async () => {
    await change("ana_quiz");
    await api.env.DB.prepare("DELETE FROM profiles WHERE id = ?").bind(ana.id).run();
    expect(await free(old)).toBe(true);
  });

  test("one that has an owner, or is a page of the site, is refused, and says so", async () => {
    await change("bia_quiz", bia);
    for (const handle of ["bia_quiz", "BIA_quiz", "customize"]) {
      const refused = await change(handle);
      expect([handle, refused.status, ((await refused.json()) as { error: string }).error]).toEqual([handle, 409, HANDLE.taken]);
    }
    expect(await handleOf(ana)).toBe(old);
  });

  test("two people who want the same one at the same time: one gets it", async () => {
    const statuses = await Promise.all([ana, bia].map(async (user) => (await change("quiz_bom", user)).status));
    expect(statuses.sort()).toEqual([200, 409]);
  });

  test("one that is not an address is refused with the rule", async () => {
    for (const handle of ["abc", "1234", "ana quiz", "ana.quiz", "a___", "../me", "", null, 7]) {
      const refused = await change(handle);
      expect([handle, refused.status, ((await refused.json()) as { error: string }).error]).toEqual([handle, 400, HANDLE.rules]);
    }
  });

  test("without an account, nothing", async () => expect((await api.request("/api/users/me/handle", { method: "PUT", json: { handle: "ana_quiz" } })).status).toBe(401));

  test("five a day", async () => {
    for (let i = 0; i < 5; i++) expect((await change(`ana_quiz_${i}`)).status).toBe(200);
    expect((await change("ana_quiz_5")).status).toBe(429);
  });
});

test("an address that nobody has is free", async () => {
  expect(await free("ninguem_aqui")).toBe(true);
  expect(await free(old)).toBe(false);
  expect(await free("me")).toBe(false);
});
