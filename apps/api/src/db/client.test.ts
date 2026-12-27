import { expect, test } from "vitest";
import { calculateLevel, xpOfLevel } from "@funsona/shared";

test.each([
  [0, 1],
  [49, 1],
  [50, 2],
  [199, 2],
  [200, 3],
])("%i XP is level %i", (xp, level) => {
  expect(calculateLevel(xp)).toBe(level);
});

test("a level starts at the XP that xpOfLevel says", () => {
  for (let level = 2; level <= 60; level++) {
    expect(calculateLevel(xpOfLevel(level))).toBe(level);
    expect(calculateLevel(xpOfLevel(level) - 1)).toBe(level - 1);
  }
});
