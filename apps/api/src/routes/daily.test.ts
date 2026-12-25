import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { DailyChallenge, PlayedDay } from "@funsona/shared";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

let ana: TestUser;
const at = (when: string) => void vi.setSystemTime(`${when}-03:00`);

/** An approved quiz of five questions, which is worth 25 XP. */
async function listed() {
  const quiz = await api.createQuiz(ana, { type: "PERSONALITY" });
  await api.env.DB.prepare("UPDATE quizzes SET ads_eligible = 1 WHERE id = ?").bind(quiz.id).run();
  return quiz;
}
async function today(as?: TestUser) {
  return ((await (await api.request("/api/daily", { as })).json()) as { data: DailyChallenge }).data;
}
interface Saved {
  xp_gained: number;
  day: PlayedDay;
  guest?: { xp: number; claim: string };
}
async function play(id: string, { as, days }: { as?: TestUser; days?: string } = {}) {
  const response = await api.request(`/api/quizzes/${id}/results`, { method: "POST", as, json: { result_type: "PERSONALITY_TALLY", result_value: "expresso", days } });
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: Saved }).data;
}
async function claim(as: TestUser, body: { claims: string[]; days?: string }) {
  const response = await api.request("/api/quizzes/results/claim", { method: "POST", as, json: body });
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: Saved }).data;
}
const xpOf = async (user: TestUser) => (await api.env.DB.prepare("SELECT xp FROM profiles WHERE id = ?").bind(user.id).first<{ xp: number }>())!.xp;

beforeEach(async () => {
  at("2026-12-21T10:00");
  ana = await api.createUser();
});

describe("the quiz of the day", () => {
  test("is the same for everybody until midnight in Brasília, and says how long is left", async () => {
    await Promise.all([listed(), listed(), listed()]);
    const first = await today();
    expect(first).toMatchObject({ day: "2026-12-21", left_ms: 14 * 36e5, mine: null, quiz: { questions: 5, xp: 50 } });
    at("2026-12-21T23:59");
    expect((await today(ana)).quiz.id).toBe(first.quiz.id);
    at("2026-12-22T00:00");
    expect(await today()).toMatchObject({ day: "2026-12-22", left_ms: 24 * 36e5 });
  });

  test("does not come back before every other one had its day", async () => {
    await Promise.all([listed(), listed(), listed()]);
    const ids = [];
    for (const day of [21, 22, 23, 24, 25, 26]) {
      at(`2026-12-${day}T12:00`);
      ids.push((await today()).quiz.id);
    }
    expect(new Set(ids.slice(0, 3)).size).toBe(3);
    expect(ids.slice(3)).toEqual(ids.slice(0, 3));
  });

  test("is never one that is out of the lists, reported, a poll or for friends", async () => {
    const [good, reported, poll, friends] = [await listed(), await listed(), await listed(), await listed()];
    await api.createQuiz(ana);
    await api.env.DB.batch([
      api.env.DB.prepare("INSERT INTO content_reports (id, target_type, target_id, reason) VALUES ('r', 'quiz', ?, 'spam')").bind(reported.id),
      api.env.DB.prepare("UPDATE quizzes SET game = 'DUEL' WHERE id = ?").bind(poll.id),
      api.env.DB.prepare("UPDATE quizzes SET audience = 'friends' WHERE id = ?").bind(friends.id),
    ]);
    for (const day of [21, 22, 23, 24]) {
      at(`2026-12-${day}T12:00`);
      expect((await today()).quiz.id).toBe(good.id);
    }
  });

  test("is not about the love life of who plays, and may be about loving a character", async () => {
    const [own, story] = [await listed(), await listed()];
    const tag = (id: string, tags: string[]) => api.env.DB.prepare("UPDATE quizzes SET tags = ? WHERE id = ?").bind(JSON.stringify(tags), id).run();
    await tag(own.id, ["personality", "love"]);
    await tag(story.id, ["personality", "movies", "love"]);
    for (const day of [21, 22, 23]) {
      at(`2026-12-${day}T12:00`);
      expect((await today()).quiz.id).toBe(story.id);
    }
  });

  test("a report does not take it down, and leaving the site does", async () => {
    await Promise.all([listed(), listed()]);
    const { quiz } = await today();
    await api.env.DB.prepare("INSERT INTO content_reports (id, target_type, target_id, reason) VALUES ('r', 'quiz', ?, 'spam')").bind(quiz.id).run();
    expect((await today()).quiz.id).toBe(quiz.id);
    await api.env.DB.prepare("UPDATE quizzes SET status = 'ARCHIVED' WHERE id = ?").bind(quiz.id).run();
    expect((await today()).quiz.id).not.toBe(quiz.id);
  });

  test("with no quiz that can be one, there is no challenge", async () => {
    expect((await api.request("/api/daily")).status).toBe(404);
  });
});

