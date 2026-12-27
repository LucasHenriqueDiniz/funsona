import { rankingStart, type RankingClimb, type RankingGlance } from "@funsona/shared";
import { beforeEach, describe, expect, test } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let author: TestUser;
let quiz: { id: string };

beforeEach(async () => {
  author = await api.createUser();
  quiz = await api.createQuiz(author);
});

type Played = { xp_gained: number; climb: RankingClimb | null; guest?: { xp: number; claim: string; climb: RankingClimb } };
const data = async <T>(response: Response) => ((await response.json()) as { data: T }).data;

const play = async (as?: TestUser, score = "5/5", quizId = quiz.id) =>
  data<Played>(await api.request(`/api/quizzes/${quizId}/results`, { method: "POST", as, json: { result_type: "TRIVIA_SUM", result_value: score } }));
const claim = (as: TestUser, ...claims: string[]) => api.request("/api/quizzes/results/claim", { method: "POST", as, json: { claims } });
const glance = async (as?: TestUser) => data<RankingGlance>(await api.request("/api/leaderboard/glance", { as }));

/** Somebody with this XP in the week, from plays before now. */
async function somebody(name: string, xp: number, minutesAgo = 60, start = rankingStart("weekly", new Date())!) {
  const user = await api.createUser();
  const at = new Date(Math.max(Date.parse(start) + 1000, Date.now() - minutesAgo * 60_000)).toISOString();
  await api.env.DB.batch([
    api.env.DB.prepare("UPDATE profiles SET display_name = ? WHERE id = ?").bind(name, user.id),
    api.env.DB
      .prepare("INSERT INTO quiz_results (id, quiz_id, user_id, result_type, result_value, xp_gained, created_at) VALUES (?, ?, ?, 'TRIVIA_SUM', '', ?, ?)")
      .bind(crypto.randomUUID(), quiz.id, user.id, xp, at),
  ]);
  return user;
}
const names = ({ around }: RankingClimb) => around.map(({ rank, xp, player, mine }) => [rank, mine ? "me" : player.display_name, xp]);

describe("the climb after a play", () => {
  test("goes from the old place to the new one, past who has less", async () => {
    await somebody("Ana", 200);
    await somebody("Bia", 70);
    await somebody("Caio", 40);
    const me = await somebody("Eu", 10);
    const other = await api.createQuiz(author);

    const { xp_gained, climb } = await play(me, "5/5", other.id);

    expect(xp_gained).toBe(60);
    // 70 XP, like Bia, who got there first.
    expect(climb).toMatchObject({ window: "weekly", from: 4, to: 3 });
    expect(names(climb!)).toEqual([[2, "Bia", 70], [3, "me", 70], [4, "Caio", 40]]);
  });

  test("somebody with the same XP stays in front", async () => {
    await somebody("Ana", 60);
    const { climb } = await play(await api.createUser());
    expect(climb).toMatchObject({ from: null, to: 2 });
    expect(names(climb!)).toEqual([[1, "Ana", 60], [2, "me", 60]]);
  });

  test("the first XP of the week enters past everybody with less", async () => {
    await somebody("Ana", 90);
    await somebody("Bia", 30);
    await somebody("Caio", 20);
    const { climb } = await play(await api.createUser());
    expect(climb).toMatchObject({ from: null, to: 2 });
    expect(names(climb!)).toEqual([[1, "Ana", 90], [2, "me", 60], [3, "Bia", 30], [4, "Caio", 20]]);
  });

  test("a long way shows only the last ones passed", async () => {
    for (let i = 0; i < 10; i++) await somebody(`Pessoa ${i}`, 50 - i);
    const me = await somebody("Eu", 5);
    const { climb } = await play(me, "5/5", (await api.createQuiz(author)).id);
    expect(climb).toMatchObject({ from: 11, to: 1 });
    expect(climb!.around).toHaveLength(7);
  });

  test("a quiz played again brings none", async () => {
    const me = await api.createUser();
    await play(me);
    expect(await play(me)).toMatchObject({ xp_gained: 0, climb: null });
  });
});

