import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

let ana: TestUser;
let quiz: { id: string };

beforeEach(async () => {
  ana = await api.createUser();
  quiz = await api.createQuiz(ana);
});

/** `when` is Brasília time. */
async function playAt(when: string) {
  vi.setSystemTime(`${when}-03:00`);
  const response = await api.request(`/api/quizzes/${quiz.id}/results`, {
    method: "POST",
    as: ana,
    json: { result_type: "TRIVIA_SUM", result_value: "5/5" },
  });
  expect(response.status).toBe(201);
}

async function get<T>(path: string) {
  return ((await (await api.request(path, { as: ana })).json()) as { data: T }).data;
}

const stats = () => get<{ current_streak: number; longest_streak: number }>("/api/users/me/stats");

describe("days in a row", () => {
  test("one play a day keeps the streak, before or after 21h", async () => {
    const streaks = [];
    for (const when of ["2026-12-21T20:00", "2026-12-22T22:00", "2026-12-23T20:00", "2026-12-24T22:00"]) {
      await playAt(when);
      streaks.push((await stats()).current_streak);
    }
    expect(streaks).toEqual([1, 2, 3, 4]);

    const achievements = await get<{ slug: string; earned: boolean }[]>("/api/users/me/achievements");
    expect(achievements.find((a) => a.slug === "streak_3")).toMatchObject({ earned: true });
    expect(achievements.find((a) => a.slug === "streak_7")).toMatchObject({ earned: false });
  });

  test("two plays on the same Brazilian day count once", async () => {
    await playAt("2026-12-21T20:00");
    await playAt("2026-12-21T22:00");
    expect(await stats()).toMatchObject({ current_streak: 1 });
  });

  test("the shield holds one missed day, and the second one ends the streak and keeps the record", async () => {
    await playAt("2026-12-21T20:00");
    await playAt("2026-12-22T20:00");

    vi.setSystemTime("2026-12-24T23:00-03:00");
    expect(await stats()).toMatchObject({ current_streak: 2, longest_streak: 2 });

    vi.setSystemTime("2026-12-25T00:30-03:00");
    expect(await stats()).toMatchObject({ current_streak: 0, longest_streak: 2 });
    expect(await get("/api/users/me/streak")).toMatchObject({ current_streak: 0, longest_streak: 2 });

    await playAt("2026-12-25T01:00");
    expect(await stats()).toMatchObject({ current_streak: 1, longest_streak: 2 });
  });

  test("a play on the day after the missed one goes on from there", async () => {
    await playAt("2026-12-21T20:00");
    await playAt("2026-12-23T20:00");
    expect(await stats()).toMatchObject({ current_streak: 2 });
    // The shield of this week is spent.
    vi.setSystemTime("2026-12-25T10:00-03:00");
    expect(await stats()).toMatchObject({ current_streak: 0 });
  });

  // Rows written when the day was still UTC's: a play at 22h was filed under the next day.
  test("a last day one ahead does not break the streak", async () => {
    await api.env.DB.prepare(
      "INSERT INTO user_streaks (user_id, current_streak, longest_streak, last_activity_date) VALUES (?, 5, 5, '2026-12-22')"
    )
      .bind(ana.id)
      .run();
    await playAt("2026-12-21T23:00");
    expect(await stats()).toMatchObject({ current_streak: 5 });
    await playAt("2026-12-23T10:00");
    expect(await stats()).toMatchObject({ current_streak: 6 });
  });
});

describe("rankings", () => {
  const xp = async (window: string) => {
    const [first] = await get<Record<string, number>[]>(`/api/leaderboard?window=${window}`);
    const me = await get<{ xp: number } | null>(`/api/leaderboard/me?window=${window}`);
    expect(me?.xp ?? 0).toBe(first?.[`xp_${window}`] ?? 0);
    return me?.xp ?? 0;
  };

  test("the week turns at midnight on Monday in Brasília", async () => {
    await playAt("2026-12-19T12:00");
    vi.setSystemTime("2026-12-20T23:00-03:00");
    expect(await xp("weekly")).toBeGreaterThan(0);
    vi.setSystemTime("2026-12-21T00:00-03:00");
    expect(await xp("weekly")).toBe(0);
  });

  test("the month turns at midnight on the 1st in Brasília", async () => {
    await playAt("2026-12-19T12:00");
    vi.setSystemTime("2026-12-31T22:00-03:00");
    expect(await xp("monthly")).toBeGreaterThan(0);
    vi.setSystemTime("2027-01-01T00:00-03:00");
    expect(await xp("monthly")).toBe(0);
  });

  test("someone whose plays earned nothing this week is not in it", async () => {
    await playAt("2026-12-19T12:00");
    await playAt("2026-12-21T12:00");
    expect(await get("/api/leaderboard?window=weekly")).toEqual([]);
    expect(await get("/api/leaderboard/me?window=weekly")).toBeNull();
    expect(await xp("monthly")).toBeGreaterThan(0);
  });
});
