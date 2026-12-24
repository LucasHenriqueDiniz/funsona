import { COSMETIC_SLOTS, COSMETICS } from "@funsona/shared";
import { beforeEach, expect, test } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();
let ana: TestUser;
beforeEach(async () => {
  ana = await api.createUser();
});

const wear = (outfit: unknown, as: TestUser | undefined = ana) => api.request("/api/users/me/outfit", { method: "PUT", as, json: outfit });
const premium = (on: boolean) => api.env.DB.prepare("UPDATE profiles SET is_premium = ? WHERE id = ?").bind(on ? 1 : 0, ana.id).run();
const seen = async () => {
  const handle = await api.env.DB.prepare("SELECT handle FROM profiles WHERE id = ?").bind(ana.id).first<string>("handle");
  return ((await (await api.request(`/api/profiles/${handle}`)).json()) as { data: { outfit: Record<string, string> | null } }).data.outfit;
};

test("what is everybody's can be worn from the start, in the person's colour", async () => {
  expect(await seen()).toBeNull();
  expect((await wear({ banner: "cor", comment: "cor", colour: "verde" })).status).toBe(200);
  expect(await seen()).toEqual({ banner: "cor", comment: "cor", colour: "verde" });
});

test("a new account has something to choose in every slot, without paying and without levelling up", async () => {
  for (const slot of COSMETIC_SLOTS) {
    const free = COSMETICS.filter((item) => item.slot === slot && item.unlock.by === "start");
    expect(free.length).toBeGreaterThanOrEqual(3);
    for (const { id } of free) expect((await wear({ [slot]: id })).status).toBe(200);
  }
});

test("an item that is not theirs is refused, and nothing changes", async () => {
  await wear({ banner: "noite" });
  expect((await wear({ banner: "aurora" })).status).toBe(403);
  expect((await wear({ banner: "poente" })).status).toBe(403);
  expect((await wear({ banner: "nao-existe" })).status).toBe(403);
  expect((await wear({ colour: "cinza" })).status).toBe(400);
  expect((await wear(null)).status).toBe(400);
  expect((await api.request("/api/users/me/outfit", { method: "PUT", json: {} })).status).toBe(401);
  expect(await seen()).toMatchObject({ banner: "noite" });
});

test("an achievement opens its item", async () => {
  await api.env.DB.prepare("INSERT INTO user_achievements (user_id, achievement_id) VALUES (?, 'ach_first_quiz')").bind(ana.id).run();
  expect((await wear({ banner: "poente" })).status).toBe(200);
});

test("what was done before achievements were given counts too, and is given once", async () => {
  // Two plays, a quiz made and 70 XP, with no achievement: their rewards are what is missing for the 100 XP.
  const quiz = await api.createQuiz(ana);
  await api.env.DB.batch([
    ...["r1", "r2"].map((id) =>
      api.env.DB.prepare("INSERT INTO quiz_results (id, quiz_id, user_id, result_type, result_value) VALUES (?, ?, ?, 'TRIVIA_SUM', '1/5')").bind(id, quiz.id, ana.id)
    ),
    api.env.DB.prepare("UPDATE profiles SET xp = 70 WHERE id = ?").bind(ana.id),
  ]);
  const mine = async () => {
    const { data } = (await (await api.request("/api/users/me/achievements", { as: ana })).json()) as { data: { slug: string; earned: boolean }[] };
    return data.filter(({ earned }) => earned).map(({ slug }) => slug).sort();
  };
  expect(await mine()).toEqual(["creator_first", "first_quiz", "xp_100"]);
  expect(await mine()).toHaveLength(3);
  // 70, and the rewards of the first quiz played (10) and of the first one made (20).
  expect(await api.env.DB.prepare("SELECT xp FROM profiles WHERE id = ?").bind(ana.id).first("xp")).toBe(100);
  expect((await wear({ banner: "mata" })).status).toBe(200);
});

test("when Premium ends its items stop showing, and come back with it", async () => {
  await premium(true);
  expect((await wear({ banner: "aurora", name: "ouro", comment: "cor" })).status).toBe(200);
  expect(await seen()).toMatchObject({ banner: "aurora" });
  await premium(false);
  const without = (await seen())!;
  expect(without.banner).toBeUndefined();
  expect(without.comment).toBe("cor");
  await premium(true);
  expect(await seen()).toMatchObject({ banner: "aurora" });
});

test("changing something else after Premium ends keeps what was Premium for later", async () => {
  await premium(true);
  await wear({ banner: "aurora", frame: "coroa" });
  await premium(false);
  expect((await wear({ colour: "rosa", comment: "cor" })).status).toBe(200);
  expect(await seen()).toEqual({ colour: "rosa", comment: "cor" });

  await premium(true);
  expect(await seen()).toEqual({ banner: "aurora", frame: "coroa", colour: "rosa", comment: "cor" });
});

test("only the owner sees how far they are from each achievement", async () => {
  type Listed = { data: { slug: string; current?: number }[] };
  const own = (await (await api.request("/api/users/me/achievements", { as: ana })).json()) as Listed;
  expect(own.data.find(({ slug }) => slug === "quizzes_10")).toMatchObject({ current: 0 });
  const others = (await (await api.request(`/api/users/${ana.id}/achievements`)).json()) as Listed;
  expect(others.data[0]).not.toHaveProperty("current");
});
