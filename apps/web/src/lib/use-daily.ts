import { useEffect, useState } from "react";
import { dayInBrazil, NO_STREAK, streakOn, type DailyChallenge, type StreakView } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";
import { keptDays, type DoneToday } from "@/lib/daily";
import { pendingPlays } from "@/lib/pending-plays";

export interface Daily {
  challenge: DailyChallenge;
  streak: StreakView;
  /** Null until it is played. */
  done: DoneToday | null;
  /** When it ends, by the clock of this device. */
  ends: number;
}

interface Answer {
  challenge: DailyChallenge;
  ends: number;
}
// The card and the label over the first picture ask for the same thing on the same page.
let asked: Promise<Answer | null> | null = null;
/** Something happened after the server wrote the page, so what came with it is not to be trusted. The plays of a visitor may enter the
 *  account before the card is there to hear of it. */
let changed = false;
const listeners = new Set<() => void>();
const ask = () => (asked ??= apiFetch<DailyChallenge>("/daily", { auth: "optional" }).then(({ data }) => data && { challenge: data, ends: Date.now() + data.left_ms }));

/** After a play, and when a day gives way to the next. */
export function refreshDaily() {
  asked = null;
  changed = true;
  listeners.forEach((listener) => listener());
}

function standing({ challenge, ends }: Answer): Daily {
  const { day, mine, quiz } = challenge;
  const kept = keptDays();
  const result = kept.done?.day === day ? kept.done : null;
  const waiting = pendingPlays().find((play) => play.quizId === quiz.id && dayInBrazil(new Date(play.ended)) === day);
  const unsaved = waiting ? { day, title: waiting.title, imageUrl: waiting.imageUrl, unsaved: true } : null;
  const done = (mine ? (mine.done ? (result ?? { day }) : null) : result) ?? unsaved;
  return { challenge, ends, done, streak: streakOn(mine?.streak ?? kept.streak ?? NO_STREAK, day) };
}

/** undefined while it loads, null on a day with no challenge. `initial` is what the server already asked. */
export function useDaily(initial?: DailyChallenge): Daily | null | undefined {
  // The first render has to be the one of the server, which knows nothing of the device.
  const [daily, setDaily] = useState<Daily | null | undefined>(
    () => initial && { challenge: initial, ends: 0, done: initial.mine?.done ? { day: initial.day } : null, streak: streakOn(initial.mine?.streak ?? NO_STREAK, initial.day) },
  );
  useEffect(() => {
    let active = true;
    const read = () => void ask().then((answer) => active && setDaily(answer && standing(answer)));
    if (initial && !asked && !changed) asked = Promise.resolve({ challenge: initial, ends: Date.now() + initial.left_ms });
    read();
    listeners.add(read);
    return () => {
      active = false;
      listeners.delete(read);
      // Another page may be another person, or another day.
      if (listeners.size === 0) asked = null;
    };
  }, [initial]);
  return daily;
}
