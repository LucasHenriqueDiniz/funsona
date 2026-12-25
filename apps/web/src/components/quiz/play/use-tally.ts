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
