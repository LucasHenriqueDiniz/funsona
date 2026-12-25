import { expect, test } from "vitest";
import { joinStreaks, NO_STREAK, playOn, streakOn, type StreakState } from "@funsona/shared";

// 2026-12-21 is a Monday.
const played = (...days: number[]) => days.reduce((state, day) => playOn(state, `2026-12-${String(day).padStart(2, "0")}`), NO_STREAK);
const on = (state: StreakState, day: number) => streakOn(state, `2026-12-${String(day).padStart(2, "0")}`);
const drawn = (state: StreakState, day: number) => on(state, day).week.map(({ state: mark, day: date }) => `${mark} ${Number(date.slice(8))}`);

test("each day with a play is one more, and a second play is not", () => {
  expect(played(21, 22, 22, 23)).toEqual({ days: 3, best: 3, last: "2026-12-23", run: "PPP" });
});

test("the day before the 1st is the last of the month before", () => {
  expect(playOn({ days: 3, best: 3, last: "2028-02-29", run: "PPP" }, "2028-03-01").days).toBe(4);
  expect(playOn({ days: 3, best: 3, last: "2026-12-31", run: "PPP" }, "2027-01-01").days).toBe(4);
});

test("the shield holds one day a week, and is back on Monday", () => {
  expect(played(21, 23)).toMatchObject({ days: 2, run: "PSP" });
  expect(played(21, 23, 25)).toMatchObject({ days: 1, best: 2, run: "P" });
  // The 27th is Sunday, of the same week, and the 28th is Monday.
  expect(played(21, 23, 24, 25, 26, 28).days).toBe(1);
  expect(played(21, 23, 24, 25, 26, 27, 29)).toMatchObject({ days: 7, run: "SPPPPPSP".slice(-7) });
});

test("two missed days are more than a shield", () => {
  expect(played(21, 24)).toMatchObject({ days: 1, best: 1 });
});

test("what the streak is worth on a day", () => {
  const three = played(20, 21, 22);
  expect(on(three, 22)).toMatchObject({ days: 3, today: true, held: false, shield: true });
  expect(on(three, 23)).toMatchObject({ days: 3, today: false, held: false, shield: true });
  expect(on(three, 24)).toMatchObject({ days: 3, today: false, held: true, shield: false });
  expect(on(three, 25)).toMatchObject({ days: 0, best: 3, today: false, held: false, shield: true });
  expect(on(NO_STREAK, 25)).toMatchObject({ days: 0, best: 0, shield: true });
});

test("the seven days drawn have no missed day, and always one to come", () => {
  expect(drawn(NO_STREAK, 25)).toEqual(["now 25", "next 26", "next 27", "next 28", "next 29", "next 30", "next 31"]);
  expect(drawn(played(21, 22), 24)).toEqual(["played 21", "played 22", "shield 23", "now 24", "next 25", "next 26", "next 27"]);
  expect(drawn(played(15, 16, 17, 18, 19, 20, 21, 22), 22)).toEqual(["played 17", "played 18", "played 19", "played 20", "played 21", "played 22", "next 23"]);
  expect(drawn(played(20), 25)[0]).toBe("now 25");
});

test("the days of a device join the ones of the account", () => {
  const join = (a: StreakState, b: StreakState) => joinStreaks(a, b, "2026-12-25");
  // A new account takes the streak as it is.
  expect(join(NO_STREAK, played(22, 23, 24))).toMatchObject({ days: 3, best: 3, last: "2026-12-24" });
  expect(join(played(22, 23, 24), NO_STREAK)).toMatchObject({ days: 3 });
  // Three days in the account, and today without it.
  expect(join(played(22, 23, 24), played(25))).toMatchObject({ days: 4, last: "2026-12-25" });
  expect(join(played(25), played(22, 23, 24))).toMatchObject({ days: 4, last: "2026-12-25" });
  // An old record of the account stays.
  expect(join({ ...played(10), best: 12 }, played(24, 25))).toMatchObject({ days: 2, best: 12 });
});
