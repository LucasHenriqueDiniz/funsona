import { expect, test } from "vitest";
import { exploreCategories, isCategoryIndexable } from "./explore-categories";

const music = exploreCategories.find(({ slug }) => slug === "music")!;

test.each([[0, false], [2, false], [3, true]])("a category with %i quizzes is offered to Google: %s", (count, offered) => {
  const catalogue = [...Array.from({ length: count }, () => ({ tags: ["Música"] })), { tags: ["Filmes"] }];
  expect(isCategoryIndexable(catalogue, music)).toBe(offered);
});
