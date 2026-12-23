import type { Answers } from "@/components/quiz/play/quiz-content";

/** The play that ended in this tab: it brings the result back after the login, and lets the comment box know who the
 *  person turned out to be. It goes away with the tab. */
export interface LastPlay {
  answers: Answers;
  title: string;
  imageUrl?: string;
  /** What the newer games need to draw their result again. Each one knows its own. */
  game?: unknown;
}

const playKey = (slug: string) => `funsona:play:${slug}`;
const draftKey = (slug: string) => `funsona:comment:${slug}`;

// A browser may refuse storage. Nothing here is worth an error on screen.
function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string | null) {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // See above.
  }
}

export function readPlay(slug: string): LastPlay | null {
  try {
    return JSON.parse(read(playKey(slug)) ?? "null") as LastPlay | null;
  } catch {
    return null;
  }
}
export const savePlay = (slug: string, play: LastPlay | null) => write(playKey(slug), play && JSON.stringify(play));

/** The comment somebody was writing when they went to log in. */
export const readDraft = (slug: string) => read(draftKey(slug)) ?? "";
export const saveDraft = (slug: string, text: string) => write(draftKey(slug), text.trim() ? text : null);
