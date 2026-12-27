import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { quizBody, useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

beforeEach(() => void vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-22T15:00:00Z") }));
afterEach(() => void vi.useRealTimers());

let ana: TestUser;
let quiz: { id: string; slug: string };

beforeEach(async () => {
  ana = await api.createUser();
  quiz = await api.createQuiz(ana);
});

const wait = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

/** Sends the same write `times` times and returns the status of each one. */
async function repeat(times: number, send: () => Promise<Response>) {
  const statuses: number[] = [];
  for (let i = 0; i < times; i++) statuses.push((await send()).status);
  return statuses;
}

const play = (from: { as?: TestUser; ip?: string }) =>
  api.request(`/api/quizzes/${quiz.id}/results`, {
    method: "POST",
    as: from.as,
    headers: from.ip ? { "CF-Connecting-IP": from.ip } : {},
    json: { result_type: "TRIVIA_SUM", result_value: "1/5" },
  });

const plays = async () =>
  (await api.env.DB.prepare("SELECT attempts_count AS n FROM quizzes WHERE id = ?").bind(quiz.id).first<{ n: number }>())!.n;

describe("plays, 20 a minute", () => {
  test("a visitor's 21st waits for the minute to end", async () => {
    const ip = "203.0.113.7";
    expect(await repeat(20, () => play({ ip }))).toEqual(Array(20).fill(201));

    wait(15);
    const refused = await play({ ip });
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBe("45");
    expect(await refused.json()).toEqual({ success: false, error: "Muitas jogadas seguidas. Tente de novo em 45 segundos." });
    expect(await plays()).toBe(20);

    expect((await play({ ip: "203.0.113.8" })).status).toBe(201);
    wait(45);
    expect((await play({ ip })).status).toBe(201);
  });

  test("25 at the same time let 20 in", async () => {
    const statuses = await Promise.all(Array.from({ length: 25 }, async () => (await play({ ip: "203.0.113.7" })).status));
    expect(statuses.filter((status) => status === 201)).toHaveLength(20);
    expect(statuses.filter((status) => status === 429)).toHaveLength(5);
    expect(await plays()).toBe(20);
  });

  test("a signed-in person is counted by profile, wherever they connect from", async () => {
    let n = 0;
    expect(await repeat(21, () => play({ as: ana, ip: `203.0.113.${++n}` }))).toEqual([...Array(20).fill(201), 429]);
    expect((await play({ as: await api.createUser(), ip: "203.0.113.1" })).status).toBe(201);
    expect((await play({ ip: "203.0.113.1" })).status).toBe(201);
  });

  test("addresses of one IPv6 connection count together", async () => {
    await repeat(20, () => play({ ip: "2001:db8::1" }));
    expect((await play({ ip: "2001:db8:0:0:aaaa:bbbb:cccc:dddd" })).status).toBe(429);
    expect((await play({ ip: "2001:db8:0:1::1" })).status).toBe(201);
  });

  test("the table keeps no address and no closed window", async () => {
    await play({ ip: "203.0.113.7" });
    wait(60);
    await play({ ip: "203.0.113.8" });
    const { results } = await api.env.DB.prepare("SELECT key FROM write_limits").all<{ key: string }>();
    expect(results).toHaveLength(1);
    expect(results[0].key).toMatch(/^play:[0-9a-f]{64}$/);
  });

  test("without the table, people still play", async () => {
    await api.env.DB.exec("ALTER TABLE write_limits RENAME TO write_limits_away");
    try {
      expect((await play({ ip: "203.0.113.7" })).status).toBe(201);
    } finally {
      await api.env.DB.exec("ALTER TABLE write_limits_away RENAME TO write_limits");
    }
  });
});

test("images, 20 an hour over the two uploads", async () => {
  const upload = (path: string, fields: Record<string, string> = {}) => {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.append(name, value);
    body.append("file", new File(["x"], "x.png", { type: "image/png" }));
    return api.request(path, { method: "POST", as: ana, body });
  };
  const quizImage = () => upload("/media/quiz-images/upload");
  const avatar = () => upload("/api/users/me/media", { kind: "avatar" });

  expect(await repeat(10, quizImage)).toEqual(Array(10).fill(200));
  expect(await repeat(10, avatar)).toEqual(Array(10).fill(200));

  wait(60);
  for (const send of [quizImage, avatar]) {
    const refused = await send();
    expect(refused.status).toBe(429);
    expect(await refused.json()).toMatchObject({ error: "Você enviou 20 imagens na última hora. Tente de novo em 59 minutos." });
  }
  expect((await api.env.QUIZ_IMAGES.list()).objects).toHaveLength(10);

  wait(59 * 60);
  expect((await quizImage()).status).toBe(200);
});

test("quizzes, 10 a day, and a refused form does not count", async () => {
  const create = (json: unknown) => api.request("/api/quizzes", { method: "POST", as: ana, json });

  expect(await repeat(5, () => create({ ...quizBody(), title: "" }))).toEqual(Array(5).fill(400));
  expect(await repeat(5, () => create({ ...quizBody(), slug: quiz.slug }))).toEqual(Array(5).fill(409));

  let n = 0;
  const send = () => create({ ...quizBody(), slug: `meu-quiz-${++n}` });
  expect(await repeat(10, send)).toEqual(Array(10).fill(201));

  wait(10 * 60 * 60);
  const refused = await send();
  expect(refused.status).toBe(429);
  expect(await refused.json()).toMatchObject({ error: "Você criou 10 quizzes nas últimas 24 horas. Tente de novo em 14 horas." });

  wait(14 * 60 * 60);
  expect((await send()).status).toBe(201);
});

test("comments, 5 a minute", async () => {
  const send = () => api.request(`/api/quizzes/${quiz.slug}/comments`, { method: "POST", as: ana, json: { content: "Adorei" } });
  expect(await repeat(6, send)).toEqual([...Array(5).fill(201), 429]);
});

test("reports, 10 a minute over quizzes and comments", async () => {
  const comment = await api.request(`/api/quizzes/${quiz.slug}/comments`, { method: "POST", as: ana, json: { content: "Adorei" } });
  const { data } = (await comment.json()) as { data: { id: string } };
  const report = (path: string) => () => api.request(path, { method: "POST", as: ana, json: {} });

  expect(await repeat(5, report(`/api/quizzes/${quiz.id}/report`))).toEqual(Array(5).fill(201));
  expect(await repeat(6, report(`/api/quizzes/${quiz.slug}/comments/${data.id}/report`))).toEqual([...Array(5).fill(201), 429]);
});

test("likes, 30 a minute, liking and unliking", async () => {
  let n = 0;
  const toggle = () => api.request(`/api/quizzes/${quiz.id}/like`, { method: n++ % 2 ? "DELETE" : "POST", as: ana });
  expect(await repeat(31, toggle)).toEqual([...Array(30).fill(200), 429]);
});

test("edits, 60 an hour over the profile and the quizzes", async () => {
  const edits = [
    () => api.request("/api/users/me", { method: "PATCH", as: ana, json: { bio: "Oi" } }),
    () => api.request(`/api/quizzes/${quiz.id}`, { method: "PATCH", as: ana, json: { title: "Que café é você hoje?" } }),
  ];
  let n = 0;
  expect(await repeat(61, () => edits[n++ % 2]())).toEqual([...Array(60).fill(200), 429]);
});

describe("a flood from one connection", () => {
  /** Lets through as many as the real one, in a minute that does not end. */
  const limitOf = 240;
  let counts: Map<string, number>;
  beforeEach(() => {
    counts = new Map();
    api.env.WRITES = {
      limit: async ({ key }) => {
        counts.set(key, (counts.get(key) ?? 0) + 1);
        return { success: counts.get(key)! <= limitOf };
      },
    };
  });
  afterEach(() => void delete api.env.WRITES);

  const contact = (ip: string) => api.request("/api/contact", { method: "POST", headers: { "CF-Connecting-IP": ip }, json: {} });

  test("the 241st write is refused before anything looks at it, and reading goes on", async () => {
    expect(new Set(await repeat(limitOf, () => contact("203.0.113.7")))).toEqual(new Set([400]));
    const refused = await contact("203.0.113.7");
    expect(refused.status).toBe(429);
    expect(refused.headers.get("Retry-After")).toBe("60");
    expect((await api.request(`/api/quizzes/${quiz.slug}`, { headers: { "CF-Connecting-IP": "203.0.113.7" } })).status).toBe(200);
    expect((await contact("203.0.113.8")).status).toBe(400);
  });

  test("the notices of Clerk and Stripe are never refused", async () => {
    counts.set("203.0.113.7", limitOf);
    for (const path of ["/api/webhooks/clerk", "/api/stripe/webhook"])
      expect((await api.request(path, { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7" }, body: "{}" })).status).toBe(400);
  });

  test("without an answer from the counter, people go on", async () => {
    api.env.WRITES = { limit: () => Promise.reject(new Error("no answer")) };
    expect((await play({ ip: "203.0.113.7" })).status).toBe(201);
  });

  test("two people and a visitor in one house, one short quiz after the other, meet no limit", async () => {
    const ip = "203.0.113.7";
    const bia = await api.createUser();
    const quizzes = await Promise.all(Array.from({ length: 10 }, () => api.createQuiz(ana)));
    const statuses: number[] = [];
    const send = async (path: string, as?: TestUser, json: unknown = {}, method = "POST") => {
      statuses.push((await api.request(path, { method, as, headers: { "CF-Connecting-IP": ip }, json })).status);
    };
    // Ten quizzes in a minute each is one every six seconds, faster than anybody reads one.
    for (const { id, slug } of quizzes) {
      for (const who of [ana, bia, undefined]) await send(`/api/quizzes/${id}/results`, who, { result_type: "TRIVIA_SUM", result_value: "1/5" });
      for (const who of [ana, bia]) await send(`/api/quizzes/${id}/like`, who);
      await send(`/api/quizzes/${id}/left`, undefined, { at: 1 });
      wait(6);
      if (statuses.length % 4 === 0) await send(`/api/quizzes/${slug}/comments`, ana, { content: "Adorei" });
    }
    expect(statuses.filter((status) => status >= 400)).toEqual([]);
    expect(statuses.length).toBeGreaterThan(60);
  });
});
