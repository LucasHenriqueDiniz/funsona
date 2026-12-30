import { beforeEach, expect, test } from "vitest";
import { deleteExpired } from "../lib/retention.js";
import { useTestApi, type TestUser } from "../test/api.js";

const api = useTestApi();

let admin: TestUser;
let author: TestUser;
let bia: TestUser;
let caio: TestUser;
let quiz: { id: string; slug: string };

beforeEach(async () => {
  [admin, author, bia, caio] = [await api.createUser(), await api.createUser(), await api.createUser(), await api.createUser()];
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(admin.id).run();
  quiz = await api.createQuiz(author);
});

type Item = { target_id: string; content: string; hidden: boolean; down: { by: string | null; note: string | null; reasons: string[]; at: string | null } | null; reports: { id: string; reason: string | null; details: string | null; signed_in: boolean }[] };

const report = (as?: TestUser, { path = quiz.id, address = "1.1.1.1", ...json }: Record<string, unknown> = {}) =>
  api.request(`/api/quizzes/${path}/report`, { method: "POST", as, json, headers: { "CF-Connecting-IP": String(address) } });
const decide = (json: object, as?: TestUser) => api.request("/api/moderation/actions", { method: "POST", as, json });
const data = async <T>(response: Response | Promise<Response>) => ((await (await response).json()) as { data: T }).data;
const queue = () => data<Item[]>(api.request("/api/moderation/queue", { as: admin }));
const online = async () => (await api.request(`/api/quizzes/${quiz.slug}`)).status === 200;

async function comment(text = "Adorei") {
  return (await data<{ id: string }>(api.request(`/api/quizzes/${quiz.slug}/comments`, { method: "POST", as: bia, json: { content: text } }))).id;
}
async function agent() {
  const { id, key } = await data<{ id: string; key: string }>(api.request("/api/moderation/keys", { method: "POST", as: admin, json: { name: "Agente" } }));
  const call = (path: string, json?: object) =>
    api.request(`/api/moderation/agent${path}`, { method: json ? "POST" : "GET", json, headers: { Authorization: `Bearer ${key}` } });
  return { id, key, call };
}

test("dismissed reports leave the queue and the quiz stays online", async () => {
  await report(bia, { reason: "spam", details: "É propaganda." });
  await report(caio);
  const [item] = await queue();
  expect(item.reports).toHaveLength(2);
  expect(item.reports).toContainEqual(expect.objectContaining({ reason: "spam", details: "É propaganda.", signed_in: true }));

  const ids = item.reports.map((r) => r.id);
  expect((await decide({ action: "dismiss", target_type: "quiz", target_id: quiz.id, report_ids: ids }, admin)).status).toBe(200);
  expect(await queue()).toEqual([]);
  expect(await online()).toBe(true);
  await report(bia);
  expect(await queue()).toHaveLength(1);
});

test("a report the moderator has not seen stays in the queue", async () => {
  await report(bia);
  const seen = (await queue())[0].reports.map((r) => r.id);
  await report(caio);
  await decide({ action: "dismiss", target_type: "quiz", target_id: quiz.id, report_ids: seen }, admin);

  const [{ reports }] = await queue();
  expect(reports).toHaveLength(1);
  expect(seen).not.toContain(reports[0].id);
  expect((await decide({ action: "dismiss", target_type: "quiz", target_id: quiz.id }, admin)).status).toBe(400);
});

test("a hidden comment comes back when the decision is undone, with its report", async () => {
  const id = await comment();
  await report(caio, { path: `${quiz.slug}/comments/${id}` });
  const { action_id } = await data<{ action_id: string }>(decide({ action: "hide", target_type: "comment", target_id: id }, admin));
  const comments = async () => (await api.request(`/api/quizzes/${quiz.slug}/comments`)).text();
  expect(await comments()).not.toContain("Adorei");
  expect(await queue()).toEqual([]);

  const undo = () => api.request(`/api/moderation/actions/${action_id}/undo`, { method: "POST", as: admin });
  expect((await undo()).status).toBe(200);
  expect(await comments()).toContain("Adorei");
  expect(await queue()).toHaveLength(1);
  expect((await undo()).status).toBe(409);
});

test("an older decision is not undone over a newer one", async () => {
  const act = async (action: string) => (await data<{ action_id: string }>(decide({ action, target_type: "quiz", target_id: quiz.id }, admin))).action_id;
  const undo = async (id: string) => (await api.request(`/api/moderation/actions/${id}/undo`, { method: "POST", as: admin })).status;
  const first = await act("hide");
  const back = await act("restore");
  const again = await act("hide");
  expect(await undo(first)).toBe(409);
  expect(await online()).toBe(false);

  expect([await undo(again), await online()]).toEqual([200, true]);
  expect([await undo(back), await online()]).toEqual([200, false]);
  expect([await undo(first), await online()]).toEqual([200, true]);
});