describe("a play with no account", () => {
  test("says the place it would take, and saves nobody", async () => {
    await somebody("Ana", 90);
    await somebody("Bia", 30);
    const { xp_gained, guest } = await play();
    expect(xp_gained).toBe(0);
    expect(guest!.xp).toBe(60);
    expect(names(guest!.climb)).toEqual([[1, "Ana", 90], [2, "me", 60], [3, "Bia", 30]]);
    expect(await api.env.DB.prepare("SELECT count(*) AS n FROM quiz_results").first("n")).toBe(2);
  });

  test("counts after the sign-up, once, and in the same place", async () => {
    await somebody("Ana", 90);
    const { guest } = await play();
    const me = await api.createUser();

    const claimed = await data<Played>(await claim(me, guest!.claim));
    expect(claimed.xp_gained).toBe(60);
    expect(claimed.climb).toMatchObject({ from: null, to: guest!.climb.to });
    expect((await glance(me)).me).toMatchObject({ rank: 2, xp: 60 });

    expect(await data<Played>(await claim(me, guest!.claim))).toMatchObject({ xp_gained: 0, climb: null, pieces: { fresh: [] } });
    // One play: it was counted when it happened.
    expect(await api.env.DB.prepare("SELECT attempts_count FROM quizzes WHERE id = ?").bind(quiz.id).first("attempts_count")).toBe(1);
  });

  test("of two quizzes is one climb", async () => {
    const [one, two] = [await play(), await play(undefined, "0/5", (await api.createQuiz(author)).id)];
    const claimed = await data<Played>(await claim(await api.createUser(), one.guest!.claim, two.guest!.claim));
    expect(claimed).toMatchObject({ xp_gained: 70, climb: { from: null, to: 1 } });
  });

  test("a ticket that was changed is worth nothing", async () => {
    const { guest } = await play();
    const me = await api.createUser();
    const richer = guest!.claim.replace(",60,", ",6000,");
    expect(richer).not.toBe(guest!.claim);
    for (const ticket of [richer, "", ".", "x.y", guest!.claim.slice(1)]) {
      const response = await claim(me, ticket);
      expect(response.status).toBe(201);
      expect(await data<Played>(response)).toMatchObject({ xp_gained: 0, climb: null, pieces: { fresh: [] } });
    }
    expect((await claim(me)).status).toBe(400);
  });
});

test("a play that brings nothing does not move somebody behind who has the same XP", async () => {
  const [ana, bia] = [await api.createUser(), await api.createUser()];
  await play(ana);
  await play(bia);
  await play(ana);
  const { data: all } = (await (await api.request("/api/leaderboard?window=all_time")).json()) as { data: { user_id: string }[] };
  expect(all.map(({ user_id }) => user_id)).toEqual([ana.id, bia.id]);
});

describe("the ranking at a glance", () => {
  test("an empty week gives way to the month, and an empty month to all time", async () => {
    expect(await glance()).toMatchObject({ window: "all_time", top: [], me: null, offer: false });
    await somebody("Ana", 90);
    expect(await glance()).toMatchObject({ window: "weekly", top: [{ rank: 1, xp: 90, player: { display_name: "Ana" } }] });
  });

  test("shows the first five, and the place of who asks with the next one to pass", async () => {
    for (let i = 0; i < 7; i++) await somebody(`Pessoa ${i}`, 100 - i * 10);
    const me = await somebody("Eu", 15);
    const { top, me: mine } = await glance(me);
    expect(top.map(({ rank }) => rank)).toEqual([1, 2, 3, 4, 5]);
    expect(mine).toMatchObject({ rank: 8, xp: 15, next: { rank: 7, xp: 40 } });
    expect((await glance(await api.createUser())).me).toMatchObject({ rank: null, xp: 0, next: null });
  });

  test("offers Premium only on sale, and never to who has it", async () => {
    api.env.PREMIUM_SALES = "on";
    try {
      const me = await api.createUser();
      expect((await glance()).offer).toBe(true);
      expect((await glance(me)).offer).toBe(true);
      await api.env.DB.prepare("UPDATE profiles SET is_premium = 1 WHERE id = ?").bind(me.id).run();
      expect((await glance(me)).offer).toBe(false);
    } finally {
      api.env.PREMIUM_SALES = "off";
    }
  });
});
