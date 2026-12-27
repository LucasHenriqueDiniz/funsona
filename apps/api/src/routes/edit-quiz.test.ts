import { expect, test } from "vitest";
import { quizBody, useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

const url = (path: string) => `https://api.funsona.com/media/quiz-images/${path}`;
const isStored = async (path: string) => (await api.env.QUIZ_IMAGES.head(path)) !== null;
const edit = (id: string, json: unknown, as?: TestUser) => api.request(`/api/quizzes/${id}`, { method: "PATCH", as, json });

test("only the author edits a quiz, and its address stays the same", async () => {
  const ana = await api.createUser();
  const { id, slug } = await api.createQuiz(ana);
  expect((await edit(id, { title: "Outro" })).status).toBe(401);
  expect((await edit(id, { title: "Outro" }, await api.createUser())).status).toBe(403);

  expect((await edit(id, { title: "Que chá é você?" }, ana)).status).toBe(200);
  const { data } = (await (await api.request(`/api/quizzes/${slug}`)).json()) as { data: { title: string } };
  expect(data.title).toBe("Que chá é você?");
});

test("a picture that an edit leaves out goes from the public bucket, and the others stay", async () => {
  const ana = await api.createUser();
  const [cover, question, next, shared] = ["cover", "question", "next", "shared"].map((name) => `${ana.id}/${name}.png`);
  for (const path of [cover, question, next, shared]) await api.env.QUIZ_IMAGES.put(path, "picture");
  const { content } = quizBody();
  Object.assign(content.questions[0], { image_url: url(question) });
  const create = async (cover_url: string) => {
    const response = await api.request("/api/quizzes", { method: "POST", as: ana, json: { ...quizBody(), content, cover_url } });
    return ((await response.json()) as { data: { id: string } }).data.id;
  };
  const id = await create(url(cover));
  await create(url(shared));

  await edit(id, { title: "Só o título" }, ana);
  expect(await isStored(cover)).toBe(true);
  await edit(id, { cover_url: url(shared) }, ana);
  expect(await isStored(cover)).toBe(false);
  expect(await isStored(question)).toBe(true);
  await edit(id, { cover_url: url(next) }, ana);
  expect(await isStored(shared)).toBe(true);
  expect(await isStored(next)).toBe(true);
});
