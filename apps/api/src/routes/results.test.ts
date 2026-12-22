import { beforeEach, describe, expect, test } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let ana: TestUser;
let quiz: { id: string };

beforeEach(async () => {
  ana = await api.createUser();
  quiz = await api.createQuiz(ana);
});

function play(quizId: string, as?: TestUser, score = "5/5") {
  return api.request(`/api/quizzes/${quizId}/results`, {
    method: "POST",
    as,
    json: { result_type: "TRIVIA_SUM", result_value: score },
  });
}

async function xpOf(response: Response) {
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: { xp_gained: number } | null }).data?.xp_gained;
}

const row = <T>(sql: string, ...params: string[]) => api.env.DB.prepare(sql).bind(...params).first<T>();
const profileXp = async () => (await row<{ xp: number }>("SELECT xp FROM profiles WHERE id = ?", ana.id))!.xp;
const rankingXp = async () => (await row<{ xp: number }>("SELECT xp_all_time AS xp FROM leaderboard WHERE user_id = ?", ana.id))!.xp;
const counters = () => row("SELECT attempts_count, completions_count FROM quizzes WHERE id = ?", quiz.id);
const savedXp = async () =>
  (await api.env.DB.prepare("SELECT xp_gained FROM quiz_results WHERE quiz_id = ?").bind(quiz.id).all<{ xp_gained: number }>()).results
    .map((r) => r.xp_gained)
    .sort((a, b) => a - b);

describe("XP of a play", () => {
  test("only the first play of a quiz earns it", async () => {
    expect(await xpOf(await play(quiz.id, ana, "2/5"))).toBe(30);
    const xp = await profileXp();

    expect(await xpOf(await play(quiz.id, ana, "5/5"))).toBe(0);
    expect(await savedXp()).toEqual([0, 30]);
    expect(await counters()).toEqual({ attempts_count: 2, completions_count: 2 });
    expect(await profileXp()).toBe(xp);
    expect(await rankingXp()).toBe(30);
  });

  test("another quiz, or another person, earns it again", async () => {
    await play(quiz.id, ana);
    const other = await api.createQuiz(ana);
    expect(await xpOf(await play(other.id, ana))).toBe(60);
    expect(await xpOf(await play(quiz.id, await api.createUser()))).toBe(60);
  });

  test("first plays at the same time earn it once", async () => {
    // Someone who already played today, with too little XP for the 100 XP achievement, so the streak and the
    // achievements are not being created at the same time too.
    const earlier = await api.createQuiz(ana);
    await play(earlier.id, ana, "0/5");
    const [profile, ranking] = [await profileXp(), await rankingXp()];

    const xp = await Promise.all(Array.from({ length: 3 }, async () => xpOf(await play(quiz.id, ana, "0/5"))));

    expect(xp.sort((a, b) => a! - b!)).toEqual([0, 0, 10]);
    expect(await savedXp()).toEqual([0, 0, 10]);
    expect(await profileXp()).toBe(profile + 10);
    expect(await rankingXp()).toBe(ranking + 10);
  });

  test("a visitor's play counts and earns nothing", async () => {
    expect(await xpOf(await play(quiz.id))).toBeUndefined();
    expect(await counters()).toEqual({ attempts_count: 1, completions_count: 0 });
  });
});
