import { beforeEach, expect, test } from "vitest";
import { deleteExpired } from "../lib/retention.js";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

const PICTURE = "https://api.funsona.com/media/quiz-images/editorial/cafe/outcome-2-657efc5e29.webp";

let admin: TestUser;
let quiz: { id: string; slug: string };

beforeEach(async () => {
  admin = await api.createUser();
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(admin.id).run();
  quiz = await api.createQuiz(await api.createUser());
});

type Item = { target_id: string; reports: { id: string; reason: string; details: string; signed_in: boolean; owner: { link: string; who: string; email: string | null } | null }[] };

const data = async <T>(response: Response | Promise<Response>) => ((await (await response).json()) as { data: T }).data;
const ask = (json: object = {}, address = "1.1.1.1") =>
  api.request("/api/rights", {
    method: "POST",
    json: { link: `https://funsona.com/quiz/${quiz.slug}`, who: "Estúdio Exemplo", email: "", why: "O desenho da capa é nosso, de 2019.", took_ms: 9000, ...json },
    headers: { "CF-Connecting-IP": address },
  });
const queue = () => data<Item[]>(api.request("/api/moderation/queue", { as: admin }));
const report = (id: string, json: object, address: string) => api.request(`/api/quizzes/${id}/report`, { method: "POST", json, headers: { "CF-Connecting-IP": address } });
const decide = (json: object) => api.request("/api/moderation/actions", { method: "POST", as: admin, json });

test("a request waits first in the queue of reports, with who asked, even from an address that had reported the quiz", async () => {
  const other = await api.createQuiz(admin);
  for (const address of ["2.2.2.2", "3.3.3.3", "4.4.4.4"]) await report(other.id, { reason: "spam" }, address);
  await report(quiz.id, { reason: "copy" }, "1.1.1.1");
  expect((await ask({ email: "dona@exemplo.com" })).status).toBe(201);

  const [first, second] = await queue();
  expect([first.target_id, second.target_id]).toEqual([quiz.id, other.id]);
  expect(first.reports).toHaveLength(2);
  expect(first.reports.find(({ reason }) => reason === "rights")).toMatchObject({
    details: "O desenho da capa é nosso, de 2019.",
    signed_in: false,
    owner: { link: `https://funsona.com/quiz/${quiz.slug}`, who: "Estúdio Exemplo", email: "dona@exemplo.com" },
  });
  expect(first.reports.find(({ reason }) => reason === "copy")?.owner).toBeNull();

  await decide({ action: "hide", target_type: "quiz", target_id: quiz.id });
  expect((await queue()).map(({ target_id }) => target_id)).toEqual([other.id]);
});

test("an agent does not see the request and does not close it", async () => {
  await ask();
  await report(quiz.id, { reason: "spam" }, "2.2.2.2");
  const requestId = (await queue())[0].reports.find(({ reason }) => reason === "rights")!.id;
  const { key } = await data<{ key: string }>(api.request("/api/moderation/keys", { method: "POST", as: admin, json: { name: "Agente" } }));
  const call = (path: string, json?: object) => api.request(`/api/moderation/agent${path}`, { method: json ? "POST" : "GET", json, headers: { Authorization: `Bearer ${key}` } });

  const seen = await (await call("/queue")).text();
  expect(seen).toContain("spam");
  for (const hidden of ["Estúdio Exemplo", "2019", requestId]) expect(seen).not.toContain(hidden);

  await call("/actions", { action: "dismiss", target_type: "quiz", target_id: quiz.id, report_ids: [requestId] });
  await call("/actions", { action: "hide", target_type: "quiz", target_id: quiz.id });
  expect((await queue())[0].reports.map(({ id }) => id)).toEqual([requestId]);

  await decide({ action: "hide", target_type: "quiz", target_id: quiz.id });
  expect(await queue()).toEqual([]);
  expect((await call("/actions", { action: "restore", target_type: "quiz", target_id: quiz.id })).status).toBe(403);
});

test("the link can be of the page or of a picture in it, and only of a quiz that is up", async () => {
  await api.env.DB.prepare("UPDATE quizzes SET cover_url = ? WHERE id = ?").bind(PICTURE, quiz.id).run();
  await api.env.DB.prepare("INSERT INTO quiz_slug_redirects (old_slug, new_slug, quiz_id) VALUES ('antigo', ?, ?)").bind(quiz.slug, quiz.id).run();
  for (const link of [`funsona.com/quiz/${quiz.slug}/play?x=1`, "https://funsona.com/quiz/antigo", PICTURE, PICTURE.replace(".webp", ".w640.webp")]) {
    expect([link, (await ask({ link })).status]).toEqual([link, 201]);
  }
  for (const link of ["https://funsona.com/quiz/nenhum", "https://funsona.com/", "https://api.funsona.com/media/quiz-images/editorial/", PICTURE.replace("657e", "0000")]) {
    expect([link, (await ask({ link })).status]).toEqual([link, 404]);
  }
  await api.env.DB.prepare("UPDATE quizzes SET status = 'DRAFT'").run();
  expect((await ask()).status).toBe(404);
});

test("a robot is answered and not kept, and an address sends ten a day", async () => {
  expect((await ask({ website: "x" })).status).toBe(201);
  expect((await ask({ took_ms: 200 })).status).toBe(201);
  expect(await queue()).toEqual([]);
  expect((await ask({ why: "curto" })).status).toBe(400);
  expect((await ask({ email: "nada" })).status).toBe(400);

  for (let i = 0; i < 10; i++) expect((await ask()).status).toBe(201);
  expect((await ask()).status).toBe(429);
  expect((await ask({}, "5.5.5.5")).status).toBe(201);
});

test("who asked is deleted 180 days after the decision, and not before one", async () => {
  await ask();
  const kept = async () => (await api.env.DB.prepare("SELECT count(*) AS n FROM rights_requests").first<{ n: number }>())!.n;
  const long = new Date(Date.now() - 181 * 864e5).toISOString();
  await api.env.DB.batch([api.env.DB.prepare("UPDATE content_reports SET created_at = ?").bind(long), api.env.DB.prepare("UPDATE rights_requests SET created_at = ?").bind(long)]);
  await deleteExpired(api.env);
  expect(await kept()).toBe(1);

  await api.env.DB.prepare("UPDATE content_reports SET resolved_at = ?").bind(long).run();
  await deleteExpired(api.env);
  expect(await kept()).toBe(0);
  expect(await api.env.DB.prepare("SELECT details FROM content_reports").first()).toEqual({ details: null });
});
