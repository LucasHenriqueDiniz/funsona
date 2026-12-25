import { useSyncExternalStore } from "react";
import type { CreateQuizResult } from "@funsona/shared";

// The plays that ended on this device and that the API has not taken yet. Each one waits here before it is sent for the first
// time, so a connection that drops or a page that closes does not lose it. lib/send-plays.ts sends them.

export interface PendingPlay {
  /** The same every time that it is sent, so the API counts it once. */
  id: string;
  quizId: string;
  /** Whose it is: null for who has no account, and missing while nobody knew. */
  user?: string | null;
  result: Pick<CreateQuizResult, "result_type" | "result_value" | "answers" | "left_at">;
  /** What the API signed when the play started. */
  start?: string;
  /** By the clock of this device. */
  ended: number;
  /** Who the person turned out to be. */
  title: string;
  imageUrl?: string;
}

const KEY = "funsona:pending-plays";
const MOST = 20;
/** Less than the API remembers a play for: apps/api/src/lib/retention.ts. */
const DAYS = 30;

/** Null while the browser keeps them. One that refuses storage has them only while the page is open. */
let inPage: PendingPlay[] | null = null;
/** The plays of another person who uses this browser. They wait for them. */
const ofOthers = new Set<string>();
let sending = { trying: false, failed: false };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

function read(): PendingPlay[] {
  if (inPage) return inPage;
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as PendingPlay[];
  } catch {
    return [];
  }
}
function write(plays: PendingPlay[]) {
  try {
    if (plays.length) localStorage.setItem(KEY, JSON.stringify(plays.slice(-MOST)));
    else localStorage.removeItem(KEY);
    inPage = null;
  } catch {
    inPage = plays;
  }
  tell();
}

/** From the oldest. */
export const pendingPlays = () => read().filter(({ id, ended }) => !ofOthers.has(id) && Date.now() - ended < DAYS * 864e5);
export const keepPlay = (play: PendingPlay) => write([...read(), play]);
export const dropPlay = (id: string) => write(read().filter((play) => play.id !== id));
/** The start can arrive after the end, in a quiz of one question. */
export function signPlay(id: string, start: string) {
  if (read().some((play) => play.id === id)) write(read().map((play) => (play.id === id ? { ...play, start } : play)));
}
export function leaveToOwner(id: string) {
  ofOthers.add(id);
  tell();
}
export function setSending(now: Partial<typeof sending>) {
  sending = { ...sending, ...now };
  tell();
}

export const survivesThePage = () => inPage === null;

/** How a play that is not saved stands: on its first try, on another one, or waiting for the connection or for the button. */
export type Unsaved = "first" | "again" | "waiting";
export const standing = (quizId: string): Unsaved | null =>
  pendingPlays().some((play) => play.quizId === quizId) ? (!sending.failed ? "first" : sending.trying ? "again" : "waiting") : null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
/** Null when every play of the quiz is saved. */
export const useUnsaved = (quizId: string) => useSyncExternalStore(subscribe, () => standing(quizId), () => null);
