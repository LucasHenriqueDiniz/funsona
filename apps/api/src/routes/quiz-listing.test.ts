import { expect, test } from "vitest";
import { useTestApi } from "../test/api.js";

const api = useTestApi();

type Listing = { data: { slug: string; author?: { handle: string } }[]; meta: { total: number } };

test("a page of the listing carries each quiz's own author, and the total of all pages", async () => {
  const [ana, bia] = [await api.createUser(), await api.createUser()];
  const authors = [ana, bia, ana];
  for (const [index, author] of authors.entries()) {
    const { id } = await api.createQuiz(author);
    await api.env.DB.prepare("UPDATE quizzes SET slug = ?, ads_eligible = 1, likes_count = ? WHERE id = ?")
      .bind(`quiz-${index}`, 10 - index, id)
      .run();
  }
  const { results } = await api.env.DB.prepare("SELECT id, handle FROM profiles").all<{ id: string; handle: string }>();
  const handleOf = (id: string) => results.find((profile) => profile.id === id)?.handle;

  const pages: Listing[] = [];
  for (const page of [1, 2, 3]) pages.push((await (await api.request(`/api/quizzes?sort=likes&limit=2&page=${page}`)).json()) as Listing);

  expect(pages.map(({ data }) => data.map(({ slug }) => slug))).toEqual([["quiz-0", "quiz-1"], ["quiz-2"], []]);
  expect(pages.map(({ meta }) => meta.total)).toEqual([3, 3, 3]);
  expect(pages.flatMap(({ data }) => data.map(({ author }) => author?.handle))).toEqual(authors.map(({ id }) => handleOf(id)));

  const one = (await (await api.request("/api/quizzes/quiz-1")).json()) as { data: { author?: { handle: string } } };
  expect(one.data.author?.handle).toBe(handleOf(bia.id));
  expect((await api.request("/api/quizzes/none")).status).toBe(404);
});
