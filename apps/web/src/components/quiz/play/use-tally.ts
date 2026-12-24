import { useEffect, useState } from "react";
import type { QuizTally } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";

/** What everybody chose in this quiz so far. Null until it arrives, and when there is nothing to tell. */
export function useTally(slug: string, rehearsal: boolean): QuizTally | null {
  const [tally, setTally] = useState<QuizTally | null>(null);
  useEffect(() => {
    if (rehearsal) return;
    void apiFetch<QuizTally>(`/quizzes/${slug}/tally`, { auth: "none" }).then(({ data }) => setTally(data));
  }, [slug, rehearsal]);
  return tally;
}

/** The share of each choice, from 0 to 100, with the vote just given: `mine`, when the tally is from before it. Null when nobody
 *  else has voted. */
export function shareOf(tally: QuizTally | null, key: string, choices: string[], mine?: string): { shares: Record<string, number>; votes: number } | null {
  const counted = tally?.[key];
  if (!counted) return null;
  const votes = choices.map((choice) => (counted[choice] ?? 0) + (choice === mine ? 1 : 0));
  const total = votes.reduce((sum, n) => sum + n, 0);
  if (total < 2) return null;
  const shares = choices.map((_, i) => Math.round((votes[i] / total) * 100));
  // Two rounded halves may add up to 101.
  if (choices.length === 2) shares[1] = 100 - shares[0];
  return { shares: Object.fromEntries(choices.map((choice, i) => [choice, shares[i]])), votes: total };
}
