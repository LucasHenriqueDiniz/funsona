import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { PendingPlay } from "./pending-plays";
import type { SavedPlay } from "./send-plays";

// The browser, as far as these files see it. `page()` opens another page of the site on it.
const { storage, browser, network } = vi.hoisted(() => {
  const kept = new Map<string, string>();
  const storage = {
    full: false,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (storage.full) throw new Error("QuotaExceededError");
      kept.set(key, value);
    },
    removeItem: (key: string) => void kept.delete(key),
    clear: () => kept.clear(),
  };
  const browser = { window: new EventTarget(), document: Object.assign(new EventTarget(), { visibilityState: "visible" }) };
  Object.assign(globalThis, { localStorage: storage, ...browser });
  const network = { apiFetch: undefined as unknown, viewer: undefined as unknown };
  return { storage, browser, network };
});
vi.mock("@/lib/auth-fetch", () => ({
  apiFetch: (...args: unknown[]) => (network.apiFetch as (...args: unknown[]) => unknown)(...args),
  viewer: () => (network.viewer as () => unknown)(),
}));

type Sent = { play_id: string; waited_ms: number; days?: string; auth: string; quizId: string };
let sent: Sent[];
/** What the API answers to the next plays. */
let answer: { data?: SavedPlay; status: number; error?: string };
const DOWN = { status: 0, error: "Network error" };
const SAVED = { status: 201, data: { xp_gained: 25 } };
const today = "2026-12-22";
const streak = { days: 1, best: 1, last: today, run: "P" };

const SECOND = 1000;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

