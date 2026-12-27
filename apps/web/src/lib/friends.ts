import { FRIENDS, friendsFrom, type FriendsQuestion, type StoredQuizContent } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";
import { DEFAULT_TITLE, readyQuestions } from "@/lib/friends-ready";
import { say, text, to } from "@/lib/say";

// What this browser keeps about the quizzes for friends: who it is, what it answered and what its owner is still writing.

const BROWSER = "funsona:friends-browser";
const PLAYS = "funsona:friends-plays";
const DRAFT = "funsona:friends-draft";

// A browser may refuse storage. The play still works then, and only cannot be found or deleted later from here.
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // See above.
  }
}

/** A random code that stands for this browser, and says nothing about it. The site keeps only a hash of it with each play. */
export function browserCode(): string {
  const kept = read<string>(BROWSER);
  if (typeof kept === "string") return kept;
  // Without storage the page keeps it, or nobody could delete what they have just sent.
  inPage ??= crypto.randomUUID();
  write(BROWSER, inPage);
  return inPage;
}
let inPage: string | undefined;

/** What this browser answered in a quiz. */
export interface MyPlay {
  id: string;
  answers: Record<string, string>;
  /** The questions that were wrong. The page never learns the right option. */
  wrong: string[];
}
const plays = () => read<Record<string, MyPlay>>(PLAYS) ?? {};
export const myPlay = (code: string): MyPlay | null => plays()[code] ?? null;
export function keepMyPlay(code: string, play: MyPlay | null) {
  const kept = plays();
  if (play) kept[code] = play;
  else delete kept[code];
  write(PLAYS, kept);
}

/** Deletes what this browser answered in a quiz. Says what went wrong, or null. */
export async function deleteMyPlay(code: string, id: string): Promise<string | null> {
  const res = await apiFetch(`/friends/${code}/plays/${id}`, { method: "DELETE", auth: "none", body: JSON.stringify({ browser: browserCode() }) });
  // 404: the author or the 90 days got there first.
  if (res.error && res.status !== 404) return say(NOT_NOW);
  keepMyPlay(code, null);
  return null;
}
export const NOT_NOW = text("Não deu certo agora. Veja a sua conexão e tente de novo.");

/** Questions about the author, written and not published. `right` is empty until the author answers. */
export interface FriendsDraft {
  title: string;
  questions: FriendsQuestion[];
}
export const friendsDraft = () => {
  const kept = read<FriendsDraft>(DRAFT);
  return kept && Array.isArray(kept.questions) ? kept : null;
};
export const keepFriendsDraft = (draft: FriendsDraft | null) => write(DRAFT, draft);

/** Takes what was written for another type to the friends mode, together with what was already waiting there. */
export function goToFriends({ title, content }: { title: string; content: StoredQuizContent }) {
  // One at a time: a question that is not finished stays behind, and the others go.
  const written = (content.questions ?? []).flatMap((question) => friendsFrom({ questions: [{ ...question, options: question.options?.filter(({ text }) => text?.trim()) }] }) ?? []);
  if (written.length > 0 || title.trim()) {
    const kept = friendsDraft();
    // Who came this way before has the same questions there already.
    const others = (kept?.questions ?? readyQuestions()).filter(({ id }) => !written.some((question) => question.id === id));
    keepFriendsDraft({ title: title.trim().slice(0, FRIENDS.title) || kept?.title || say(DEFAULT_TITLE), questions: [...written, ...others] });
  }
  window.location.href = to("/amigos/novo");
}

/** A colour that is always the same for the same nickname. */
export function hueOfName(name: string): number {
  let hash = 2166136261;
  for (const letter of name) hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  return (hash >>> 0) % 360;
}
