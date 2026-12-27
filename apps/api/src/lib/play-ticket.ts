import { LATE, type CreateQuizResult, type StreakState } from "@funsona/shared";
import type { Env } from "../index.js";
import { sign, signed } from "./sign.js";

// What somebody with no account played. The browser keeps it, signed here, and hands it in after the sign-up: the plays and the
// days in a row count then, and until then nothing about a visitor is stored.

const TICKET_DAYS = 7;
const FOR = "play-ticket:";
const STREAK_FOR = "streak:";
const START_FOR = "play-start:";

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
  /** The code of the play. */
  playId?: string | null;
}

export const playTicket = (env: Env["Bindings"], { quizId, resultValue, xp, daily, playId }: TicketPlay) => seal(env, FOR, [quizId, resultValue, xp, Date.now(), daily, playId]);

/** Null for a ticket that is not ours, was changed or is too old. */
export async function readTicket(env: Env["Bindings"], ticket: string): Promise<(TicketPlay & { at: number }) | null> {
  const play = await open<[string, string | null, number, number, string?, string?]>(env, FOR, ticket);
  if (!play) return null;
  const [quizId, resultValue, xp, at, daily = null, playId = null] = play;
  return Date.now() - at < TICKET_DAYS * 864e5 ? { quizId, resultValue, xp, at, daily, playId } : null;
}

/** Says when a play started, by our clock. */
export const playStart = (env: Env["Bindings"], quizId: string, playId: string) => seal(env, START_FOR, [playId, quizId, Date.now()]);

/** When a play ended. The browser says how long the result waited for a connection, and it is believed only when we saw this same play
 *  start a little before that. Any other play ends when it arrives, or a day could be made up. */
export async function endOfPlay(env: Env["Bindings"], quizId: string, { play_id, start, waited_ms }: Pick<CreateQuizResult, "play_id" | "start" | "waited_ms">, now: Date): Promise<Date> {
  if (!play_id || !start || !waited_ms) return now;
  const opened = await open<[string, string, number]>(env, START_FOR, start);
  if (!opened || opened[0] !== play_id || opened[1] !== quizId) return now;
  const [began, ended] = [opened[2], now.getTime() - waited_ms];
  const believed = ended >= began - 60e3 && ended <= began + LATE.hours * 36e5 && now.getTime() - began < LATE.days * 864e5;
  return believed ? new Date(Math.max(began, ended)) : now;
}

/** The streak of a visitor, and the last challenge that they played. */
export interface VisitorDays {
  streak: StreakState;
  daily: string | null;
}
export const visitorDays = (env: Env["Bindings"], days: VisitorDays) => seal(env, STREAK_FOR, days);
/** It does not expire: a streak ends by itself. */
export const readVisitorDays = (env: Env["Bindings"], sealed: string) => open<VisitorDays>(env, STREAK_FOR, sealed);