async function page() {
  vi.resetModules();
  Object.assign(browser, { window: new EventTarget(), document: Object.assign(new EventTarget(), { visibilityState: "visible" }) });
  Object.assign(globalThis, browser);
  return { ...(await import("./pending-plays")), ...(await import("./send-plays")), ...(await import("./daily")), ...(await import("./guest-plays")) };
}
const play = (id: string, more: Partial<PendingPlay> = {}): PendingPlay => ({
  id, quizId: `quiz-${id}`, user: null, result: { result_type: "PERSONALITY_TALLY", result_value: "x", left_at: null }, ended: Date.now(), title: "Rick", ...more,
});

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${today}T15:00:00Z`) });
  storage.clear();
  storage.full = false;
  sent = [];
  answer = SAVED;
  network.viewer = async () => ({ id: null, provable: true });
  network.apiFetch = async (path: string, init: { auth: string; body: string }) => {
    if (!path.endsWith("/results")) return { data: null, ...DOWN };
    sent.push({ ...JSON.parse(init.body), auth: init.auth, quizId: path.split("/")[2] });
    return { data: null, error: null, ...answer };
  };
});
afterEach(() => void vi.useRealTimers());

test("a play is sent once, and nothing is left", async () => {
  const { keepPlay, sendPlays, pendingPlays, standing, onSaved } = await page();
  const saved = vi.fn();
  onSaved(saved);
  keepPlay(play("a"));
  expect(standing("quiz-a")).toBe("first");
  await sendPlays();
  expect(sent).toMatchObject([{ play_id: "a", quizId: "quiz-a", auth: "none" }]);
  expect(saved).toHaveBeenCalledExactlyOnceWith("a", SAVED.data);
  expect(pendingPlays()).toEqual([]);
  expect(standing("quiz-a")).toBeNull();
});

test("with no connection it tries a few times, and then waits", async () => {
  answer = DOWN;
  const { keepPlay, sendPlays, pendingPlays, standing } = await page();
  keepPlay(play("a"));
  void sendPlays();
  await wait(0);
  expect([sent.length, standing("quiz-a")]).toEqual([1, "again"]);
  await wait(2 * SECOND);
  expect(sent.length).toBe(2);
  await wait(5 * SECOND);
  expect(sent.length).toBe(3);
  await wait(12 * SECOND);
  expect([sent.length, standing("quiz-a")]).toEqual([4, "waiting"]);
  await wait(3600 * SECOND);
  expect(sent.length).toBe(4);
  expect(new Set(sent.map(({ play_id }) => play_id))).toEqual(new Set(["a"]));
  expect(pendingPlays().length).toBe(1);
});

test.each([
  ["the connection returns", () => browser.window.dispatchEvent(new Event("online"))],
  ["the person comes back to the page", () => browser.document.dispatchEvent(new Event("visibilitychange"))],
])("sends again by itself when %s", async (_, happens) => {
  answer = DOWN;
  const { keepPlay, sendPlays, standing } = await page();
  keepPlay(play("a"));
  void sendPlays();
  await wait(60 * SECOND);
  expect(standing("quiz-a")).toBe("waiting");
  answer = SAVED;
  happens();
  await wait(0);
  expect(sent.length).toBe(5);
  expect(sent[4].waited_ms).toBe(60 * SECOND);
  expect(standing("quiz-a")).toBeNull();
});

test("the button cuts the wait short, and pressed many times sends once", async () => {
  answer = DOWN;
  const { keepPlay, sendPlays, standing } = await page();
  keepPlay(play("a"));
  void sendPlays();
  await wait(0);
  answer = SAVED;
  await Promise.all([sendPlays(), sendPlays(), sendPlays()]);
  expect(sent.length).toBe(2);
  expect(standing("quiz-a")).toBeNull();
});

test("a play survives the page, and the next one sends it with the same code", async () => {
  answer = DOWN;
  const first = await page();
  first.keepPlay(play("a", { start: "signed" }));
  void first.sendPlays();
  await wait(60 * SECOND);
  sent = [];
  answer = SAVED;
  const next = await page();
  expect(next.standing("quiz-a")).toBe("first");
  await next.sendPlays();
  expect(sent).toMatchObject([{ play_id: "a", start: "signed", waited_ms: 60 * SECOND }]);
  expect((await page()).pendingPlays()).toEqual([]);
});

test("the oldest goes first, and the next ones wait for it", async () => {
  answer = DOWN;
  const { keepPlay, sendPlays } = await page();
  keepPlay(play("a"));
  keepPlay(play("b"));
  void sendPlays();
  await wait(60 * SECOND);
  expect(new Set(sent.map(({ play_id }) => play_id))).toEqual(new Set(["a"]));
  sent = [];
  answer = SAVED;
  await sendPlays();
  expect(sent.map(({ play_id }) => play_id)).toEqual(["a", "b"]);
});

test("without an account, the next play carries the streak of the one before, and the ticket is kept", async () => {
  answer = { status: 201, data: { xp_gained: 0, guest: { xp: 50, claim: "ticket" } as SavedPlay["guest"], day: { today, streak, grew: true, daily: { day: today, doubled: true }, token: "signed streak" } } };
  const { keepPlay, sendPlays, keptDays } = await page();
  keepPlay(play("a", { imageUrl: "/rick.jpg" }));
  keepPlay(play("b"));
  await sendPlays();
  expect(sent.map(({ days }) => days)).toEqual([undefined, "signed streak"]);
  expect(keptDays()).toMatchObject({ token: "signed streak", streak, done: { day: today, title: "Rick" } });
  expect(JSON.parse(storage.getItem("funsona:guest-plays")!)).toMatchObject([{ claim: "ticket" }, { claim: "ticket" }]);
});

test("with an account, it is sent only as who played", async () => {
  const { keepPlay, sendPlays, pendingPlays } = await page();
  keepPlay(play("a", { user: "ana" }));
  keepPlay(play("b", { user: undefined }));
  network.viewer = async () => ({ id: "bia", provable: true });
  await sendPlays();
  expect(sent).toMatchObject([{ play_id: "b", auth: "required" }]);
  expect(pendingPlays()).toEqual([]);

  // Ana comes back, and hers was there.
  const next = await page();
  network.viewer = async () => ({ id: "ana", provable: true });
  await next.sendPlays();
  expect(sent[1]).toMatchObject({ play_id: "a", auth: "required" });
});

test("with an account that Clerk cannot prove, it goes like the one of a visitor", async () => {
  const { keepPlay, sendPlays } = await page();
  keepPlay(play("a", { user: "ana" }));
  network.viewer = async () => ({ id: "ana", provable: false });
  await sendPlays();
  expect(sent).toMatchObject([{ play_id: "a", auth: "none" }]);
});

test("what the API refuses is not sent again, and what something else refuses is", async () => {
  const { keepPlay, sendPlays, pendingPlays } = await page();
  answer = { status: 404, error: "Quiz not found" };
  keepPlay(play("a"));
  await sendPlays();
  expect(pendingPlays()).toEqual([]);
  for (const other of [{ status: 404, error: "HTTP 404" }, { status: 429, error: "Muitas jogadas seguidas." }, { status: 401, error: "Unauthorized" }, { status: 500, error: "Internal error" }]) {
    answer = other;
    keepPlay(play(`b${other.status}`));
    void sendPlays();
    await wait(60 * SECOND);
    expect(pendingPlays().length).toBe(1);
    answer = SAVED;
    await sendPlays();
  }
});

test("a browser that refuses storage still tries again while the page is open", async () => {
  storage.full = true;
  answer = DOWN;
  const { keepPlay, sendPlays, survivesThePage, standing } = await page();
  keepPlay(play("a"));
  expect(survivesThePage()).toBe(false);
  void sendPlays();
  await wait(60 * SECOND);
  answer = SAVED;
  await sendPlays();
  expect(sent.length).toBe(5);
  expect(standing("quiz-a")).toBeNull();
});

test("yesterday's challenge, saved late, does not take the place of today's", async () => {
  const { keepDay, keptDays } = await page();
  keepDay({ today, streak, grew: true, daily: { day: today, doubled: true } }, { title: "Rick" });
  keepDay({ today, streak, grew: true, daily: { day: "2026-12-21", doubled: true } }, { title: "Morty" });
  expect(keptDays().done).toMatchObject({ day: today, title: "Rick" });
});
