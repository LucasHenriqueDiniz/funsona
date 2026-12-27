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
  id?: string;
  xp_gained: number;
  day: PlayedDay;
  guest?: { xp: number; claim: string };
}
/** What a browser sends with a play that it may have to send again, or late. */
interface Sent {
  play_id?: string;
  start?: string;
  waited_ms?: number;
}
async function play(id: string, { as, ...sent }: { as?: TestUser; days?: string } & Sent = {}) {
  const response = await api.request(`/api/quizzes/${id}/results`, { method: "POST", as, json: { result_type: "PERSONALITY_TALLY", result_value: "expresso", ...sent } });
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: Saved }).data;
}
async function claim(as: TestUser, body: { claims: string[]; days?: string }) {
  const response = await api.request("/api/quizzes/results/claim", { method: "POST", as, json: body });
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: Saved }).data;
}
async function begin(id: string) {
  const play_id = crypto.randomUUID() as string;
  const { data } = (await (await api.request(`/api/quizzes/${id}/start?play=${play_id}`)).json()) as { data: { start: string } };
  return { play_id, start: data.start };
}
const numbersOf = async (id: string) =>
  (await api.env.DB.prepare("SELECT attempts_count AS attempts, completions_count AS completions, (SELECT n FROM quiz_counts WHERE quiz_id = quizzes.id AND kind = 'reached' AND key = 'end') AS ends FROM quizzes WHERE id = ?")
    .bind(id)
    .first())!;
const xpOf = async (user: TestUser) => (await api.env.DB.prepare("SELECT xp FROM profiles WHERE id = ?").bind(user.id).first<{ xp: number }>())!.xp;

beforeEach(async () => {
  at("2026-12-21T10:00");
  ana = await api.createUser();
});

