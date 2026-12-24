import { beforeEach, expect, test } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();
let ana: TestUser;
let bia: TestUser;
let quiz: { id: string; slug: string };
beforeEach(async () => {
  [ana, bia] = [await api.createUser(), await api.createUser()];
  quiz = await api.createQuiz(ana);
});

type Listed = { id: string; content: string; parent_id: string | null; likes: number; liked: boolean; user: { id: string; is_premium: boolean; level: number } };
const at = (path = "") => `/api/quizzes/${quiz.slug}/comments${path}`;
async function say(as: TestUser, content: string, parent_id?: string) {
  const response = await api.request(at(), { method: "POST", as, json: { content, parent_id } });
  return { status: response.status, comment: ((await response.json()) as { data: Listed }).data };
}
async function list(as?: TestUser) {
  const { data, meta } = (await (await api.request(at(), { as })).json()) as { data: Listed[]; meta: { total: number } };
  return { comments: data, total: meta.total };
}

test("answers hang from the comment, one level deep, and come after the page", async () => {
  const { comment } = await say(ana, "primeiro");
  const { comment: answer } = await say(bia, "resposta", comment.id);
  const { comment: deeper } = await say(ana, "resposta da resposta", answer.id);
  await say(bia, "segundo");
  expect(answer.parent_id).toBe(comment.id);
  expect(deeper.parent_id).toBe(comment.id);

  const { comments, total } = await list();
  expect(total).toBe(4);
  expect(comments.filter(({ parent_id }) => !parent_id).map(({ content }) => content)).toEqual(["segundo", "primeiro"]);
  expect(comments.slice(2).map(({ content }) => content)).toEqual(["resposta", "resposta da resposta"]);
});

test("a page says when there is another, and brings only the answers to its own comments", async () => {
  const { comment } = await say(ana, "antigo");
  await say(bia, "resposta ao antigo", comment.id);
  await api.env.DB.prepare("UPDATE quiz_comments SET created_at = '2026-01-01T00:00:00.000Z' WHERE id = ?").bind(comment.id).run();
  await say(bia, "novo");
  const page = async (n: number) => (await (await api.request(at(`?limit=1&page=${n}`))).json()) as { data: Listed[]; meta: { more: boolean; total: number } };
  const [first, second] = [await page(1), await page(2)];
  expect(first).toMatchObject({ data: [{ content: "novo" }], meta: { more: true, total: 3 } });
  expect(first.data).toHaveLength(1);
  expect(second).toMatchObject({ data: [{ content: "antigo" }, { content: "resposta ao antigo" }], meta: { more: false } });
});

test("an answer to a comment of another quiz is refused", async () => {
  const { comment } = await say(ana, "aqui");
  quiz = await api.createQuiz(ana);
  expect((await say(bia, "perdida", comment.id)).status).toBe(404);
});

test("a like counts once, and is the person's own to take back", async () => {
  const { comment } = await say(ana, "curte");
  const like = (as?: TestUser, method = "POST") => api.request(at(`/${comment.id}/like`), { method, as });
  expect((await like()).status).toBe(401);
  await like(bia);
  await like(bia);
  await like(ana);
  expect((await list(bia)).comments[0]).toMatchObject({ likes: 2, liked: true });
  await like(bia, "DELETE");
  expect((await list(bia)).comments[0]).toMatchObject({ likes: 1, liked: false });
  expect((await list()).comments[0]).toMatchObject({ likes: 1, liked: false });
  expect((await api.request(at("/nao-existe/like"), { method: "POST", as: bia })).status).toBe(404);
});

test("a comment that is hidden or deleted takes its answers with it, and their reports close", async () => {
  const { comment } = await say(ana, "some");
  const { comment: answer } = await say(bia, "junto", comment.id);
  await api.env.DB.prepare("UPDATE quiz_comments SET hidden = 1 WHERE id = ?").bind(comment.id).run();
  expect(await list()).toEqual({ comments: [], total: 0 });

  await api.request(at(`/${answer.id}/report`), { method: "POST", as: ana, json: {} });
  expect((await api.request(at(`/${comment.id}`), { method: "DELETE", as: bia })).status).toBe(403);
  expect((await api.request(at(`/${comment.id}`), { method: "DELETE", as: ana })).status).toBe(200);
  expect(await api.env.DB.prepare("SELECT count(*) AS n FROM quiz_comments").first("n")).toBe(0);
  expect(await api.env.DB.prepare("SELECT resolved_action FROM content_reports").first("resolved_action")).toBe("deleted");
});

test("an admin deletes only their own comments, and hides the ones of others, which come back", async () => {
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(ana.id).run();
  const { comment: theirs } = await say(bia, "da bia");
  const { comment: own } = await say(ana, "da ana");
  const remove = async (id: string, as: TestUser) => (await api.request(at(`/${id}`), { method: "DELETE", as })).status;
  const shown = async () => (await list()).comments.map(({ content }) => content).sort();

  expect(await remove(theirs.id, ana)).toBe(403);
  expect(await shown()).toEqual(["da ana", "da bia"]);
  expect(await remove(own.id, ana)).toBe(200);
  expect(await shown()).toEqual(["da bia"]);

  const hidden = await api.request("/api/moderation/actions", { method: "POST", as: ana, json: { action: "hide", target_type: "comment", target_id: theirs.id } });
  const { action_id } = ((await hidden.json()) as { data: { action_id: string } }).data;
  expect(await shown()).toEqual([]);
  await api.request(`/api/moderation/actions/${action_id}/undo`, { method: "POST", as: ana });
  expect(await shown()).toEqual(["da bia"]);
  expect(await remove(theirs.id, bia)).toBe(200);
  expect(await shown()).toEqual([]);
});
