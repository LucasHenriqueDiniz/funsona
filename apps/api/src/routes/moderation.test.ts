import { beforeEach, expect, test } from "vitest";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let admin: TestUser;
let author: TestUser;
let bia: TestUser;
let caio: TestUser;
let quiz: { id: string; slug: string };

beforeEach(async () => {
  [admin, author, bia, caio] = [await api.createUser(), await api.createUser(), await api.createUser(), await api.createUser()];
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(admin.id).run();
  quiz = await api.createQuiz(author);
});

const report = (as: TestUser, path = quiz.id) => api.request(`/api/quizzes/${path}/report`, { method: "POST", as, json: {} });
const dismiss = (ids: string[], as?: TestUser) => api.request("/api/moderation/reports/dismiss", { method: "POST", as, json: { ids } });

async function queue() {
  const response = await api.request("/api/moderation/reports", { as: admin });
  return ((await response.json()) as { data: { id: string; target_id: string }[] }).data;
}

test("dismissed reports leave the queue and the quiz stays online", async () => {
  await report(bia);
  await report(caio);
  expect((await dismiss((await queue()).map((r) => r.id), admin)).status).toBe(200);

  expect(await queue()).toEqual([]);
  expect((await api.request(`/api/quizzes/${quiz.slug}`)).status).toBe(200);
  await report(bia);
  expect(await queue()).toHaveLength(1);
});

test("a report the moderator has not seen stays in the queue", async () => {
  await report(bia);
  const seen = (await queue()).map((r) => r.id);
  await report(caio);
  await dismiss(seen, admin);
  await dismiss(seen, admin);

  const left = await queue();
  expect(left).toHaveLength(1);
  expect(seen).not.toContain(left[0].id);
});

test("a comment stays when its report is dismissed, and its reports go when it is deleted", async () => {
  const comments = `/api/quizzes/${quiz.slug}/comments`;
  const sent = await api.request(comments, { method: "POST", as: bia, json: { content: "Adorei" } });
  const { id } = ((await sent.json()) as { data: { id: string } }).data;

  await report(caio, `${quiz.slug}/comments/${id}`);
  await dismiss((await queue()).map((r) => r.id), admin);
  expect(await queue()).toEqual([]);
  expect(await (await api.request(comments)).text()).toContain("Adorei");

  await report(caio, `${quiz.slug}/comments/${id}`);
  expect(await queue()).toHaveLength(1);
  await api.request(`${comments}/${id}`, { method: "DELETE", as: bia });
  expect(await queue()).toEqual([]);
});

test("only an admin dismisses a report", async () => {
  await report(bia);
  const ids = (await queue()).map((r) => r.id);

  expect((await dismiss(ids)).status).toBe(401);
  expect((await dismiss(ids, author)).status).toBe(403);
  expect((await dismiss([], admin)).status).toBe(400);
  expect(await queue()).toHaveLength(1);
});