describe("the quiz of the day", () => {
  test("is in Portuguese", async () => {
    const [english, portuguese] = [await listed(), await listed()];
    await api.env.DB.prepare("UPDATE quizzes SET language = 'en' WHERE id = ?").bind(english.id).run();
    for (const day of ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24"]) {
      at(`${day}T10:00`);
      expect([day, (await today()).quiz.id]).toEqual([day, portuguese.id]);
    }
    await api.env.DB.prepare("UPDATE quizzes SET language = 'en'").run();
    expect((await api.request("/api/daily")).status).toBe(404);
  });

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

const MINUTE = 60e3;
const HOUR = 60 * MINUTE;

describe("a play sent again", () => {
  test("with an account, is one play, with one XP and one place in the numbers", async () => {
    const quiz = await listed();
    const sent = await begin(quiz.id);
    const first = await play(quiz.id, { as: ana, ...sent });
    const xp = await xpOf(ana);
    const numbers = await numbersOf(quiz.id);
    expect(numbers).toEqual({ attempts: 1, completions: 1, ends: 1 });

    const second = await play(quiz.id, { as: ana, ...sent });
    // The answer is the one of the first time, which did not reach the browser.
    expect(second).toMatchObject({ id: first.id, xp_gained: 50, day: { grew: true, daily: { day: "2026-12-21", doubled: true }, streak: { days: 1 } } });
    expect(await xpOf(ana)).toBe(xp);
    expect(await numbersOf(quiz.id)).toEqual(numbers);
    expect(await api.env.DB.prepare("SELECT xp_all_time FROM leaderboard WHERE user_id = ?").bind(ana.id).first()).toEqual({ xp_all_time: 50 });
  });

  test("twice at the same time, is one play", async () => {
    const quiz = await listed();
    await today();
    const sent = await begin(quiz.id);
    const plays = await Promise.all([1, 2, 3].map(() => play(quiz.id, { as: ana, ...sent })));
    expect(new Set(plays.map(({ id }) => id)).size).toBe(1);
    expect(plays.map(({ xp_gained }) => xp_gained)).toEqual([50, 50, 50]);
    expect(await numbersOf(quiz.id)).toEqual({ attempts: 1, completions: 1, ends: 1 });
    expect(await api.env.DB.prepare("SELECT xp_all_time FROM leaderboard WHERE user_id = ?").bind(ana.id).first()).toEqual({ xp_all_time: 50 });
  });

  test("on another day, does not count that day", async () => {
    const quiz = await listed();
    const { play_id } = await begin(quiz.id);
    await play(quiz.id, { as: ana, play_id });
    at("2026-12-22T10:00");
    expect(await play(quiz.id, { as: ana, play_id })).toMatchObject({ xp_gained: 50, day: { streak: { days: 1, last: "2026-12-21" }, daily: { day: "2026-12-21" } } });
    expect(await today(ana)).toMatchObject({ mine: { done: false, streak: { days: 1 } } });
  });

  test("puts the day in the streak when the first time stopped before that", async () => {
    const quiz = await listed();
    const sent = await begin(quiz.id);
    await play(quiz.id, { as: ana, ...sent });
    await api.env.DB.prepare("DELETE FROM user_streaks").run();
    expect(await play(quiz.id, { as: ana, ...sent })).toMatchObject({ day: { streak: { days: 1, last: "2026-12-21" } } });
  });

  test("with no account, is one play, before and after the sign-up", async () => {
    const quiz = await listed();
    const sent = await begin(quiz.id);
    const [first, second] = [await play(quiz.id, sent), await play(quiz.id, sent)];
    expect(second).toMatchObject({ guest: { xp: 50 }, day: { streak: { days: 1 }, daily: { doubled: true } } });
    expect(await numbersOf(quiz.id)).toEqual({ attempts: 1, completions: 0, ends: 1 });

    // Both answers arrived in the end: there are two tickets of the same play.
    const claims = [first.guest!.claim, second.guest!.claim];
    expect(await claim(ana, { claims, days: second.day.token })).toMatchObject({ xp_gained: 50, day: { streak: { days: 1 } } });
    expect(await claim(ana, { claims })).toMatchObject({ xp_gained: 0 });
    expect(await numbersOf(quiz.id)).toEqual({ attempts: 1, completions: 1, ends: 1 });
  });

  test("with no account, on another day, is of the day when it first arrived", async () => {
    const quiz = await listed();
    const { play_id } = await begin(quiz.id);
    await play(quiz.id, { play_id });
    at("2026-12-22T10:00");
    expect(await play(quiz.id, { play_id })).toMatchObject({ day: { streak: { last: "2026-12-21" }, daily: { day: "2026-12-21", doubled: true } } });
  });

  test("the code of one person does not touch the play of another", async () => {
    const quiz = await listed();
    const bia = await api.createUser();
    const sent = await begin(quiz.id);
    await play(quiz.id, { as: ana, ...sent });
    expect(await play(quiz.id, { as: bia, ...sent })).toMatchObject({ xp_gained: 50, day: { streak: { days: 1 } } });
  });

  test("a browser from before the codes saves each play", async () => {
    const quiz = await listed();
    await play(quiz.id, { as: ana });
    await play(quiz.id, { as: ana });
    await play(quiz.id);
    await play(quiz.id);
    expect(await numbersOf(quiz.id)).toEqual({ attempts: 4, completions: 2, ends: 4 });
  });
});

describe("a play that waited for a connection", () => {
  /** Played on the 21st, and sent at 9h on the 22nd. */
  async function waited() {
    await Promise.all([listed(), listed(), listed()]);
    const { quiz } = await today();
    at("2026-12-21T21:00");
    const sent = await begin(quiz.id);
    at("2026-12-22T09:00");
    return { id: quiz.id, ...sent, waited_ms: 12 * HOUR - 4 * MINUTE };
  }

  test("counts on the day that it was played, with its double, and today is still to be played", async () => {
    const { id, ...sent } = await waited();
    at("2026-12-20T12:00");
    await play((await listed()).id, { as: ana });
    at("2026-12-22T09:00");
    expect(await play(id, { as: ana, ...sent })).toMatchObject({ xp_gained: 50, day: { today: "2026-12-22", daily: { day: "2026-12-21", doubled: true }, streak: { days: 2, last: "2026-12-21" } } });
    expect(await today(ana)).toMatchObject({ day: "2026-12-22", mine: { done: false, streak: { days: 2 } } });
  });

  test("counts the same way with no account, and goes into the account later", async () => {
    const { id, ...sent } = await waited();
    const saved = await play(id, sent);
    expect(saved).toMatchObject({ guest: { xp: 50 }, day: { daily: { day: "2026-12-21", doubled: true }, streak: { days: 1, last: "2026-12-21" } } });
    expect(await claim(ana, { claims: [saved.guest!.claim], days: saved.day.token })).toMatchObject({ xp_gained: 50, day: { streak: { days: 1, last: "2026-12-21" } } });
  });

  test("gives back the shield that had held its day", async () => {
    const quiz = await listed();
    at("2026-12-22T10:00");
    await play(quiz.id, { as: ana });
    at("2026-12-23T21:00");
    const sent = await begin(quiz.id);
    at("2026-12-24T10:00");
    expect((await play(quiz.id, { as: ana })).day.streak).toMatchObject({ days: 2, run: "PSP" });
    expect((await play(quiz.id, { as: ana, ...sent, waited_ms: 13 * HOUR })).day.streak).toMatchObject({ days: 3, last: "2026-12-24", run: "PPP" });
  });

  test("counts on the day that it is sent when we did not see it start", async () => {
    const { id, play_id, start, waited_ms } = await waited();
    const other = await begin(id);
    const sentToday = { day: { daily: null, streak: { days: 1, last: "2026-12-22" } } };
    // Nothing signed, the start of another play, of another quiz, and one that was changed.
    const quiz = await listed();
    const [elsewhere, people] = [await begin(quiz.id), await Promise.all(Array.from({ length: 4 }, () => api.createUser()))];
    expect(await play(id, { as: people[0], play_id, waited_ms })).toMatchObject(sentToday);
    expect(await play(id, { as: people[1], play_id: other.play_id, start, waited_ms })).toMatchObject(sentToday);
    expect(await play(id, { as: people[2], ...elsewhere, waited_ms: MINUTE })).toMatchObject(sentToday);
    expect(await play(id, { as: people[3], play_id, start: start.replace(/\d+\]$/, (at) => `${parseInt(at) - 1}]`), waited_ms })).toMatchObject(sentToday);
  });

  test("cannot go to a day before it started, nor a long time after", async () => {
    const { id, ...sent } = await waited();
    const [bia, caio] = [await api.createUser(), await api.createUser()];
    const lastDay = async (as: TestUser, waited_ms: number) => (await play(id, { as, ...sent, waited_ms })).day.streak.last;
    expect(await lastDay(ana, 40 * HOUR)).toBe("2026-12-22");
    expect(await lastDay(bia, 9.5 * HOUR)).toBe("2026-12-22");
    expect(await lastDay(caio, 10.5 * HOUR)).toBe("2026-12-21");
  });

  test("after a week, counts on the day that it is sent", async () => {
    const { id, ...sent } = await waited();
    at("2026-12-28T20:00");
    expect((await play(id, { as: ana, ...sent, waited_ms: 7 * 24 * HOUR - HOUR })).day.streak.last).toBe("2026-12-21");
    const bia = await api.createUser();
    at("2026-12-28T21:30");
    expect((await play(id, { as: bia, ...sent, waited_ms: 7 * 24 * HOUR })).day.streak.last).toBe("2026-12-28");
  });

  test("the start of a play needs the code of one", async () => {
    expect((await api.request("/api/quizzes/x/start")).status).toBe(400);
    expect((await api.request("/api/quizzes/x/start?play=1")).status).toBe(400);
  });
});
