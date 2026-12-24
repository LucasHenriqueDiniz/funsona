import { isListed, showsAds } from "@funsona/shared";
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

test("a quiz about somebody else's work stays out of every list, even approved, and its page still opens", async () => {
  const ana = await api.createUser();
  for (const [slug, others] of [["dela", 0], ["de-outro", 1], ["sem-resposta", null]] as const) {
    const { id } = await api.createQuiz(ana);
    await api.env.DB.prepare("UPDATE quizzes SET slug = ?, ads_eligible = 1, others_work = ? WHERE id = ?").bind(slug, others, id).run();
  }
  const slugs = async (path: string, as?: typeof ana) => ((await (await api.request(path, { as })).json()) as Listing).data.map(({ slug }) => slug).sort();
  for (const path of ["/api/quizzes", "/api/quizzes?search=caf%C3%A9"]) expect(await slugs(path)).toEqual(["dela", "sem-resposta"]);
  expect(await slugs("/api/quizzes/recommended/for-me", ana)).toEqual(["dela", "sem-resposta"]);

  const page = (await (await api.request("/api/quizzes/de-outro")).json()) as { data: object };
  expect(page.data).toMatchObject({ others_work: true, ads_eligible: true });
  expect(isListed({ ads_eligible: true, others_work: true })).toBe(false);
  expect(showsAds({ ads_eligible: true, others_work: true })).toBe(false);
  expect([showsAds({ ads_eligible: true, others_work: null }), isListed({ ads_eligible: true, others_work: null })]).toEqual([true, true]);
});
