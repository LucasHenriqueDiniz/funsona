import { COSMETIC_SLOTS, COSMETICS, DEFAULT_OUTFIT, pieceOf, type OpenedPieces } from "@funsona/shared";
import { beforeEach, expect, inject, test } from "vitest";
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

const pieces = async () => ((await (await api.request("/api/users/me/pieces", { as: ana })).json()) as { data: OpenedPieces }).data;
/** Finishes a quiz that nobody played yet, and answers what the page of the result gets. */
async function play(quizId?: string) {
  const id = quizId ?? (await api.createQuiz(await api.createUser())).id;
  const res = await api.request(`/api/quizzes/${id}/results`, { method: "POST", as: ana, json: { result_type: "TRIVIA_SUM", result_value: "0/5" } });
  return { id, ...((await res.json()) as { data: { pieces: { fresh: string[]; next: { piece: string; have: number; need: number } | null } } }).data.pieces };
}
/** As if they had already done it. */
const open = (...keys: string[]) => api.env.DB.batch(keys.map((key) => api.env.DB.prepare("INSERT INTO opened_pieces (user_id, piece) VALUES (?, ?)").bind(ana.id, key)));

test("a new account has the basic piece of each slot and its colour, and nothing else", async () => {
  expect(await seen()).toBeNull();
  for (const slot of COSMETIC_SLOTS) {
    const free = COSMETICS.filter((item) => item.slot === slot);
    expect(free.filter(({ unlock }) => unlock.by === "start").map(({ id }) => id)).toEqual([DEFAULT_OUTFIT[slot]]);
    // There is always something to play for without paying.
    expect(free.filter(({ unlock }) => unlock.by !== "premium").length).toBeGreaterThanOrEqual(4);
    for (const item of free.filter(({ unlock }) => unlock.by !== "start")) expect((await wear({ [slot]: item.id })).status).toBe(403);
  }
  expect((await wear({ ...DEFAULT_OUTFIT, colour: "verde" })).status).toBe(200);
  expect(await seen()).toMatchObject({ colour: "verde" });
  expect((await pieces()).opened).toEqual([]);
});

test("the quizzes open one piece at a time: a frame, a banner, and then further and further apart", () => {
  const ladder = COSMETICS.flatMap(({ slot, unlock }) => (unlock.by === "goal" && unlock.of === "quiz_count" ? [{ slot, need: unlock.need }] : [])).sort((a, b) => a.need - b.need);
  expect(ladder.slice(0, 2)).toEqual([{ slot: "frame", need: 1 }, { slot: "banner", need: 2 }]);
  const gaps = ladder.slice(1).map(({ need }, i) => need - ladder[i].need);
  expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
  expect(Math.min(...gaps)).toBeGreaterThan(0);
});

test("a play says what it opened and what comes next, and the same quiz again opens nothing", async () => {
  const first = await play();
  expect(first).toMatchObject({ fresh: ["frame:aro"], next: { piece: "banner:poente", have: 1, need: 2 } });
  expect((await wear({ frame: "aro" })).status).toBe(200);
  expect((await wear({ banner: "poente" })).status).toBe(403);
  expect(await play(first.id)).toMatchObject({ fresh: [], next: { have: 1 } });
  expect(await play()).toMatchObject({ fresh: ["banner:poente"] });
  // Nobody is told twice.
  const now = await pieces();
  expect(now).toMatchObject({ fresh: [], counts: { quiz_count: 2 } });
  expect(now.opened.sort()).toEqual(["banner:poente", "frame:aro"]);
});

test("plays from before the pieces existed open theirs on the first visit", async () => {
  for (const n of [1, 2, 3]) {
    const quiz = await api.createQuiz(await api.createUser());
    await api.env.DB.prepare("INSERT INTO quiz_results (id, quiz_id, user_id, result_type, result_value) VALUES (?, ?, ?, 'TRIVIA_SUM', '1/5')").bind(`r${n}`, quiz.id, ana.id).run();
  }
  expect((await pieces()).fresh.sort()).toEqual(["banner:poente", "frame:aro", "name:cor"]);
  expect((await pieces()).fresh).toEqual([]);
});

test("a piece stays open when what opened it is gone", async () => {
  const { id } = await play();
  await api.env.DB.prepare("DELETE FROM quiz_results WHERE quiz_id = ?").bind(id).run();
  expect(await pieces()).toMatchObject({ opened: ["frame:aro"], counts: { quiz_count: 0 } });
  expect((await wear({ frame: "aro" })).status).toBe(200);
});

test("who wore a piece, or had earned it with an achievement, still has it on the day the ladder arrives", async () => {
  await api.env.DB.batch([
    api.env.DB.prepare("UPDATE profiles SET outfit = ? WHERE id = ?").bind(JSON.stringify({ colour: "azul", banner: "noite", frame: "costura" }), ana.id),
    ...["ach_streak_7", "ach_xp_500", "ach_xp_1000"].map((id) => api.env.DB.prepare("INSERT INTO user_achievements (user_id, achievement_id, earned_at) VALUES (?, ?, '2026-12-01')").bind(ana.id, id)),
  ]);
  const inserts = inject("migrations").filter((sql) => sql.includes("INTO opened_pieces"));
  expect(inserts).toHaveLength(2);
  await api.env.DB.batch(inserts.map((sql) => api.env.DB.prepare(sql)));
  const { opened } = await pieces();
  expect(opened.sort()).toEqual(["banner:brasa", "banner:gibi", "banner:noite", "frame:costura", "name:coral"]);
  expect(opened.map(pieceOf)).not.toContain(undefined);
});

test("an item that is not theirs is refused, and nothing changes", async () => {
  await open("banner:noite");
  await wear({ banner: "noite" });
  expect((await wear({ banner: "aurora" })).status).toBe(403);
  expect((await wear({ banner: "poente" })).status).toBe(403);
  expect((await wear({ banner: "nao-existe" })).status).toBe(403);
  expect((await wear({ colour: "cinza" })).status).toBe(400);
  expect((await wear(null)).status).toBe(400);
  expect((await api.request("/api/users/me/outfit", { method: "PUT", json: {} })).status).toBe(401);
  expect((await api.request("/api/users/me/pieces")).status).toBe(401);
  expect(await seen()).toMatchObject({ banner: "noite" });
});

test("achievements that were due before they were given are given once, with their XP", async () => {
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
});

test("when Premium ends its items stop showing, and come back with it", async () => {
  await premium(true);
  await open("comment:cor");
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
  await open("comment:cor");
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
