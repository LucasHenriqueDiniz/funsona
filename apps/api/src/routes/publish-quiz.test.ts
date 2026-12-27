import { beforeEach, describe, expect, test } from "vitest";
import { quizBody, useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let ana: TestUser;

beforeEach(async () => {
  ana = await api.createUser();
});

type Option = { id: string; text: string; is_correct?: boolean; outcome_key?: string };
type Body = Omit<ReturnType<typeof quizBody>, "content"> & {
  content: {
    questions: { id: string; text: string; options: Option[] }[];
    outcomes?: { key: string; title: string; description: string }[];
  };
};

/** Two questions, "a" the right answer of each trivia one, and a result behind every option of a personality one. */
const quiz = (type: "TRIVIA" | "PERSONALITY"): Body => quizBody({ type, questions: 2 });

const create = (json: unknown) => api.request("/api/quizzes", { method: "POST", as: ana, json });
const patch = (id: string, json: unknown) => api.request(`/api/quizzes/${id}`, { method: "PATCH", as: ana, json });

async function created(body: Body) {
  const response = await create(body);
  expect(response.status).toBe(201);
  return ((await response.json()) as { data: { id: string } }).data.id;
}

async function expectRefusal(response: Response, message: string) {
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ success: false, error: message });
}

const saved = async (id: string) =>
  api.env.DB.prepare("SELECT title, status, type FROM quizzes WHERE id = ?").bind(id).first();

/** What the author changed before pressing "Publicar", and what they read when it is refused. */
const INCOMPLETE: [string, "TRIVIA" | "PERSONALITY", (body: Body) => void, string][] = [
  ["a question with only spaces", "TRIVIA", (b) => (b.content.questions[1].text = "  "), "Pergunta 2: escreva a pergunta."],
  ["an option without text", "TRIVIA", (b) => (b.content.questions[1].options[0].text = ""), "Pergunta 2: escreva a opção 1."],
  [
    "options without text",
    "TRIVIA",
    (b) => (b.content.questions[0].options = [1, 2, 3].map((n) => ({ id: `${n}`, text: "", is_correct: true }))),
    "Pergunta 1: escreva as opções 1, 2 e 3.",
  ],
  [
    "no right answer",
    "TRIVIA",
    (b) => (b.content.questions[1].options[0].is_correct = false),
    "Pergunta 2: marque a resposta certa.",
  ],
  ["no results", "PERSONALITY", (b) => delete b.content.outcomes, "Crie pelo menos 2 resultados."],
  ["one result", "PERSONALITY", (b) => b.content.outcomes!.pop(), "Crie pelo menos 2 resultados."],
  ["a result without a title", "PERSONALITY", (b) => (b.content.outcomes![1].title = " "), "Resultado 2: escreva o título."],
  [
    "a result without a description",
    "PERSONALITY",
    (b) => (b.content.outcomes![0].description = ""),
    "Resultado 1: escreva a descrição.",
  ],
  [
    "an option that leads nowhere",
    "PERSONALITY",
    (b) => delete b.content.questions[0].options[1].outcome_key,
    "Pergunta 1: escolha o resultado da opção 2.",
  ],
  [
    "options that lead to a result the author removed",
    "PERSONALITY",
    (b) => {
      b.content.outcomes!.push({ key: "chá", title: "Chá", description: "Nem café é." });
      b.content.questions[1].options.forEach((option) => (option.outcome_key = "removido"));
    },
    "Pergunta 2: escolha o resultado das opções 1 e 2.",
  ],
];

describe("publishing a quiz that would not play right", () => {
  test.each(INCOMPLETE)("%s", async (_, type, breakIt, message) => {
    const body = quiz(type);
    breakIt(body);
    await expectRefusal(await create(body), message);

    // The same quiz can wait as a draft, and is refused again when the author publishes it.
    const id = await created({ ...body, status: "DRAFT" });
    await expectRefusal(await patch(id, { status: "PUBLISHED" }), message);
    expect(await saved(id)).toMatchObject({ status: "DRAFT" });

    // And a published one cannot be edited into it.
    const live = await created(quiz(type));
    await expectRefusal(await patch(live, { content: body.content }), message);
  });

  test("a title with only spaces", async () => {
    expect((await create({ ...quiz("TRIVIA"), title: "   " })).status).toBe(400);
  });
});

