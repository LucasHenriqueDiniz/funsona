import type { StreakState } from "@funsona/shared";
import type { Env } from "../index.js";
import { sign, signed } from "./sign.js";

// What somebody with no account played. The browser keeps it, signed here, and hands it in after the sign-up: the plays and the
// days in a row count then, and until then nothing about a visitor is stored.

const TICKET_DAYS = 7;
const FOR = "play-ticket:";
const STREAK_FOR = "streak:";

async function seal(env: Env["Bindings"], what: string, value: unknown): Promise<string> {
  const text = JSON.stringify(value);
  return `${await sign(env, what + text)}.${text}`;
}
/** Null for a text that is not ours or was changed. */
async function open<T>(env: Env["Bindings"], what: string, sealed: string): Promise<T | null> {
  const [, signature, text] = sealed.match(/^([^.]*)\.(.*)$/s) ?? [];
  return text && (await signed(env, what + text, signature)) ? (JSON.parse(text) as T) : null;
}

export interface TicketPlay {
  quizId: string;
  resultValue: string | null;
  /** Without what the challenge of the day adds. */
  xp: number;
  /** The day of the challenge, when this was its first play. */
  daily: string | null;
}

export const playTicket = (env: Env["Bindings"], { quizId, resultValue, xp, daily }: TicketPlay) => seal(env, FOR, [quizId, resultValue, xp, Date.now(), daily]);

/** Null for a ticket that is not ours, was changed or is too old. */
export async function readTicket(env: Env["Bindings"], ticket: string): Promise<(TicketPlay & { at: number }) | null> {
  const play = await open<[string, string | null, number, number, string?]>(env, FOR, ticket);
  if (!play) return null;
  const [quizId, resultValue, xp, at, daily = null] = play;
  return Date.now() - at < TICKET_DAYS * 864e5 ? { quizId, resultValue, xp, at, daily } : null;
}

/** The streak of a visitor, and the last challenge that they played. */
export interface VisitorDays {
  streak: StreakState;
  daily: string | null;
}
export const visitorDays = (env: Env["Bindings"], days: VisitorDays) => seal(env, STREAK_FOR, days);
/** It does not expire: a streak ends by itself. */
export const readVisitorDays = (env: Env["Bindings"], sealed: string) => open<VisitorDays>(env, STREAK_FOR, sealed);
