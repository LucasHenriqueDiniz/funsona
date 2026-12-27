import { describe, expect, test } from "vitest";
import { useTestApi } from "../test/api.js";

const api = useTestApi();

describe("a broken JSON body is the caller's error, not the server's", () => {
  test.each([
    ["POST", () => "/api/quizzes"],
    ["PATCH", (quiz: { id: string }) => `/api/quizzes/${quiz.id}`],
    ["POST", (quiz: { id: string }) => `/api/quizzes/${quiz.id}/results`],
    ["POST", (quiz: { slug: string }) => `/api/quizzes/${quiz.slug}/comments`],
    ["PATCH", () => "/api/users/me"],
  ])("%s %s", async (method, path) => {
    const ana = await api.createUser();
    const quiz = await api.createQuiz(ana);
    const response = await api.request(path(quiz), { method, as: ana, body: "{" });
    expect(response.status).toBe(400);
  });
});

test.each(["/api/quizzes", "/api/quizzes/:slug/comments", "/api/leaderboard", "/api/leaderboard?window=weekly"])(
  "a page number too big for the database is an empty page: %s",
  async (path) => {
    const ana = await api.createUser();
    const quiz = await api.createQuiz(ana);
    const url = path.replace(":slug", quiz.slug);
    const response = await api.request(`${url}${url.includes("?") ? "&" : "?"}page=99999999999999999999`);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true, data: [] });
  }
);

test("liking a quiz that does not exist is a 404", async () => {
  const ana = await api.createUser();
  const missing = await api.request("/api/quizzes/nao-existe/like", { method: "POST", as: ana });
  expect(missing.status).toBe(404);

  const quiz = await api.createQuiz(ana);
  expect((await api.request(`/api/quizzes/${quiz.id}/like`, { method: "POST", as: ana })).status).toBe(200);
});
