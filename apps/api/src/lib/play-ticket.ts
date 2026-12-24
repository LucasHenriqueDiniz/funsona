import type { Env } from "../index.js";
import { sign, signed } from "./sign.js";

// A play of somebody with no account. The browser keeps it as a ticket, signed here, and hands it in after the sign-up: the
// play counts then, and until then nothing about a visitor is stored.

const TICKET_DAYS = 7;
const FOR = "play-ticket:";

export interface TicketPlay {
  quizId: string;
  resultValue: string | null;
  xp: number;
}

export async function playTicket(env: Env["Bindings"], { quizId, resultValue, xp }: TicketPlay): Promise<string> {
  const text = JSON.stringify([quizId, resultValue, xp, Date.now()]);
  return `${await sign(env, FOR + text)}.${text}`;
}

/** Null for a ticket that is not ours, was changed or is too old. */
export async function readTicket(env: Env["Bindings"], ticket: string): Promise<TicketPlay | null> {
  const [, signature, text] = ticket.match(/^([^.]*)\.(.*)$/s) ?? [];
  if (!text || !(await signed(env, FOR + text, signature))) return null;
  const [quizId, resultValue, xp, at] = JSON.parse(text) as [string, string | null, number, number];
  return Date.now() - at < TICKET_DAYS * 864e5 ? { quizId, resultValue, xp } : null;
}
