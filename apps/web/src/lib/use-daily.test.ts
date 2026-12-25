import { beforeEach, expect, test, vi } from "vitest";
import { NO_STREAK, type DailyChallenge, type StreakState } from "@funsona/shared";
import { keepPlay } from "./pending-plays";
import { standing } from "./use-daily";

vi.mock("@/lib/auth-fetch", () => ({ apiFetch: vi.fn() }));

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) });
const device = (days: object) => kept.set("funsona:days", JSON.stringify(days));

const day = "2026-12-22";
const upTo = (last: string, days: number): StreakState => ({ days, best: days, last, run: "P".repeat(days) });
const now = (mine: DailyChallenge["mine"]) => standing({ ends: 0, challenge: { day, left_ms: 0, mine, quiz: { id: "quiz" } } as DailyChallenge });
const waiting = (ended: string) =>
  keepPlay({ id: "a", quizId: "quiz", user: null, result: { result_type: "PERSONALITY_TALLY", result_value: "x" }, ended: Date.parse(`${ended}-03:00`), title: "Rick" });

beforeEach(() => {
  kept.clear();
  vi.useFakeTimers({ now: new Date(`${day}T15:00:00Z`), toFake: ["Date"] });
});

test("without an account, the device says what was played", () => {
  expect(now(null)).toMatchObject({ done: null, streak: { days: 0 } });
  device({ token: "signed", streak: upTo(day, 2), done: { day, title: "Rick" } });
  expect(now(null)).toMatchObject({ done: { title: "Rick" }, streak: { days: 2, today: true } });
});

test("with an account, the account says it", () => {
  device({ done: { day, title: "Rick" } });
  expect(now({ done: false, streak: NO_STREAK }).done).toBeNull();
  expect(now({ done: true, streak: upTo(day, 3) })).toMatchObject({ done: { title: "Rick" }, streak: { days: 3 } });
  device({});
  expect(now({ done: true, streak: upTo(day, 3) }).done).toEqual({ day });
});

test("right after the sign-up, what the visitor played already shows", () => {
  device({ token: "signed", streak: upTo(day, 1), done: { day, title: "Rick" } });
  expect(now({ done: false, streak: NO_STREAK })).toMatchObject({ done: { title: "Rick" }, streak: { days: 1, today: true } });
  expect(now({ done: false, streak: upTo("2026-12-21", 4) })).toMatchObject({ streak: { days: 5, today: true } });
});

test("a play of today that waits to be saved is not asked for again, and does not count yet", () => {
  waiting(`${day}T11:00:00`);
  expect(now(null)).toMatchObject({ done: { title: "Rick", unsaved: true }, streak: { days: 0 } });
  expect(now({ done: false, streak: upTo("2026-12-21", 4) })).toMatchObject({ done: { unsaved: true }, streak: { days: 4, today: false } });
  // Saved once, another play that waits changes nothing.
  expect(now({ done: true, streak: upTo(day, 5) }).done?.unsaved).toBeUndefined();
});

test("a play of yesterday that waits leaves today to be played", () => {
  waiting("2026-12-21T23:00:00");
  expect(now(null).done).toBeNull();
});
