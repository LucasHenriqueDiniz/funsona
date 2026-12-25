import { beforeEach, expect, test } from "vitest";
import { deleteUnusedPictures, hasRoomFor, MAX_BYTES } from "../lib/user-pictures.js";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let ana: TestUser;

beforeEach(async () => {
  ana = await api.createUser();
});

const store = (path: string) => api.env.QUIZ_IMAGES.put(path, "picture");
const isStored = async (path: string) => (await api.env.QUIZ_IMAGES.head(path)) !== null;
const url = (path: string) => `https://api.funsona.com/media/quiz-images/${path}`;
const inDays = (days: number, since = 0) => deleteUnusedPictures(api.env, { now: Date.now() + days * 864e5, since });
const send = (file: File, as = ana) => {
  const body = new FormData();
  body.append("file", file);
  return api.request("/media/quiz-images/upload", { method: "POST", as, body });
};

test("a picture that no quiz uses goes after thirty days, and not before", async () => {
  await store(`${ana.id}/left.webp`);
  expect(await inDays(29)).toBe(0);
  expect(await inDays(31)).toBe(1);
  expect(await isStored(`${ana.id}/left.webp`)).toBe(false);
});

test("a picture that anything shows stays", async () => {
  const bia = await api.createUser();
  const paths = ["cover", "question", "scene", "copied", "face"].map((name) => `${ana.id}/${name}.webp`);
  for (const path of paths) await store(path);
  const quiz = await api.createQuiz(ana);
  await api.env.DB.prepare("UPDATE quizzes SET cover_url = ?, content = json_set(content, '$.questions[0].image_url', ?), settings = json_object('scene', ?) WHERE id = ?")
    .bind(url(paths[0]), url(paths[1]), url(paths[2]), quiz.id)
    .run();
  const copy = await api.createQuiz(bia);
  await api.env.DB.prepare("UPDATE quizzes SET cover_url = ? WHERE id = ?").bind(url(paths[3]), copy.id).run();
  await api.env.DB.prepare("UPDATE profiles SET avatar_url = ? WHERE id = ?").bind(url(paths[4]), bia.id).run();

  expect(await inDays(31)).toBe(0);
  for (const path of paths) expect(await isStored(path)).toBe(true);
});

test("the site's own pictures, folders of nobody and what was there before the cleaning stay", async () => {
  await store("editorial/some-quiz/cover.webp");
  await store("5f0c6a52-0000-4000-8000-000000000000/old.webp");
  await store(`${ana.id}/before.webp`);
  expect(await inDays(31, Date.now() + 864e5)).toBe(0);
  await inDays(31);
  expect(await isStored("editorial/some-quiz/cover.webp")).toBe(true);
  expect(await isStored("5f0c6a52-0000-4000-8000-000000000000/old.webp")).toBe(true);
  expect(await isStored(`${ana.id}/before.webp`)).toBe(false);
});

test("each account has its room, and the one that is full hears why", async () => {
  expect((await send(new File(["picture"], "a.webp", { type: "image/webp" }))).status).toBe(200);
  expect(await hasRoomFor(api.env, ana.id, MAX_BYTES - 7)).toBe(true);
  expect(await hasRoomFor(api.env, ana.id, MAX_BYTES - 6)).toBe(false);
  expect(await hasRoomFor(api.env, (await api.createUser()).id, MAX_BYTES)).toBe(true);

  const bucket = api.env.QUIZ_IMAGES;
  api.env.QUIZ_IMAGES = { list: async () => ({ objects: [{ size: MAX_BYTES }], truncated: false }) } as unknown as R2Bucket;
  try {
    const full = await send(new File(["picture"], "a.webp", { type: "image/webp" }));
    expect(full.status).toBe(409);
    expect(((await full.json()) as { error: string }).error).toContain("200 MB");
  } finally {
    api.env.QUIZ_IMAGES = bucket;
  }
});
