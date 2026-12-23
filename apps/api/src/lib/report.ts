import type { Context } from "hono";
import { ReportSchema } from "@funsona/shared";
import type { Env } from "../index.js";
import { createReport, type TargetType } from "../db/moderation.js";
import { looksAutomated, visitorWriteLimit } from "./visitor-write.js";
import { visitorKey, writeLimit } from "./write-limit.js";

/** Takes the report of a quiz or of a comment, with an account or without. */
export async function takeReport(c: Context<Env>, type: TargetType, id: string, exists: () => Promise<boolean>): Promise<Response> {
  const parsed = ReportSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const { reason = null, details, ...signs } = parsed.data;

  if (!(await exists())) return c.json({ success: false, error: type === "quiz" ? "Quiz not found" : "Comment not found" }, 404);
  if (looksAutomated(signs)) return c.json({ success: true }, 201);

  const profileId = c.get("userId");
  const limited = profileId ? await writeLimit(c, "report") : await visitorWriteLimit(c, "report");
  if (limited) return limited;
  await createReport(c.env, { type, id }, profileId ? { profileId } : { visitorKey: await visitorKey(c) }, reason, details || null);
  return c.json({ success: true }, 201);
}
