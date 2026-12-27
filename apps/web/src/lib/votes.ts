import type { Answers } from "@/components/quiz/play/quiz-content";

// What this browser voted in each poll: a person votes once, and whoever comes back sees the totals. The site keeps only how many
// votes each option has, so this is the one place that knows which were theirs.

const KEY = "funsona:votes";
const MOST = 200;

type Kept = [quizId: string, answers: Answers][];

function read(): Kept {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? (kept as Kept) : [];
  } catch {
    return [];
  }
}

export const votesIn = (quizId: string): Answers => read().find(([id]) => id === quizId)?.[1] ?? {};

export function keepVotes(quizId: string, answers: Answers) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...read().filter(([id]) => id !== quizId), [quizId, answers]].slice(-MOST)));
  } catch {
    // A browser may refuse storage: the vote counts, and the poll asks again next time.
  }
}
