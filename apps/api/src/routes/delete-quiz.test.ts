import { beforeEach, expect, test } from "vitest";
import { quizBody, useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let ana: TestUser;

beforeEach(async () => {
  ana = await api.createUser();
});

const url = (path: string) => `https://api.funsona.com/media/quiz-images/${path}`;
const isStored = async (path: string) => (await api.env.QUIZ_IMAGES.head(path)) !== null;

async function store(...paths: string[]) {
  for (const path of paths) await api.env.QUIZ_IMAGES.put(path, "picture");
}

/** A quiz of `author` with one picture as the cover and another in a question. */
async function createQuiz(author: TestUser, cover: string, question: string) {
  const { id } = await api.createQuiz(author);
  const content = quizBody().content;
  Object.assign(content.questions[0], { image_url: url(question) });
  await api.env.DB.prepare("UPDATE quizzes SET cover_url = ?, content = ? WHERE id = ?")
    .bind(url(cover), JSON.stringify(content), id)
    .run();
  return id;
}

const remove = async (id: string, as?: TestUser) => (await api.request(`/api/quizzes/${id}`, { method: "DELETE", as })).status;

test("only the author deletes a quiz, and only once", async () => {
  const { id, slug } = await api.createQuiz(ana);
  expect(await remove(id)).toBe(401);
  expect(await remove(id, await api.createUser())).toBe(403);
  expect((await api.request(`/api/quizzes/${slug}`)).status).toBe(200);

  expect(await remove(id, ana)).toBe(200);
  expect((await api.request(`/api/quizzes/${slug}`)).status).toBe(404);
  expect(await remove(id, ana)).toBe(404);
});

test("the quiz's pictures leave the public bucket with it", async () => {
  const [cover, question] = [`${ana.id}/cover.png`, `${ana.id}/question.png`];
  await store(cover, question);

  await remove(await createQuiz(ana, cover, question), ana);

  expect(await isStored(cover)).toBe(false);
  expect(await isStored(question)).toBe(false);
});

test("a picture that is someone else's, editorial or in another quiz stays", async () => {
  const other = await api.createUser();
  const [theirs, editorial, shared] = [`${other.id}/a.png`, "editorial/some-quiz/b.png", `${ana.id}/c.png`];
  await store(theirs, editorial, shared);
  const last = await createQuiz(ana, shared, editorial);

  await remove(await createQuiz(ana, shared, theirs), ana);
  expect(await isStored(theirs)).toBe(true);
  expect(await isStored(shared)).toBe(true);

  await remove(last, ana);
  expect(await isStored(shared)).toBe(false);
  expect(await isStored(editorial)).toBe(true);
});
