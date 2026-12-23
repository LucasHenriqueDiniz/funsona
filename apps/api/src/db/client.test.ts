import { expect, test } from "vitest";
import { calculateLevel } from "./client.js";

test.each([
  [0, 1],
  [49, 1],
  [50, 2],
  [199, 2],
  [200, 3],
])("%i XP is level %i", (xp, level) => {
  expect(calculateLevel(xp)).toBe(level);
});
