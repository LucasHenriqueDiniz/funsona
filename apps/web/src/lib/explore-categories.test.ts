import { expect, test } from "vitest";
import { categoryOf } from "./categories";
import { exploreCategories, isCategoryIndexable, quizMatchesCategory } from "./explore-categories";

const named = (name: string) => exploreCategories.find(({ slug }) => slug === name)!;
const music = named("music");

test.each([[0, false], [2, false], [3, true]])("a category with %i quizzes is offered to Google: %s", (count, offered) => {
  const catalogue = [...Array.from({ length: count }, () => ({ tags: ["Música"] })), { tags: ["Filmes"] }];
  expect(isCategoryIndexable(catalogue, music)).toBe(offered);
});

test("only what has a right answer is trivia or knowledge", () => {
  const curious = { type: "PERSONALITY", tags: ["Personalidade", "Curiosidades", "Conhecimentos"] };
  expect(categoryOf(curious).slug).toBe("personality");
  expect(["trivia", "knowledge", "personality"].map((slug) => quizMatchesCategory(curious, named(slug)))).toEqual([false, false, true]);

  const flags = { type: "TRIVIA", tags: ["Conhecimentos", "Curiosidades"] };
  expect(categoryOf(flags).slug).toBe("knowledge");
  expect(["trivia", "knowledge", "personality"].map((slug) => quizMatchesCategory(flags, named(slug)))).toEqual([true, true, false]);
  // Trivia by its type, whatever its tags say.
  expect(quizMatchesCategory({ type: "TRIVIA", tags: ["Anime"] }, named("trivia"))).toBe(true);
});
