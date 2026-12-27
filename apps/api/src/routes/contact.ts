import { Hono } from "hono";
import { ContactSchema } from "@funsona/shared";
import type { Env } from "../index.js";
import { saveMessage } from "../db/moderation.js";
import { looksAutomated, visitorWriteLimit } from "../lib/visitor-write.js";

const contactApp = new Hono<Env>();

// Anybody writes, with an account or not. The message waits on the moderation screen.
contactApp.post("/", async (c) => {
  const parsed = ContactSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ success: false, error: "Invalid input" }, 400);
  const { email, message, ...signs } = parsed.data;
  if (looksAutomated(signs)) return c.json({ success: true }, 201);

  const limited = await visitorWriteLimit(c, "contact");
  if (limited) return limited;
  await saveMessage(c.env, email, message);
  return c.json({ success: true }, 201);
});

export { contactApp };