test.each(["TRIVIA", "PERSONALITY"] as const)("a complete %s quiz is published, edited and unpublished", async (type) => {
  const id = await created(quiz(type));
  expect((await patch(id, { content: quiz(type).content })).status).toBe(200);
  expect((await patch(id, { status: "DRAFT" })).status).toBe(200);
  expect((await patch(id, { status: "PUBLISHED" })).status).toBe(200);
});

test("two right answers in one question are fine: the game gives the point for either", async () => {
  const body = quiz("TRIVIA");
  body.content.questions[0].options[1].is_correct = true;
  await created(body);
});

test("changing only the type checks the content that is already there", async () => {
  const id = await created(quiz("TRIVIA"));
  await expectRefusal(await patch(id, { type: "PERSONALITY" }), "Crie pelo menos 2 resultados.");
  expect(await saved(id)).toMatchObject({ type: "TRIVIA" });
});

describe("quizzes that are already in the database", () => {
  async function stored(type: "TRIVIA" | "PERSONALITY", content: unknown, status = "PUBLISHED") {
    const { id } = await api.createQuiz(ana, { type });
    await api.env.DB.prepare("UPDATE quizzes SET content = ?, status = ? WHERE id = ?")
      .bind(JSON.stringify(content), status, id)
      .run();
    return id;
  }

  test("one published without a right answer can still get a new title, and not a new status", async () => {
    const id = await stored("TRIVIA", {
      questions: [{ id: "q", text: "Que dia é hoje?", options: [{ id: "a", text: "Hoje" }, { id: "b", text: "Ontem" }] }],
    });
    expect((await patch(id, { title: "Natal" })).status).toBe(200);
    await expectRefusal(await patch(id, { status: "PUBLISHED" }), "Pergunta 1: marque a resposta certa.");
  });

  test("the older field names count", async () => {
    const answers = [
      { id: "a", label: "Sim", isCorrect: true, outcomeWeights: { expresso: 2 } },
      { id: "b", label: "Não", isCorrect: false, outcomeWeights: { coado: 1 } },
    ];
    const questions = [{ id: "q", title: "Com açúcar?", answers }];
    const outcomes = quiz("PERSONALITY").content.outcomes;

    const trivia = await stored("TRIVIA", { questions }, "DRAFT");
    expect((await patch(trivia, { status: "PUBLISHED" })).status).toBe(200);
    const personality = await stored("PERSONALITY", { questions, outcomes }, "DRAFT");
    expect((await patch(personality, { status: "PUBLISHED" })).status).toBe(200);

    const dangling = await stored("PERSONALITY", { questions, outcomes: [outcomes![0], { ...outcomes![1], key: "chá" }] }, "DRAFT");
    await expectRefusal(await patch(dangling, { status: "PUBLISHED" }), "Pergunta 1: escolha o resultado da opção 2.");
  });

  test("one without questions is not published", async () => {
    const id = await stored("TRIVIA", {}, "DRAFT");
    await expectRefusal(await patch(id, { status: "PUBLISHED" }), "Crie pelo menos uma pergunta.");
  });
});

