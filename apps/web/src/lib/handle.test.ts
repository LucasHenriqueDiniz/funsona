import { describe, expect, test } from "vitest";
import { HandleSchema, isNeutralHandle, neutralHandle, showsEmail } from "@funsona/shared";

test.each([
  ["maria_silva88", "maria.silva88@example.com", true],
  ["maria_silva88_x1y2", "maria.silva88@example.com", true],
  ["mariasilva88", "Maria.Silva88@example.com", true],
  ["bia_quiz", "maria.silva88@example.com", false],
  // Too short to say anything.
  ["ana_quiz", "ana@example.com", false],
  ["bia_quiz", null, false],
])("%s, of %s, shows the email: %s", (handle, email, shows) => expect(showsEmail(handle, email)).toBe(shows));

describe("a chosen address", () => {
  test.each([["Maria_Quiz", "maria_quiz"], ["1234a", "1234a"], ["_bia_quiz_", "bia_quiz"]])("%s is kept as %s", (typed, kept) => expect(HandleSchema.parse(typed)).toBe(kept));
  test.each(["abc", "1234", "maria quiz", "maria.quiz", "joão_quiz", "a___", "a".repeat(31), ""])("%s is refused", (typed) => expect(HandleSchema.safeParse(typed).success).toBe(false));
});

test("an address that says nothing can be told from the others", () => {
  expect(isNeutralHandle(neutralHandle())).toBe(true);
  expect(neutralHandle()).not.toBe(neutralHandle());
  expect(isNeutralHandle("fun_house")).toBe(false);
});
