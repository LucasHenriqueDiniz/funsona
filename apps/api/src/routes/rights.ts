import { Hono } from "hono";
import { RightsRequestSchema } from "@funsona/shared";
import type { Env } from "../index.js";
import { publishedQuizAt } from "../db/client.js";
import { saveRightsRequest } from "../db/moderation.js";
import { looksAutomated, visitorWriteLimit } from "../lib/visitor-write.js";

const rightsApp = new Hono<Env>();

// Whoever owns a work, a brand or a picture asks for a quiz to be taken down, with an account or not. It waits in the queue of
// reports, and nobody gets an e-mail.
rightsApp.post("/", async (c) => {
  const parsed = RightsRequestSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const { link, who, email, why, ...signs } = parsed.data;
  if (looksAutomated(signs)) return c.json({ success: true }, 201);

  const quizId = await publishedQuizAt(c.env, link);
  if (!quizId) return c.json({ success: false, error: "Quiz not found" }, 404);
  const limited = await visitorWriteLimit(c, "rights");
  if (limited) return limited;
  await saveRightsRequest(c.env, quizId, { link, who, email: email || null, why });
  return c.json({ success: true }, 201);
});

export { rightsApp };
