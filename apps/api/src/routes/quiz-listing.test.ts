import { isListed, isOfficial, SEED_AUTHOR_ID, showsAds } from "@funsona/shared";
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

test("a quiz about somebody else's work, or of a user who did not answer, is in the lists once approved and never has ads", async () => {
  const ana = await api.createUser();
  await api.env.DB.prepare("INSERT INTO profiles (id, clerk_user_id, handle, display_name) VALUES (?1, 'seed', 'seed', 'Equipe')").bind(SEED_AUTHOR_ID).run();
  const quizzes = [
    { slug: "dela", others_work: false, author_id: ana.id, ads: true, official: false },
    { slug: "de-outro", others_work: true, author_id: ana.id, ads: false, official: false },
    { slug: "sem-resposta", others_work: null, author_id: ana.id, ads: false, official: false },
    { slug: "catalogo", others_work: null, author_id: SEED_AUTHOR_ID, ads: true, official: false },
    { slug: "nosso", others_work: false, author_id: SEED_AUTHOR_ID, ads: true, official: true },
    { slug: "nosso-de-marca", others_work: true, author_id: SEED_AUTHOR_ID, ads: false, official: false },
  ];
  for (const { slug, others_work, author_id } of quizzes) {
    const { id } = await api.createQuiz(ana);
    await api.env.DB.prepare("UPDATE quizzes SET slug = ?, ads_eligible = 1, others_work = ?, author_id = ? WHERE id = ?").bind(slug, others_work, author_id, id).run();
  }
  const slugs = async (path: string, as?: typeof ana) => ((await (await api.request(path, { as })).json()) as Listing).data.map(({ slug }) => slug).sort();
  const all = ["catalogo", "de-outro", "dela", "nosso", "nosso-de-marca", "sem-resposta"];
  expect(await slugs("/api/quizzes")).toEqual(all);
  expect(await slugs("/api/quizzes?search=caf%C3%A9")).toEqual(all);
  expect(await slugs("/api/quizzes/recommended/for-me", ana)).toEqual(all);

  // The page still opens, and what the API sends is enough for it to know.
  for (const { slug, others_work, ads, official } of quizzes) {
    const { data } = (await (await api.request(`/api/quizzes/${slug}`)).json()) as { data: { others_work: boolean | null; ads_eligible: boolean; author_id: string } };
    expect([slug, data.others_work, isListed(data), showsAds(data), isOfficial(data)]).toEqual([slug, others_work, true, ads, official]);
    expect([isListed({ ...data, ads_eligible: false }), showsAds({ ...data, ads_eligible: false })]).toEqual([false, false]);
  }
});

test("a list has the quizzes of one language, and Portuguese when nobody says which", async () => {
  const ana = await api.createUser();
  for (const [slug, language, plays] of [["praia", "pt", 1], ["serra", "pt", 9], ["beach", "en", 5], ["mountain", "en", 0], ["playa", "es", 7]] as const) {
    const { id } = await api.createQuiz(ana);
    await api.env.DB.prepare("UPDATE quizzes SET slug = ?, title = ?, tags = '[\"viagem\"]', language = ?, attempts_count = ?, ads_eligible = 1 WHERE id = ?").bind(slug, `Quiz ${slug}`, language, plays, id).run();
  }
  const list = async (path: string, as?: typeof ana) => {
    const { data, meta } = (await (await api.request(path, { as })).json()) as Listing;
    return [data.map(({ slug }) => slug).sort(), meta.total];
  };
  for (const [asked, slugs] of [["", ["praia", "serra"]], ["lang=pt", ["praia", "serra"]], ["lang=en", ["beach", "mountain"]], ["lang=es", ["playa"]], ["lang=xx", ["praia", "serra"]]] as const) {
    expect([asked, ...(await list(`/api/quizzes?${asked}`))]).toEqual([asked, slugs, slugs.length]);
    expect([asked, ...(await list(`/api/quizzes?tag=viagem&search=quiz&${asked}`))]).toEqual([asked, slugs, slugs.length]);
    expect([asked, (await list(`/api/quizzes/recommended/for-me?${asked}`, ana))[0]]).toEqual([asked, slugs]);
  }
  expect(await list("/api/quizzes?lang=en&min_attempts=1&sort=plays")).toEqual([["beach"], 1]);

  // Its own address opens it for everybody.
  expect((await api.request("/api/quizzes/beach")).status).toBe(200);
});