describe("playing it with an account", () => {
  test("doubles the XP once a day, whatever the browser says", async () => {
    const quiz = await listed();
    expect(await play(quiz.id, { as: ana })).toMatchObject({ xp_gained: 50, day: { grew: true, daily: { day: "2026-12-21", doubled: true }, streak: { days: 1 } } });
    expect(await play(quiz.id, { as: ana })).toMatchObject({ xp_gained: 0, day: { grew: false, daily: { doubled: false } } });
    expect(await today(ana)).toMatchObject({ mine: { done: true, streak: { days: 1 } } });
  });

  test("two plays at the same time earn it once", async () => {
    const quiz = await listed();
    await today();
    const plays = await Promise.all([play(quiz.id, { as: ana }), play(quiz.id, { as: ana })]);
    expect(plays.map(({ xp_gained }) => xp_gained).sort((a, b) => a - b)).toEqual([0, 50]);
  });

  test("pays who had played that quiz before, and a common quiz pays as always", async () => {
    const [one, other] = [await listed(), await listed()];
    const { quiz } = await today();
    const common = quiz.id === one.id ? other : one;
    expect(await play(common.id, { as: ana })).toMatchObject({ xp_gained: 25, day: { daily: null } });
    at("2026-12-22T10:00");
    expect((await today()).quiz.id).toBe(common.id);
    expect(await play(common.id, { as: ana })).toMatchObject({ xp_gained: 50, day: { streak: { days: 2 } } });
  });

  test("who started before midnight still has the hour after it", async () => {
    await Promise.all([listed(), listed()]);
    const { quiz } = await today();
    at("2026-12-22T00:40");
    expect(await play(quiz.id, { as: ana })).toMatchObject({ xp_gained: 50, day: { daily: { day: "2026-12-21" }, streak: { days: 1, last: "2026-12-21" } } });
    at("2026-12-22T01:10");
    expect(await play(quiz.id, { as: ana })).toMatchObject({ xp_gained: 0, day: { daily: null, streak: { days: 2 } } });
  });
});

describe("playing it with no account", () => {
  test("the streak goes in the browser, signed, and into the account later", async () => {
    await listed();
    let days: string | undefined;
    const claims: string[] = [];
    for (const day of [21, 22, 24]) {
      at(`2026-12-${day}T12:00`);
      const { quiz } = await today();
      const saved = await play(quiz.id, { days });
      expect(saved).toMatchObject({ xp_gained: 0, guest: { xp: 50 }, day: { daily: { doubled: true }, grew: true } });
      days = saved.day.token;
      claims.push(saved.guest!.claim);
    }
    // One quiz in the whole site: it was the challenge of the three days, and each day pays.
    const claimed = await claim(ana, { claims, days });
    expect(claimed).toMatchObject({ xp_gained: 150, day: { streak: { days: 3, run: "PPSP" }, daily: { day: "2026-12-24", doubled: true } } });
    expect(await xpOf(ana)).toBeGreaterThanOrEqual(150);
    expect(await today(ana)).toMatchObject({ mine: { done: true, streak: { days: 3 } } });
    // Handed in twice, it brings nothing more.
    expect(await claim(ana, { claims, days })).toMatchObject({ xp_gained: 0, day: { streak: { days: 3 } } });
  });

  test("the second play of the day is not worth the double", async () => {
    const quiz = await listed();
    const { day } = await play(quiz.id);
    expect(await play(quiz.id, { days: day.token })).toMatchObject({ guest: { xp: 25 }, day: { grew: false, daily: { doubled: false } } });
  });

  test("a streak that was changed starts over", async () => {
    const quiz = await listed();
    const { day } = await play(quiz.id);
    const forged = day.token!.replace('"days":1', '"days":99');
    expect(forged).not.toBe(day.token);
    at("2026-12-22T10:00");
    expect((await play(quiz.id, { days: forged })).day.streak.days).toBe(1);
  });

  test("the days of the device go on from the ones of the account", async () => {
    const quiz = await listed();
    await play(quiz.id, { as: ana });
    at("2026-12-22T10:00");
    const { day, guest } = await play(quiz.id);
    expect(await claim(ana, { claims: [guest!.claim], days: day.token })).toMatchObject({ day: { streak: { days: 2 } } });
  });
});
