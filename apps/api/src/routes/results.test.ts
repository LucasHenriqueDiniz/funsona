import { calculateLevel, keepsNoResult, showsAds } from "@funsona/shared";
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

test("a quiz that does not exist or is not published takes no result and counts no play", async () => {
  expect((await play("nao-existe", ana)).status).toBe(404);
  for (const status of ["DRAFT", "ARCHIVED"]) {
    await api.env.DB.prepare("UPDATE quizzes SET status = ? WHERE id = ?").bind(status, quiz.id).run();
    for (const who of [ana, undefined]) expect((await play(quiz.id, who)).status).toBe(404);
  }
  expect(await counters()).toEqual({ attempts_count: 0, completions_count: 0 });
  expect(await savedXp()).toEqual([]);
});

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

  test("someone's very first plays can arrive together, on two quizzes", async () => {
    const other = await api.createQuiz(ana);
    const bia = await api.createUser();

    const xp = await Promise.all([quiz.id, other.id].map(async (id) => xpOf(await play(id, bia, "0/5"))));

    expect(xp).toEqual([10, 10]);
    expect(await row("SELECT xp_all_time AS xp FROM leaderboard WHERE user_id = ?", bia.id)).toEqual({ xp: 20 });
    const { rewards } = (await row<{ rewards: number }>(
      "SELECT COALESCE(SUM(a.xp_reward), 0) AS rewards FROM user_achievements ua JOIN achievements a ON a.id = ua.achievement_id WHERE ua.user_id = ?",
      bia.id
    ))!;
    expect(rewards).toBeGreaterThan(0);
    const profile = (await row<{ xp: number; level: number }>("SELECT xp, level FROM profiles WHERE id = ?", bia.id))!;
    expect(profile).toEqual({ xp: 20 + rewards, level: calculateLevel(20 + rewards) });
  });

  test("a play that fails halfway is not saved, so the next one still earns the XP", async () => {
    await api.env.DB.exec("ALTER TABLE leaderboard RENAME TO leaderboard_away");
    try {
      expect((await play(quiz.id, ana)).status).toBe(500);
    } finally {
      await api.env.DB.exec("ALTER TABLE leaderboard_away RENAME TO leaderboard");
    }
    expect(await savedXp()).toEqual([]);
    expect(await xpOf(await play(quiz.id, ana))).toBe(60);
  });

  test("a visitor's play counts and earns nothing", async () => {
    expect(await xpOf(await play(quiz.id))).toBe(0);
    expect(await counters()).toEqual({ attempts_count: 1, completions_count: 0 });
  });
});

describe("a quiz that keeps no result", () => {
  let secret: { id: string; slug: string };
  beforeEach(async () => {
    secret = await api.createQuiz(ana, { type: "PERSONALITY" });
    await api.env.DB.prepare("UPDATE quizzes SET ads_eligible = 1, settings = ? WHERE id = ?").bind(JSON.stringify({ private_result: true }), secret.id).run();
  });
  const answer = (quizId: string, as?: TestUser) =>
    api.request(`/api/quizzes/${quizId}/results`, { method: "POST", as, json: { result_type: "PERSONALITY_TALLY", result_value: "expresso" } });
  const kept = async (quizId: string) => {
    const read = async (sql: string) => (await api.env.DB.prepare(sql).bind(quizId).all()).results;
    return { rows: await read("SELECT result_value, xp_gained FROM quiz_results WHERE quiz_id = ?"), counts: await read("SELECT kind, key, n FROM quiz_counts WHERE quiz_id = ? ORDER BY kind") };
  };

  test("the play counts and earns XP, and nobody can tell which result it was", async () => {
    const response = await answer(secret.id, ana);
    expect(response.status).toBe(201);
    expect(await response.text()).not.toContain("expresso");
    expect(await kept(secret.id)).toEqual({ rows: [{ result_value: "", xp_gained: 25 }], counts: [{ kind: "reached", key: "end", n: 1 }] });

    // The same play of an ordinary quiz keeps it, so the check above sees the difference.
    const open = await api.createQuiz(ana, { type: "PERSONALITY" });
    await answer(open.id, ana);
    expect(await kept(open.id)).toMatchObject({ rows: [{ result_value: "expresso" }], counts: [{ kind: "reached" }, { kind: "result", key: "expresso", n: 1 }] });
  });

  test("the ticket of a visitor does not carry it", async () => {
    const claimOf = async (quizId: string) => ((await (await answer(quizId)).json()) as { data: { guest: { claim: string } } }).data.guest.claim;
    expect(await claimOf(secret.id)).not.toContain("expresso");
    expect(await claimOf((await api.createQuiz(ana, { type: "PERSONALITY" })).id)).toContain("expresso");
  });

  test("other people do not see that somebody played it, and the person does", async () => {
    const bia = await api.createUser();
    await play(quiz.id, bia);
    await answer(secret.id, bia);
    const played = async (path: string, as?: TestUser) =>
      ((await (await api.request(path, { as })).json()) as { data: { played_quizzes: { slug: string }[] } }).data.played_quizzes.map(({ slug }) => slug).sort();
    const slug = (await row<{ slug: string }>("SELECT slug FROM quizzes WHERE id = ?", quiz.id))!.slug;
    expect(await played(`/api/users/${bia.id}/activity`)).toEqual([slug]);
    expect(await played("/api/users/me/activity", bia)).toEqual([slug, secret.slug].sort());
  });

  test("it is not the challenge of a day", async () => {
    expect((await api.request("/api/daily")).status).toBe(404);
    await api.env.DB.prepare("UPDATE quizzes SET settings = '{}' WHERE id = ?").bind(secret.id).run();
    expect((await api.request("/api/daily")).status).toBe(200);
  });

  test("it has no ads, and an edit does not turn it into an ordinary quiz", async () => {
    const read = async () => ((await (await api.request(`/api/quizzes/${secret.slug}`)).json()) as { data: Parameters<typeof showsAds>[0] }).data;
    expect([showsAds(await read()), showsAds({ ...(await read()), settings: {} })]).toEqual([false, true]);
    expect((await api.request(`/api/quizzes/${secret.id}`, { method: "PATCH", as: ana, json: { title: "Outro nome", settings: { show_correct_answers: true, randomize_questions: false } } })).status).toBe(200);
    expect(keepsNoResult(await read())).toBe(true);
  });
});