test("the author's own list says what to fix in a quiz published before this rule, and nobody else sees it", async () => {
  const noAnswer = quiz("TRIVIA").content;
  noAnswer.questions[1].options[0].is_correct = false;
  const points = { questions: [{ id: "q1", text: "Sim?", options: [{ id: "a", text: "Sim", outcomeWeights: { gone: 1 } }, { id: "b", text: "Não" }] }] };
  const old = async (type: "TRIVIA" | "PERSONALITY", content: unknown, status = "PUBLISHED") => {
    const { id } = await api.createQuiz(ana, { type });
    await api.env.DB.prepare("UPDATE quizzes SET content = ?, status = ? WHERE id = ?").bind(JSON.stringify(content), status, id).run();
    return id;
  };
  const ids = [
    await old("TRIVIA", noAnswer),
    await old("TRIVIA", noAnswer, "DRAFT"),
    await old("TRIVIA", quiz("TRIVIA").content),
    // The editor does not open the questions of this one, so there is nothing to ask of the author.
    await old("PERSONALITY", points),
    // A trivia quiz ignores those points, and the editor opens it.
    await old("TRIVIA", points),
  ];

  type Created = { id: string; problems?: string[]; content?: unknown }[];
  const list = async (path: string, as?: TestUser) =>
    ((await (await api.request(path, { as })).json()) as { data: { created_quizzes: Created } }).data.created_quizzes;

  const own = await list("/api/users/me/activity", ana);
  expect(ids.map((id) => own.find((q) => q.id === id)?.problems)).toEqual([
    ["Pergunta 2: marque a resposta certa."],
    [],
    [],
    [],
    ["Pergunta 1: marque a resposta certa."],
  ]);
  expect(own.every((q) => !("content" in q))).toBe(true);
  expect((await list(`/api/users/${ana.id}/activity`)).some((q) => "problems" in q || "content" in q)).toBe(false);
});

test("whoever publishes says whether it is about somebody else's work, and can change the answer", async () => {
  const answer = async (id: string) => (await api.env.DB.prepare("SELECT others_work FROM quizzes WHERE id = ?").bind(id).first())!.others_work;
  const id = await created({ ...quiz("TRIVIA"), others_work: true });
  expect(await answer(id)).toBe(1);
  expect((await patch(id, { others_work: false })).status).toBe(200);
  expect(await answer(id)).toBe(0);

  // A page that was open since before the question sends no answer.
  const response = await create({ ...quiz("TRIVIA"), others_work: undefined });
  expect(response.status).toBe(201);
  expect(await answer(((await response.json()) as { data: { id: string } }).data.id)).toBeNull();
});

test("a public profile lists the latest quizzes, and its totals count all that anybody can see", async () => {
  const activity = async () =>
    ((await (await api.request(`/api/users/${ana.id}/activity`)).json()) as { data: { created_quizzes: object[]; totals: object } }).data;
  expect((await activity()).totals).toEqual({ quizzes: 0, plays: 0, likes: 0 });

  const made = await Promise.all(Array.from({ length: 10 }, () => api.createQuiz(ana)));
  await api.env.DB.prepare("UPDATE quizzes SET attempts_count = 3, likes_count = 2").run();
  await api.env.DB.batch([
    api.env.DB.prepare("UPDATE quizzes SET status = 'DRAFT' WHERE id = ?").bind(made[0].id),
    api.env.DB.prepare("UPDATE quizzes SET audience = 'friends' WHERE id = ?").bind(made[1].id),
  ]);

  const { created_quizzes, totals } = await activity();
  expect(created_quizzes).toHaveLength(6);
  expect(totals).toEqual({ quizzes: 8, plays: 24, likes: 16 });
});

test("an edit leaves what the platform set: the credits of the pictures and the official video, which an author does not write, and the right answers at the end", async () => {
  const credits = { notice: "Quiz de fã.", works: [{ title: "Trailer", author: "Estúdio", source: "https://example.com/trailer" }] };
  const video = { id: "16V2-AIFDls", title: "Trailer", channel: "Estúdio" };
  const sent = { ...quiz("TRIVIA"), settings: { credits, video } };
  const id = await created(sent);
  const kept = async () => JSON.parse(String((await api.env.DB.prepare("SELECT settings FROM quizzes WHERE id = ?").bind(id).first())!.settings));
  expect(await kept()).toEqual({});

  const ours = { credits, video, show_correct_answers: true };
  await api.env.DB.prepare("UPDATE quizzes SET settings = ? WHERE id = ?").bind(JSON.stringify(ours), id).run();
  expect((await patch(id, { title: "Outro nome", settings: { show_correct_answers: true, randomize_questions: false } })).status).toBe(200);
  expect(await kept()).toEqual(ours);
});