test("a reported quiz that its author took back can still be hidden, and does not go online by undoing it", async () => {
  const status = (value: string) => api.request(`/api/quizzes/${quiz.id}`, { method: "PATCH", as: author, json: { status: value } });
  await report(bia);
  await status("DRAFT");
  const { action_id } = await data<{ action_id: string }>(decide({ action: "hide", target_type: "quiz", target_id: quiz.id }, admin));
  expect(await queue()).toEqual([]);
  expect((await status("PUBLISHED")).status).toBe(403);
  expect(await online()).toBe(false);

  await api.request(`/api/moderation/actions/${action_id}/undo`, { method: "POST", as: admin });
  expect(await online()).toBe(false);
  expect((await status("PUBLISHED")).status).toBe(200);
});

test("what is already down says who took it down and why, and only an admin reads it", async () => {
  const { call } = await agent();
  const archive = () => api.env.DB.prepare("UPDATE quizzes SET status = 'ARCHIVED', updated_at = '2026-12-22T17:00:00.000Z' WHERE id = ?").bind(quiz.id).run();
  await report(bia, { reason: "spam" });
  expect((await queue())[0].down).toBeNull();
  await decide({ action: "hide", target_type: "quiz", target_id: quiz.id, note: "Propaganda." }, admin);
  // A page that was open since before still sends its report.
  await api.env.DB.prepare("INSERT INTO content_reports (id, target_type, target_id, reporter_id, created_at) VALUES ('late', 'quiz', ?, ?, ?)").bind(quiz.id, caio.id, new Date().toISOString()).run();
  expect((await queue())[0]).toMatchObject({ hidden: true, down: { by: "admin", note: "Propaganda.", reasons: ["spam"] } });
  expect((await data<Item[]>(call("/queue")))[0].down).toBeNull();

  // It comes back with its report open, and a script takes it down: the older decision is not why.
  await decide({ action: "restore", target_type: "quiz", target_id: quiz.id }, admin);
  expect((await queue())[0]).toMatchObject({ hidden: false, down: null });
  await archive();
  expect((await queue())[0].down).toEqual({ by: null, agent: null, note: null, reasons: [], at: "2026-12-22T17:00:00.000Z" });
});

test("the reports of a deleted comment leave the queue", async () => {
  const id = await comment();
  await report(caio, { path: `${quiz.slug}/comments/${id}` });
  await api.request(`/api/quizzes/${quiz.slug}/comments/${id}`, { method: "DELETE", as: bia });
  expect(await queue()).toEqual([]);
});

test("a visitor reports without an account, once, and up to ten times a day", async () => {
  expect((await report(undefined, { reason: "offense" })).status).toBe(201);
  await report(undefined, { reason: "spam" });
  await report(undefined, { address: "2.2.2.2" });
  expect((await queue())[0].reports).toHaveLength(2);

  for (let i = 0; i < 8; i++) expect((await report()).status).toBe(201);
  expect((await report()).status).toBe(429);
  const { results } = await api.env.DB.prepare("SELECT visitor_key FROM content_reports").all();
  expect(JSON.stringify(results)).not.toContain("1.1.1.1");
});

test("what a robot sends is answered and not kept", async () => {
  expect((await report(undefined, { website: "http://spam" })).status).toBe(201);
  expect((await report(undefined, { took_ms: 300 })).status).toBe(201);
  const send = (json: object) => api.request("/api/contact", { method: "POST", json: { email: "a@b.co", message: "Uma mensagem inteira.", ...json } });
  expect((await send({ website: "x" })).status).toBe(201);
  expect(await queue()).toEqual([]);
  expect(await data(api.request("/api/moderation/messages", { as: admin }))).toEqual([]);
});

test("a contact message waits for the admin, with a limit a day, and nobody else reads it", async () => {
  const send = (json = {}) => api.request("/api/contact", { method: "POST", json: { email: "ana@exemplo.com", message: "Achei um erro no quiz.", took_ms: 9000, ...json }, headers: { "CF-Connecting-IP": "3.3.3.3" } });
  expect((await send({ email: "nada" })).status).toBe(400);
  for (let i = 0; i < 3; i++) expect((await send()).status).toBe(201);
  expect((await send()).status).toBe(429);

  const messages = () => data<{ id: string; email: string }[]>(api.request("/api/moderation/messages", { as: admin }));
  const [first] = await messages();
  expect(first.email).toBe("ana@exemplo.com");
  await api.request(`/api/moderation/messages/${first.id}/handled`, { method: "POST", as: admin });
  expect(await messages()).toHaveLength(2);
  expect((await api.request("/api/moderation/messages", { as: bia })).status).toBe(403);
  const { call } = await agent();
  expect((await call("/messages")).status).toBe(401);
});

test("only an admin decides", async () => {
  const hide = { action: "hide", target_type: "quiz", target_id: quiz.id };
  expect((await decide(hide)).status).toBe(401);
  expect((await decide(hide, author)).status).toBe(403);
  expect((await api.request("/api/moderation/keys", { method: "POST", as: author, json: { name: "x" } })).status).toBe(403);
  expect(await online()).toBe(true);
});

