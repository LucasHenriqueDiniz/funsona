import { FRIENDS, friendsFrom, suggestedType, typeByTitle, type FriendPlay, type FriendScore, type FriendsPage } from "@funsona/shared";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { freeNickname, nicknameRefusal } from "../lib/nickname.js";
import { deleteExpired } from "../lib/retention.js";
import { quizBody, useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();
let ana: TestUser;
beforeEach(async () => {
  api.env.FRIENDS_MODE = "on";
  ana = await api.createUser();
});
afterEach(() => {
  api.env.FRIENDS_MODE = "on";
});

const data = async <T>(response: Response) => ((await response.json()) as { data: T }).data;
const refusal = async (response: Response) => {
  const { error, code } = (await response.json()) as { error: string; code?: string };
  return { status: response.status, error, code };
};
const question = (n: number, right = "a") => ({ id: `q${n}`, text: `Minha coisa favorita ${n} é`, options: [{ id: "a", text: "Pizza" }, { id: "b", text: "Sushi" }, { id: "c", text: "Lasanha" }], right });
const questions = [1, 2, 3, 4, 5].map((n) => question(n));
const answers = (...picked: string[]) => Object.fromEntries(questions.map(({ id }, i) => [id, picked[i] ?? "a"]));

const call = (method: string, path = "", json?: unknown, as?: TestUser) => api.request(`/api/friends${path}`, { method, json, as });
const create = async (as = ana, more: object = {}) => (await data<{ code: string }>(await call("POST", "", { title: "Quanto você me conhece?", questions, ...more }, as))).code;
const open = async (code: string, as?: TestUser) => data<FriendsPage>(await call("GET", `/${code}`, undefined, as));
const play = (code: string, name: string, picked = answers(), browser: string = crypto.randomUUID()) => call("POST", `/${code}/plays`, { name, answers: picked, browser });
type Played = { id: string; answers: Record<string, string>; wrong: string[]; plays: FriendScore[] };

describe("a quiz for friends", () => {
  test("has an address that says nothing about it, and never tells the right answers to a friend", async () => {
    const [code, other] = [await create(), await create()];
    expect(code).toMatch(/^[2-9a-z]{12}$/);
    expect(other).not.toBe(code);
    const seen = await open(code);
    expect(seen).toMatchObject({ code, title: "Quanto você me conhece?", mine: false, closed: false, plays: [] });
    expect(seen.questions).toHaveLength(5);
    expect(JSON.stringify(seen)).not.toMatch(/right|correct/);
    expect((await open(code, await api.createUser())).mine).toBe(false);
    const own = await open(code, ana);
    expect(own.mine).toBe(true);
    expect(own.questions[0].right).toBe("a");
  });

  test("is in no list and opens at no other address", async () => {
    const code = await create();
    const { id } = await open(code);
    await play(code, "Bia");
    for (const path of [`/quizzes/${code}`, `/quizzes/${code}/tally`, `/quizzes/${code}/comments`]) expect([path, (await api.request(`/api${path}`)).status]).toEqual([path, 404]);
    for (const [method, path, json] of [
      ["PATCH", `/quizzes/${id}`, { title: "Outro" }],
      ["DELETE", `/quizzes/${id}`, undefined],
      ["POST", `/quizzes/${id}/results`, { result_type: "TRIVIA_SUM", result_value: "5/5" }],
      ["GET", `/quizzes/${id}/numbers`, undefined],
    ] as const) expect([path, (await api.request(`/api${path}`, { method, json, as: ana })).status]).not.toEqual([path, 200]);
    expect(await data<object[]>(await api.request("/api/quizzes"))).toEqual([]);
    expect((await data<{ created_quizzes: object[] }>(await api.request(`/api/users/${ana.id}/activity`))).created_quizzes).toEqual([]);
    const { created_quizzes } = await data<{ created_quizzes: object[] }>(await api.request("/api/users/me/activity", { as: ana }));
    expect(created_quizzes[0]).toMatchObject({ slug: code, audience: "friends", friends: 1, suggests: null });
  });

  test("needs five questions with one true option each", async () => {
    const refused = async (more: object) => (await call("POST", "", { title: "Eu", questions, ...more }, ana)).status;
    expect(await refused({ questions: questions.slice(1) })).toBe(400);
    expect(await refused({ questions: [...questions.slice(1), question(6, "z")] })).toBe(400);
    expect(await refused({ questions: [...questions, questions[0]] })).toBe(400);
    expect(await refused({ title: " " })).toBe(400);
    expect((await call("POST", "", { title: "Eu", questions })).status).toBe(401);
  });
});

describe("a friend", () => {
  test("plays with a nickname, sees what was wrong and only names and scores of the others", async () => {
    const code = await create();
    await play(code, "Téo", answers("b", "b"));
    const response = await play(code, "  Bia   Lima ", answers("a", "b"));
    expect(response.status).toBe(201);
    const { id, wrong, plays } = await data<Played>(response);
    expect(wrong).toEqual(["q2"]);
    expect(plays).toEqual([{ id, name: "Bia Lima", score: 4 }, { id: expect.any(String), name: "Téo", score: 3 }]);
    const own = (await open(code, ana)).plays as FriendPlay[];
    expect(own[0]).toMatchObject({ name: "Bia Lima", answers: answers("a", "b"), created_at: expect.any(String) });
    // Nothing kept says who the person is.
    const { results } = await api.env.DB.prepare("SELECT * FROM friend_plays").all();
    expect(Object.keys(results[0]).sort()).toEqual(["answers", "browser_key", "created_at", "id", "name", "quiz_id", "score"]);
  });

  test("plays once in each browser", async () => {
    const code = await create();
    const browser = crypto.randomUUID();
    const { id } = await data<Played>(await play(code, "Bia", answers("b"), browser));
    // The answer to the first may have been lost: whoever sends again gets what was kept, and changes nothing.
    expect(await data<Played>(await play(code, "Caio", answers(), browser))).toMatchObject({ id, answers: answers("b"), wrong: ["q1"], plays: [{ id, name: "Bia", score: 4 }] });
    // The same code in another quiz is another person, for all that anybody can tell.
    expect((await play(await create(), "Bia", answers(), browser)).status).toBe(201);
    const { results } = await api.env.DB.prepare("SELECT browser_key FROM friend_plays").all<{ browser_key: string }>();
    expect(results.some(({ browser_key }) => browser_key.includes(browser))).toBe(false);
  });

  test("answers everything, and only with options that exist", async () => {
    const code = await create();
    const four = Object.fromEntries(Object.entries(answers()).slice(0, 4));
    expect(await refusal(await play(code, "Bia", four))).toMatchObject({ status: 409, code: "changed" });
    expect(await refusal(await play(code, "Bia", answers("z")))).toMatchObject({ status: 409, code: "changed" });
    expect((await open(code)).plays).toEqual([]);
  });

  test("deletes their own play, and nobody else's", async () => {
    const code = await create();
    const browser = crypto.randomUUID();
    const { id } = await data<Played>(await play(code, "Bia", answers(), browser));
    expect((await call("DELETE", `/${code}/plays/${id}`, { browser: crypto.randomUUID() })).status).toBe(404);
    expect((await call("DELETE", `/${code}/plays/${id}`)).status).toBe(404);
    expect((await call("DELETE", `/${code}/plays/${id}`, undefined, await api.createUser())).status).toBe(404);
    expect((await call("DELETE", `/${code}/plays/${id}`, { browser })).status).toBe(200);
    expect((await open(code)).plays).toEqual([]);
    expect((await play(code, "Bia", answers(), browser)).status).toBe(201);
  });

  test("cannot fill the board: there is a limit by hour and by quiz", async () => {
    const code = await create();
    await play(code, "Bia");
    await api.env.DB.prepare("UPDATE write_limits SET count = 40 WHERE key LIKE 'friend:%'").run();
    expect((await play(code, "Caio")).status).toBe(429);

    await api.env.DB.prepare("DELETE FROM write_limits").run();
    const { id } = await open(code);
    await api.env.DB.prepare(
      `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?2)
       INSERT INTO friend_plays (id, quiz_id, name, answers, score, browser_key, created_at) SELECT 'p' || i, ?1, 'Amigo ' || i, '{}', 0, 'k' || i, '2026-12-25T00:00:00.000Z' FROM n`
    ).bind(id, FRIENDS.plays - 1).run();
    expect(await refusal(await play(code, "Caio"))).toMatchObject({ status: 409, code: "full" });
  });
});

describe("a nickname", () => {
  test.each(["Bia", "bia 2", "Zé", "Gordo", "Ana Pinto", "Marcus", "Cusco", "Paula", "João Pedro", "🐸 sapo", "Nando_10", "Curió", "Vitória", "Dona Benta"])("%s can be used", (name) => {
    expect(nicknameRefusal(name)).toBeNull();
  });
  test.each(["", "   ", "🐸", "@bia", "bia.com", "https://x.y", "www.bia", "11 98765-4321", "Um apelido comprido demais mesmo", "caralho", "C4r4lh0", "PUTA", "p u t a", "puuuuta", "Seu Otário", "viado", "b.o.s.t.a", "Hitler", "vai se foder"])("%s is refused", (name) => {
    expect(nicknameRefusal(name)).toEqual(expect.any(String));
  });

  test("that somebody has gets a number", async () => {
    expect(freeNickname("bia", ["Bia", "Bia 2"])).toBe("bia 3");
    expect(freeNickname("A".repeat(24), ["A".repeat(24)])).toBe(`${"A".repeat(22)} 2`);
    const code = await create();
    await play(code, "Bia");
    expect(await data<{ name: string }>(await call("POST", `/${code}/nickname`, { name: "BIA" }))).toEqual({ name: "BIA 2" });
    expect(await refusal(await call("POST", `/${code}/nickname`, { name: "merda" }))).toMatchObject({ status: 400, code: "name" });
    expect(await refusal(await play(code, "merda"))).toMatchObject({ status: 400, code: "name" });
  });
});

describe("the author", () => {
  test("deletes one play, all of them, or the quiz with everything", async () => {
    const code = await create();
    const { id } = await data<Played>(await play(code, "Bia"));
    await play(code, "Caio");
    await play(code, "Téo");
    expect((await call("DELETE", `/${code}/plays/${id}`, undefined, ana)).status).toBe(200);
    expect((await open(code)).plays).toHaveLength(2);
    expect((await call("DELETE", `/${code}/plays`, undefined, await api.createUser())).status).toBe(404);
    expect((await call("DELETE", `/${code}/plays`, undefined, ana)).status).toBe(200);
    expect((await open(code)).plays).toEqual([]);

    await play(code, "Bia");
    expect((await call("DELETE", `/${code}`, undefined, await api.createUser())).status).toBe(404);
    expect((await call("DELETE", `/${code}`, undefined, ana)).status).toBe(200);
    expect((await call("GET", `/${code}`)).status).toBe(404);
    expect(await api.env.DB.prepare("SELECT count(*) AS n FROM friend_plays").first("n")).toBe(0);
  });

  test("closes it for new plays and opens it again", async () => {
    const code = await create();
    expect((await call("PATCH", `/${code}`, { closed: true }, await api.createUser())).status).toBe(404);
    expect((await call("PATCH", `/${code}`, { closed: true }, ana)).status).toBe(200);
    expect((await open(code)).closed).toBe(true);
    expect(await refusal(await play(code, "Bia"))).toMatchObject({ status: 409, code: "closed" });
    await call("PATCH", `/${code}`, { closed: false }, ana);
    expect((await play(code, "Bia")).status).toBe(201);
  });

  test("changes the title at any time, and the questions only by letting the plays go", async () => {
    const code = await create();
    await play(code, "Bia");
    const edit = (json: object) => call("PATCH", `/${code}`, json, ana);
    expect((await edit({ title: "Me conhece?", questions })).status).toBe(200);
    expect(await open(code)).toMatchObject({ title: "Me conhece?", plays: [{ name: "Bia" }] });
    const other = [question(1, "b"), ...questions.slice(1)];
    expect(await refusal(await edit({ title: "Me conhece?", questions: other }))).toMatchObject({ status: 409, code: "plays" });
    expect((await open(code)).plays).toHaveLength(1);
    expect((await edit({ title: "Me conhece?", questions: other, clear: true })).status).toBe(200);
    expect(await open(code, ana)).toMatchObject({ plays: [], questions: [{ right: "b" }, {}, {}, {}, {}] });
  });
});

describe("what protects it", () => {
  test("a report goes to moderation, which takes it down, and the author can still delete it", async () => {
    const code = await create();
    const browser = crypto.randomUUID();
    const { id } = await data<Played>(await play(code, "Bia", answers(), browser));
    expect((await call("POST", `/${code}/report`, { reason: "offense", took_ms: 5000 })).status).toBe(201);
    const admin = await api.createUser();
    await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(admin.id).run();
    const [item] = await data<{ target_id: string; content: string; quiz: object; reports: { id: string }[] }[]>(await api.request("/api/moderation/queue", { as: admin }));
    expect(item.quiz).toEqual({ slug: code, title: "Quanto você me conhece?", friends: true });
    expect(item.content).toContain("Apelidos: Bia");
    expect(item.content).toContain("Minha coisa favorita 1 é (Pizza, Sushi, Lasanha)");
    const hidden = await api.request("/api/moderation/actions", { method: "POST", as: admin, json: { action: "hide", target_type: "quiz", target_id: item.target_id, report_ids: item.reports.map(({ id }) => id) } });
    expect(hidden.status).toBe(200);
    expect((await call("GET", `/${code}`, undefined, ana)).status).toBe(404);
    expect((await play(code, "Caio")).status).toBe(404);
    expect((await call("DELETE", `/${code}/plays/${id}`, { browser })).status).toBe(200);
    expect((await call("DELETE", `/${code}`, undefined, ana)).status).toBe(200);
    expect(await api.env.DB.prepare("SELECT count(*) AS n FROM quizzes").first("n")).toBe(0);
  });

  test("off, nothing opens and nothing is lost", async () => {
    const code = await create();
    const { id } = await data<Played>(await play(code, "Bia"));
    api.env.FRIENDS_MODE = "off";
    expect((await call("GET", `/${code}`, undefined, ana)).status).toBe(404);
    expect((await play(code, "Caio")).status).toBe(404);
    expect((await call("POST", "", { title: "Eu", questions }, ana)).status).toBe(404);
    expect(await data(await api.request("/api/settings/public"))).toMatchObject({ friends_enabled: false });
    expect((await call("DELETE", `/${code}/plays/${id}`, undefined, ana)).status).toBe(200);
    api.env.FRIENDS_MODE = "on";
    expect((await open(code)).plays).toEqual([]);
    expect(await data(await api.request("/api/settings/public"))).toMatchObject({ friends_enabled: true });
  });

  test("a play goes after 90 days, and with the account of the author", async () => {
    const code = await create();
    await play(code, "Bia");
    await play(code, "Caio");
    await api.env.DB.prepare("UPDATE friend_plays SET created_at = ? WHERE name = 'Bia'").bind(new Date(Date.now() - 91 * 864e5).toISOString()).run();
    await deleteExpired(api.env);
    expect((await open(code)).plays).toMatchObject([{ name: "Caio" }]);
    await api.env.DB.prepare("DELETE FROM profiles WHERE id = ?").bind(ana.id).run();
    expect(await api.env.DB.prepare("SELECT count(*) AS n FROM friend_plays").first("n")).toBe(0);
  });
});

describe("the suggestion", () => {
  const mine = { questions: ["Qual é a minha comida favorita?", "O que eu mais gosto?", "Qual é o meu medo?"].map((text, i) => ({ id: `q${i}`, text, options: [{ id: "a", text: "Isto", is_correct: i > 0 }, { id: "b", text: "Aquilo" }] })) };

  test("comes from the title or from the questions, and only while the mode is on", () => {
    for (const title of ["Quem me conhece melhor?", "Você realmente me conhece?", "O que sabem sobre mim?"]) expect(typeByTitle(title, true)).toBe("FRIENDS");
    expect(typeByTitle("Quem me conhece melhor?", false)).toBeNull();
    expect(typeByTitle("Quem você seria em Naruto?", true)).toBeNull();
    expect(suggestedType({ type: "TRIVIA", title: "Conhecimento", content: mine }, true)).toBe("FRIENDS");
    expect(suggestedType({ type: "TRIVIA", title: "Conhecimento", content: mine }, false)).toBeNull();
    expect(suggestedType({ type: "TRIVIA", title: "Capitais", content: quizBody().content }, true)).toBeNull();
  });

  test("takes the questions along, and says which one has no answer", () => {
    expect(friendsFrom(mine)?.map(({ right }) => right)).toEqual(["", "a", "a"]);
    expect(friendsFrom({ questions: [{ ...mine.questions[0], image_url: "https://api.funsona.com/media/a.webp" }] })).toBeNull();
  });
});
