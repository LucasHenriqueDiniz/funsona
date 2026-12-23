import { expect, test } from "vitest";
import { dayInBrazil, rankingEnd, rankingStart } from "@funsona/shared";

test("the day turns at midnight in Brasília, not at 21h", () => {
  expect(dayInBrazil(new Date("2026-12-23T02:59:59Z"))).toBe("2026-12-22");
  expect(dayInBrazil(new Date("2026-12-23T03:00:00Z"))).toBe("2026-12-23");
});

test.each([
  ["weekly", "Sunday 23h", "2026-12-21T02:00:00Z", "2026-12-14T03:00:00.000Z"],
  ["weekly", "Monday 0h", "2026-12-21T03:00:00Z", "2026-12-21T03:00:00.000Z"],
  ["weekly", "a week that crosses the year", "2027-01-02T12:00:00Z", "2026-12-28T03:00:00.000Z"],
  ["monthly", "the last day, 22h", "2027-01-01T01:00:00Z", "2026-12-01T03:00:00.000Z"],
  ["monthly", "the 1st, 0h", "2027-01-01T03:00:00Z", "2027-01-01T03:00:00.000Z"],
  ["monthly", "in summer time, when Brazil had it", "2018-12-15T12:00:00Z", "2018-12-01T02:00:00.000Z"],
])("the %s ranking on %s", (window, _, now, start) => {
  expect(rankingStart(window, new Date(now))).toBe(start);
});

test.each([
  ["weekly", "Sunday 23h", "2026-12-21T02:00:00Z", "2026-12-21T03:00:00.000Z"],
  ["weekly", "Monday 0h", "2026-12-21T03:00:00Z", "2026-12-28T03:00:00.000Z"],
  ["monthly", "a day in December", "2026-12-23T12:00:00Z", "2027-01-01T03:00:00.000Z"],
  ["monthly", "the last day, 22h", "2027-02-01T01:00:00Z", "2027-02-01T03:00:00.000Z"],
])("the %s ranking on %s ends", (window, _, now, end) => {
  expect(rankingEnd(window, new Date(now))).toBe(end);
});

test("the all-time ranking has no start and no end", () => {
  expect(rankingStart("all_time", new Date())).toBeNull();
  expect(rankingEnd("all_time", new Date())).toBeNull();
});