test("only an admin approves a quiz for ads or takes the approval away", async () => {
  const send = (action: string, as?: TestUser, id = quiz.id) => api.request(`/api/quizzes/${id}/${action}-ads`, { method: "POST", as });
  const approved = async () => (await api.env.DB.prepare("SELECT ads_eligible FROM quizzes WHERE id = ?").bind(quiz.id).first<{ ads_eligible: number | null }>())!.ads_eligible;
  for (const [action, before, after] of [["approve", 0, 1], ["revoke", 1, 0]] as const) {
    await api.env.DB.prepare("UPDATE quizzes SET ads_eligible = ? WHERE id = ?").bind(before, quiz.id).run();
    expect((await send(action)).status).toBe(401);
    expect((await send(action, author)).status).toBe(403);
    expect(await approved()).toBe(before);
    expect((await send(action, admin)).status).toBe(200);
    expect(await approved()).toBe(after);
    expect((await send(action, admin, "nao-existe")).status).toBe(404);
  }
});

test("an agent reads the queue without names, hides and undoes, and its actions are its own", async () => {
  const { call } = await agent();
  await report(bia, { reason: "offense" });
  const text = await (await call("/queue")).text();
  expect(text).toContain("Que café é você?");
  for (const person of [author, bia]) expect(text).not.toContain(person.id.slice(0, 8));

  const byAdmin = await data<{ action_id: string }>(decide({ action: "hide", target_type: "quiz", target_id: quiz.id }, admin));
  expect((await call(`/actions/${byAdmin.action_id}/undo`, {})).status).toBe(404);
  await call("/actions", { action: "restore", target_type: "quiz", target_id: quiz.id });
  expect(await online()).toBe(true);
  const { action_id } = await data<{ action_id: string }>(call("/actions", { action: "hide", target_type: "quiz", target_id: quiz.id, note: "Ofensa" }));
  expect(await online()).toBe(false);
  expect((await call(`/actions/${action_id}/undo`, {})).status).toBe(200);
  expect(await online()).toBe(true);

  const log = await data<{ agent: string | null; note: string | null; undone_at: string | null }[]>(api.request("/api/moderation/actions", { as: admin }));
  expect(log).toHaveLength(3);
  expect(log[0]).toMatchObject({ agent: "Agente", note: "Ofensa", undone_at: expect.any(String) });
  expect(log[2].agent).toBeNull();
  expect(await data(call("/actions"))).toHaveLength(2);
});

test("an agent does not take down a quiz of the catalogue", async () => {
  await api.env.DB.prepare("UPDATE quizzes SET ads_eligible = 1 WHERE id = ?").bind(quiz.id).run();
  const { call } = await agent();
  expect((await call("/actions", { action: "hide", target_type: "quiz", target_id: quiz.id })).status).toBe(403);
  expect(await online()).toBe(true);
});

test("a key opens nothing else, is not stored, and stops when it is revoked or its admin stops being one", async () => {
  const { id, key, call } = await agent();
  const headers = { Authorization: `Bearer ${key}` };
  for (const path of ["/api/moderation/queue", "/api/moderation/messages", "/api/moderation/keys", "/api/users/me/stats"]) {
    expect((await api.request(path, { headers })).status).toBeGreaterThanOrEqual(401);
  }
  const { results } = await api.env.DB.prepare("SELECT * FROM moderation_keys").all();
  expect(JSON.stringify(results)).not.toContain(key.slice(8, 30));
  expect(await (await api.request("/api/moderation/keys", { as: admin })).text()).not.toContain("hash");

  await api.env.DB.prepare("UPDATE profiles SET is_admin = 0 WHERE id = ?").bind(admin.id).run();
  expect((await call("/queue")).status).toBe(401);
  await api.env.DB.prepare("UPDATE profiles SET is_admin = 1 WHERE id = ?").bind(admin.id).run();
  expect((await call("/queue")).status).toBe(200);
  await api.request(`/api/moderation/keys/${id}`, { method: "DELETE", as: admin });
  expect((await call("/queue")).status).toBe(401);
  expect((await api.request("/api/moderation/agent/queue")).status).toBe(401);
});

test("old messages and what was written in old reports are deleted", async () => {
  await report(undefined, { details: "Texto" });
  const old = new Date(Date.now() - 181 * 864e5).toISOString();
  await api.env.DB.batch([
    api.env.DB.prepare("INSERT INTO contact_messages VALUES ('velha', 'a@b.co', 'x', ?, NULL), ('nova', 'a@b.co', 'x', ?, NULL)").bind(old, new Date().toISOString()),
    api.env.DB.prepare("UPDATE content_reports SET created_at = ?1, resolved_at = ?1").bind(old),
  ]);
  await deleteExpired(api.env);
  expect((await api.env.DB.prepare("SELECT id FROM contact_messages").all()).results).toEqual([{ id: "nova" }]);
  expect(await api.env.DB.prepare("SELECT details, visitor_key FROM content_reports").first()).toEqual({ details: null, visitor_key: null });
});
