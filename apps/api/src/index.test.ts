import { expect, test } from "vitest";
import { quizBody, useTestApi } from "./test/api.js";

const api = useTestApi();

test("a signed-in user creates a quiz and anyone reads it", async () => {
  const ana = await api.createUser();
  const created = await api.request("/api/quizzes", { method: "POST", as: ana, json: quizBody() });
  expect(created.status).toBe(201);
  const { data } = (await created.json()) as { data: { slug: string } };

  const read = await api.request(`/api/quizzes/${data.slug}`);
  expect(await read.json()).toMatchObject({ success: true, data: { title: "Que café é você?", author_id: ana.id } });
});

test("a route that needs a user answers 401 to a visitor", async () => {
  expect((await api.request("/api/users/me/stats")).status).toBe(401);
});
