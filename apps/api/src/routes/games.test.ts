import { pollFrom, type QuizTally, type QuizType, type StoredQuizContent } from "@funsona/shared";
import { beforeEach, describe, expect, test } from "vitest";
import { quizBody, useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();
let ana: TestUser;
beforeEach(async () => {
  ana = await api.createUser();
});

const data = async <T>(response: Response) => ((await response.json()) as { data: T }).data;
const picture = "https://api.funsona.com/media/quiz-images/a.webp";
const CONTENT = {
  DUEL: { questions: [1, 2, 3].map((n) => ({ id: `d${n}`, text: "", options: [{ id: "l", text: "Praia" }, { id: "r", text: "Serra" }] })) },
  GUESS: { reveal: "tiles", questions: [1, 2, 3].map((n) => ({ id: `g${n}`, text: "", image_url: picture, options: [{ id: "a", text: "Lisboa", is_correct: true }, { id: "b", text: "Porto" }] })) },
  TIER: { questions: [], items: [1, 2, 3, 4, 5].map((n) => ({ id: `i${n}`, text: `Item ${n}` })) },
};
type Game = keyof typeof CONTENT;
type Saved = { id: string; slug: string; type: QuizType; game?: unknown; settings: { theme?: unknown }; content: unknown };

const create = (type: Game, more: object = {}, as = ana) =>
  api.request("/api/quizzes", { method: "POST", as, json: { title: `Um ${type}`, description: null, cover_url: null, type, status: "PUBLISHED", others_work: false, content: CONTENT[type], ...more } });
const read = async (slug: string) => data<Saved>(await api.request(`/api/quizzes/${slug}`));
const finish = async (quizId: string, body: object, as?: TestUser) =>
  data<{ xp_gained: number; guest?: { xp: number } }>(await api.request(`/api/quizzes/${quizId}/results`, { method: "POST", as, json: { result_type: "PERSONALITY_TALLY", result_value: "", ...body } }));
const premium = (on = true, who = ana) => api.env.DB.prepare("UPDATE profiles SET is_premium = ? WHERE id = ?").bind(on ? 1 : 0, who.id).run();

describe("the newer types", () => {
  test.each(["DUEL", "GUESS", "TIER"] as const)("%s is saved, read and listed as what it is", async (type) => {
    const saved = await data<Saved>(await create(type));
    expect(saved.type).toBe(type);
    const quiz = await read(saved.slug);
    expect(quiz.type).toBe(type);
    expect(quiz).not.toHaveProperty("game");
    expect(quiz.content).toMatchObject(CONTENT[type]);
    const { created_quizzes } = await data<{ created_quizzes: { type: string; problems: string[] }[] }>(await api.request("/api/users/me/activity", { as: ana }));
    expect(created_quizzes[0]).toMatchObject({ type, problems: [] });
  });

  test("one that is not ready is refused with what is missing", async () => {
    const response = await create("TIER", { content: { questions: [], items: [] } });
    expect(response.status).toBe(400);
    expect(((await response.json()) as { error: string }).error).toContain("itens");
  });

  test("a draft can change its type, both ways", async () => {
    const { id, slug } = await data<Saved>(await create("DUEL", { status: "DRAFT" }));
    const change = (body: object) => api.request(`/api/quizzes/${id}`, { method: "PATCH", as: ana, json: body });
    expect((await data<Saved>(await change({ type: "PERSONALITY" }))).type).toBe("PERSONALITY");
    expect((await data<Saved>(await change({ type: "TIER", content: CONTENT.TIER, status: "PUBLISHED" }))).type).toBe("TIER");
    expect((await read(slug)).type).toBe("TIER");
  });

  test.each([["DUEL", "", 15], ["GUESS", "2/3", 26], ["TIER", "Item 1 no topo", 50]] as const)("the first play of a %s is worth its XP", async (type, result_value, xp) => {
    const { id } = await data<Saved>(await create(type));
    const bia = await api.createUser();
    expect((await finish(id, { result_value }, bia)).xp_gained).toBe(xp);
    expect((await finish(id, { result_value }, bia)).xp_gained).toBe(0);
  });
});

describe("what everybody chose", () => {
  test("adds up visitors and people, and only choices that exist", async () => {
    const { id, slug } = await data<Saved>(await create("DUEL"));
    await finish(id, { answers: { d1: "l", d2: "r", nada: "l" } });
    await finish(id, { answers: { d1: "l", d2: "l", d3: "outra" } }, await api.createUser());
    expect(await data<QuizTally>(await api.request(`/api/quizzes/${slug}/tally`))).toEqual({ d1: { l: 2 }, d2: { l: 1, r: 1 } });
  });

  test("of a tier list is by row", async () => {
    const { id, slug } = await data<Saved>(await create("TIER"));
    await finish(id, { answers: { i1: "S", i2: "Z" } });
    expect(await data<QuizTally>(await api.request(`/api/quizzes/${slug}/tally`))).toEqual({ i1: { S: 1 } });
  });
});

describe("a poll", () => {
  const option = (id: string, more: object = {}) => ({ id, text: `Opção ${id}`, ...more });
  const ask = (id: string, options: object[], text = "Para onde a gente vai?") => ({ id, text, options });
  const poll = (...questions: object[]) => create("DUEL", { content: { questions } });
  const refusal = async (response: Response) => ({ status: response.status, error: ((await response.json()) as { error?: string }).error });
  const tally = async (slug: string) => data<QuizTally>(await api.request(`/api/quizzes/${slug}/tally`));
  const edit = (id: string, json: object, as = ana) => api.request(`/api/quizzes/${id}`, { method: "PATCH", as, json });
  const six = ["a", "b", "c", "d", "e", "f"].map((id) => option(id));

  test("has one question or more, with two to six options", async () => {
    expect((await poll(ask("q1", six.slice(0, 2), ""))).status).toBe(201);
    expect((await poll(ask("q1", six))).status).toBe(201);
    expect(await refusal(await poll())).toEqual({ status: 400, error: expect.stringContaining("uma pergunta") });
    expect(await refusal(await poll(ask("q1", six.slice(0, 1))))).toEqual({ status: 400, error: expect.stringContaining("pelo menos 2") });
    expect(await refusal(await poll(ask("q1", [...six, option("g")])))).toEqual({ status: 400, error: expect.stringContaining("no máximo 6") });
    expect(await refusal(await poll(ask("q1", six.slice(0, 3), " ")))).toEqual({ status: 400, error: expect.stringContaining("escreva a pergunta") });
    expect(await refusal(await poll(ask("q1", [option("a"), option("b", { text: " " })])))).toEqual({ status: 400, error: expect.stringContaining("a opção 2") });
  });

  test("keeps the votes when the author adds options and questions", async () => {
    const { id, slug } = await data<Saved>(await poll(ask("q1", six.slice(0, 2))));
    await finish(id, { answers: { q1: "a" } });
    expect((await edit(id, { content: { questions: [ask("q1", six.slice(0, 4)), ask("q2", six.slice(0, 3))] } })).status).toBe(200);
    await finish(id, { answers: { q1: "d", q2: "c" } });
    expect(await tally(slug)).toEqual({ q1: { a: 1, d: 1 }, q2: { c: 1 } });
  });

  test("counts an account once, and later only what the author added", async () => {
    const { id, slug } = await data<Saved>(await poll(ask("q1", six.slice(0, 2))));
    const bia = await api.createUser();
    await finish(id, { result_value: "0/0", answers: { q1: "a" } }, bia);
    await finish(id, { result_value: "1/1", answers: { q1: "b" } }, bia);
    expect(await tally(slug)).toEqual({ q1: { a: 1 } });
    await edit(id, { content: { questions: [ask("q1", six.slice(0, 2)), ask("q2", six.slice(0, 2))] } });
    await finish(id, { result_value: "1/1", answers: { q2: "b" } }, bia);
    expect(await tally(slug)).toEqual({ q1: { a: 1 }, q2: { b: 1 } });
  });

  test("a connection has a limit of votes, and the play is saved past it", async () => {
    const { id, slug } = await data<Saved>(await poll(ask("q1", six.slice(0, 2))));
    await finish(id, { answers: { q1: "a" } });
    await api.env.DB.prepare("UPDATE write_limits SET count = 60 WHERE key LIKE 'vote:%'").run();
    const { guest } = await finish(id, { answers: { q1: "a" } });
    expect(guest?.xp).toBe(5);
    expect(await tally(slug)).toEqual({ q1: { a: 1 } });
    const other = await data<Saved>(await poll(ask("q1", six.slice(0, 2))));
    await finish(other.id, { answers: { q1: "b" } });
    expect(await tally(other.slug)).toEqual({ q1: { b: 1 } });
  });

  test("a quiz that looks like one says so to its author, who changes it and whose players may vote", async () => {
    const mistaken = { questions: [ask("q1", six.slice(0, 4))] };
    const { id, slug } = await data<Saved>(await create("DUEL", { status: "DRAFT", type: "TRIVIA", content: mistaken }));
    // It was published before the rule that asks for the right answer.
    await api.env.DB.prepare("UPDATE quizzes SET status = 'PUBLISHED' WHERE id = ?").bind(id).run();
    const bia = await api.createUser();
    await finish(id, { result_type: "TRIVIA_SUM", result_value: "0/1" }, bia);
    const own = async () => (await data<{ created_quizzes: { suggests: string | null; problems: string[] }[] }>(await api.request("/api/users/me/activity", { as: ana }))).created_quizzes[0];
    expect(await own()).toMatchObject({ suggests: "DUEL", problems: [expect.any(String)] });

    const { content } = (await read(slug)) as { content: StoredQuizContent };
    expect((await edit(id, { type: "DUEL", content: pollFrom(content) }, bia)).status).toBe(403);
    expect((await edit(id, { type: "DUEL", content: pollFrom(content) })).status).toBe(200);
    expect(await own()).toMatchObject({ suggests: null, problems: [] });
    expect((await read(slug)).content).toMatchObject(mistaken);
    await finish(id, { answers: { q1: "c" } }, bia);
    expect(await tally(slug)).toEqual({ q1: { c: 1 } });
  });

  test("nobody but the author hears about the change", async () => {
    await data<Saved>(await create("DUEL", { title: "Praia ou serra?", type: "TRIVIA", content: { questions: [ask("q1", [option("a", { is_correct: true }), option("b")])] } }));
    const { created_quizzes } = await data<{ created_quizzes: object[] }>(await api.request(`/api/users/${ana.id}/activity`));
    expect(created_quizzes[0]).not.toHaveProperty("suggests");
    expect(created_quizzes[0]).not.toHaveProperty("ads_eligible");
  });
});

describe("the numbers of a quiz", () => {
  const numbers = (id: string, as?: TestUser) => api.request(`/api/quizzes/${id}/numbers`, { as });
  const leave = (id: string, at: number, before?: number) => api.request(`/api/quizzes/${id}/left`, { method: "POST", body: JSON.stringify({ at, before }) });

  test("are for its author, with Premium", async () => {
    const { id } = await api.createQuiz(ana);
    expect((await numbers(id)).status).toBe(401);
    expect((await numbers(id, await api.createUser())).status).toBe(404);
    expect((await numbers(id, ana)).status).toBe(403);
    await premium();
    expect(await data(await numbers(id, ana))).toMatchObject({ started: 0, finished: 0 });
  });

  test("say how many saw each question, counting once who left and came back", async () => {
    await premium();
    const { id } = await api.createQuiz(ana, { type: "PERSONALITY", questions: 3 });
    await leave(id, 0);
    await leave(id, 1);
    await leave(id, 2, 1);
    await leave(id, 1);
    await finish(id, { result_value: "expresso", left_at: 1 });
    await finish(id, { result_value: "coado" }, await api.createUser());
    await finish(id, { result_value: "inventado" });

    const seen = await data<{ started: number; finished: number; outcomes: { title: string; count: number }[]; questions: { reached: number }[] }>(await numbers(id, ana));
    expect(seen).toMatchObject({ started: 5, finished: 3 });
    expect(seen.questions.map(({ reached }) => reached)).toEqual([5, 4, 4]);
    expect(seen.outcomes.map(({ title, count }) => [title, count])).toEqual([["Expresso", 1], ["Coado", 1]]);
    expect((await leave(id, 3)).status).toBe(400);
  });

  test("still say who finished after the author adds a question", async () => {
    await premium();
    const { id } = await api.createQuiz(ana, { questions: 5 });
    const { content } = quizBody({ questions: 6 });
    await finish(id, { result_type: "TRIVIA_SUM", result_value: "4/5" });
    await api.request(`/api/quizzes/${id}`, { method: "PATCH", as: ana, json: { content } });
    await finish(id, { result_type: "TRIVIA_SUM", result_value: "2/6" });

    const seen = await data<{ finished: number; outcomes: unknown[]; questions: { reached: number }[] }>(await numbers(id, ana));
    expect(seen.finished).toBe(2);
    expect(seen.questions.map(({ reached }) => reached)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(seen.outcomes).toEqual([{ title: "4 de 5", count: 1 }, { title: "2 de 6", count: 1 }]);
  });

  test("a place that is not in the quiz leaves no row", async () => {
    const { id } = await api.createQuiz(ana);
    await finish(id, { result_type: "TRIVIA_SUM", result_value: "3/5", left_at: 1_000_001 });
    const { results } = await api.env.DB.prepare("SELECT kind, key FROM quiz_counts ORDER BY kind").all();
    expect(results).toEqual([{ kind: "reached", key: "end" }, { kind: "result", key: "3/5" }]);
  });
});

describe("the place and the colour of a quiz", () => {
  const theme = { scene: "ship", hue: 200 };
  test("are Premium: without it they are not kept, and after it they do not show", async () => {
    const plain = await data<Saved>(await create("DUEL", { settings: { theme } }));
    expect((await read(plain.slug)).settings.theme).toBeUndefined();

    await premium();
    const themed = await data<Saved>(await create("GUESS", { settings: { theme } }));
    expect((await read(themed.slug)).settings.theme).toEqual(theme);

    await premium(false);
    expect((await read(themed.slug)).settings.theme).toBeUndefined();
    await api.request(`/api/quizzes/${themed.id}`, { method: "PATCH", as: ana, json: { settings: { theme: null } } });
    await premium();
    expect((await read(themed.slug)).settings.theme).toEqual(theme);
  });

  test("come off when a Premium author asks, and not when an edit says nothing about them", async () => {
    await premium();
    const { id, slug } = await data<Saved>(await create("DUEL", { settings: { theme } }));
    const edit = (json: unknown) => api.request(`/api/quizzes/${id}`, { method: "PATCH", as: ana, json });
    expect((await edit({ settings: { show_correct_answers: true } })).status).toBe(200);
    expect((await read(slug)).settings.theme).toEqual(theme);
    expect((await edit({ settings: { theme: null } })).status).toBe(200);
    expect((await read(slug)).settings.theme).toBeUndefined();
  });
});
