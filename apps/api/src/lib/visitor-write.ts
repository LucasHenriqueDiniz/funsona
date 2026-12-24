import type { Context } from "hono";
import type { Env } from "../index.js";
import { visitorRowsToday } from "../db/moderation.js";
import { writeLimit } from "./write-limit.js";

/** What the forms send besides the text. `website` is a field that people do not see. */
export interface FormSigns {
  website?: string;
  took_ms?: number;
}

/** A form that was filled in less than two seconds, or with the hidden field written. The answer to it is a success, so that
 *  whoever wrote the robot has nothing to adjust. */
export const looksAutomated = ({ website, took_ms }: FormSigns) => Boolean(website) || (took_ms !== undefined && took_ms < 2000);

/** Rows a day from everybody without an account together. Far above what the site gets: it is for a flood that comes from many
 *  addresses. */
const CEILING = { report: 300, contact: 100, rights: 100 };

/** The limits of a write that needs no account. Returns the answer to send when there is no room, or null to go on. */
export async function visitorWriteLimit(c: Context<Env>, what: keyof typeof CEILING): Promise<Response | null> {
  const limited = await writeLimit(c, what === "report" ? "visitorReport" : what);
  if (limited) return limited;
  if ((await visitorRowsToday(c.env, what)) < CEILING[what]) return null;
  console.error("[VISITOR CEILING]", what);
  return c.json({ success: false, error: "Recebemos mensagens demais hoje. Tente de novo amanhã." }, 503);
}
