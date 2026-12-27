import { useEffect, useState } from "react";
import type { RankingGlance } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";

// The header, the column beside the quizzes and the strip of a phone ask for the same thing on the same page.
let asked: Promise<RankingGlance | null> | null = null;
const listeners = new Set<() => void>();

const ask = () => (asked ??= apiFetch<RankingGlance>("/leaderboard/glance", { auth: "optional" }).then(({ data }) => data));

/** After a result is saved, everybody who shows a place asks again. */
export function refreshRanking() {
  asked = null;
  listeners.forEach((listener) => listener());
}

/** undefined while it loads, null when there is nothing to show. */
export function useRanking(): RankingGlance | null | undefined {
  const [glance, setGlance] = useState<RankingGlance | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    const read = () => void ask().then((answer) => active && setGlance(answer));
    read();
    listeners.add(read);
    return () => {
      active = false;
      listeners.delete(read);
    };
  }, []);
  return glance;
}
