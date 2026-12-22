import { expect, test } from "vitest";
import { nextStreak, streakOn } from "./streak.js";

test.each([
  ["yesterday", "2026-12-21", 4],
  ["two days ago", "2026-12-20", 1],
  ["never", null, 1],
])("a play after one %s", (_, last, streak) => {
  expect(nextStreak(last, 3, "2026-12-22")).toBe(streak);
});

test("the day before the 1st is the last of the month before", () => {
  expect(nextStreak("2028-02-29", 3, "2028-03-01")).toBe(4);
  expect(nextStreak("2026-12-31", 3, "2027-01-01")).toBe(4);
});

test.each([
  ["today", "2026-12-22", 3],
  ["yesterday", "2026-12-21", 3],
  ["two days ago", "2026-12-20", 0],
  ["never", null, 0],
])("the streak of someone who last played %s", (_, last, streak) => {
  expect(streakOn(last, 3, "2026-12-22")).toBe(streak);
});
