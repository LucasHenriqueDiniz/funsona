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

test("an author's edit takes the approval for ads away, and an admin's keeps it", async () => {
  const [ana, admin] = [await api.createUser(), await api.createUser()];
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(admin.id).run();
  const [{ id }, own] = [await api.createQuiz(ana), await api.createQuiz(admin)];
  await api.env.DB.prepare("UPDATE quizzes SET ads_eligible = 1").run();
  const approved = async (quiz: string) => (await api.env.DB.prepare("SELECT ads_eligible FROM quizzes WHERE id = ?").bind(quiz).first<{ ads_eligible: number }>())!.ads_eligible;

  expect((await edit(id, { title: "Outro", ads_eligible: true }, ana)).status).toBe(200);
  expect(await approved(id)).toBe(0);
  expect((await edit(own.id, { title: "Outro" }, admin)).status).toBe(200);
  expect(await approved(own.id)).toBe(1);
});

test("an edit with no field that an author can change is refused, and changes nothing", async () => {
  const ana = await api.createUser();
  const { id } = await api.createQuiz(ana);
  const row = () => api.env.DB.prepare("SELECT * FROM quizzes WHERE id = ?").bind(id).first();
  const before = await row();
  for (const json of [{}, { ads_eligible: true }, { author_id: "outro" }]) expect((await edit(id, json, ana)).status).toBe(400);
  expect(await row()).toEqual(before);
});
