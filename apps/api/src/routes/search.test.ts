import { beforeEach, expect, test } from "vitest";
import { useTestApi } from "../test/api.js";

const api = useTestApi();

beforeEach(async () => {
  const ana = await api.createUser();
  const add = async (title: string, description: string | null, tags: string[], listed = 1) => {
    const { id } = await api.createQuiz(ana);
    await api.env.DB.prepare("UPDATE quizzes SET title = ?, description = ?, tags = ?, ads_eligible = ? WHERE id = ?")
      .bind(title, description, JSON.stringify(tags), listed, id)
      .run();
  };
  await add("Qual personagem de Naruto é a sua alma gêmea?", "Descubra com quem você combina.", ["anime"]);
  await add("Que herói é VOCÊ?", null, ["super-heróis"]);
  await add("Que café combina com seu dia?", "Do expresso ao coado.", ["comida"]);
  await add("Herói fora da lista", null, ["super-heróis"], 0);
});

async function find(query: string) {
  const response = await api.request(`/api/quizzes?${query}`);
  expect(response.status).toBe(200);
  const { data, meta } = (await response.json()) as { data: { title: string }[]; meta: { total: number } };
  expect(meta.total).toBe(data.length);
  return data.map((quiz) => quiz.title.split(" ")[1]).sort();
}
const search = (text: string) => find(`search=${encodeURIComponent(text)}`);

test.each([
  ["voce", ["herói", "personagem"]],
  ["você", ["herói", "personagem"]],
  ["HEROI", ["herói"]],
  ["herois", ["herói"]],
  ["alma naruto", ["personagem"]],
  ["Qual personagem de Naruto e a sua alma gemea", ["personagem"]],
  ["comida", ["café"]],
  ["naruto café", []],
  ["C++", []],
  ["em com", []],
  ["100%", []],
  ["???", []],
])("a search for %s", async (text, found) => {
  expect(await search(text)).toEqual(found);
});

test("a long search or tag is not an error", async () => {
  expect(await search("a".repeat(200))).toEqual([]);
  expect(await search("ç".repeat(200))).toEqual([]);
  expect(await find(`tag=${"a".repeat(200)}`)).toEqual([]);
});

test("a tag is matched whole", async () => {
  expect(await find("tag=Anime")).toEqual(["personagem"]);
  expect(await find("tag=ani")).toEqual([]);
  expect(await find(`tag=${encodeURIComponent("SUPER-HERÓIS")}`)).toEqual(["herói"]);
  expect(await find(`tag=${encodeURIComponent("super-heróis")}`)).toEqual(["herói"]);
});

test("recommendations follow the tags of the quizzes played, however long a tag is", async () => {
  const bia = await api.createUser();
  const long = "tag comprida ".repeat(10).trim();
  const quizzes = await api.env.DB.prepare("SELECT id FROM quizzes WHERE ads_eligible = 1 ORDER BY title").all<{ id: string }>();
  const [played, sameTag] = quizzes.results;
  await api.env.DB.prepare("UPDATE quizzes SET tags = ?, attempts_count = 0 WHERE id IN (?, ?)")
    .bind(JSON.stringify([long]), played.id, sameTag.id)
    .run();
  await api.env.DB.prepare("UPDATE quizzes SET attempts_count = 9 WHERE id NOT IN (?, ?)").bind(played.id, sameTag.id).run();
  await api.request(`/api/quizzes/${played.id}/results`, {
    method: "POST",
    as: bia,
    json: { result_type: "TRIVIA_SUM", result_value: "0/5" },
  });

  const response = await api.request("/api/quizzes/recommended/for-me", { as: bia });
  const { data, meta } = (await response.json()) as { data: { id: string }[]; meta: { based_on_tags: string[] } };
  expect(meta.based_on_tags).toEqual([long]);
  expect(data[0].id).toBe(sameTag.id);
});
