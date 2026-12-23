import { useCallback, useEffect, useRef, useState } from "react";
import type { RankingClimb } from "@funsona/shared";
import { apiFetch, getSessionToken } from "@/lib/auth-fetch";
import { claimGuestPlays, CLIMB_ID, keepTicket } from "@/lib/guest-plays";
import { readPlay } from "@/lib/last-play";
import { refreshRanking } from "@/lib/use-ranking";
import { COMMENTS_ID } from "../use-comments";
import type { Answers } from "./quiz-content";

/** What the API answers to a saved result. The XP is 0 for a visitor and for a quiz played before. */
export interface SavedPlay {
  xp_gained: number;
  climb?: RankingClimb | null;
  /** For a visitor: what this play would be worth with an account, and the ticket that makes it count later. */
  guest?: { xp: number; claim: string; climb: RankingClimb } | null;
}

/** Where the page of a result opens for who comes back from the login or the sign-up. */
export const comesBack = () => [COMMENTS_ID, CLIMB_ID].includes(window.location.hash.slice(1));

interface Finished {
  result_type: "TRIVIA_SUM" | "PERSONALITY_TALLY";
  result_value: string;
  /** What was chosen, for the types that show what everybody chose. */
  answers?: Answers;
}

/** Saves one play. `nearEnd` is when to find out who is playing: Clerk can take seconds to answer, or never do it, and the
 *  save has to start before the person leaves the result. A `rehearsal` is the author trying the quiz: nothing is saved. */
export function useSavedPlay(quizId: string, { nearEnd, rehearsal = false }: { nearEnd: boolean; rehearsal?: boolean }) {
  const [saved, setSaved] = useState<SavedPlay | null>(null);
  const auth = useRef<"optional" | "none">("optional");
  // One play, from the first question to the result. "Jogar Novamente" starts another, so an answer from the API that
  // arrives late knows it is not about the result on screen.
  const play = useRef({ sent: false });

  useEffect(() => {
    if (!nearEnd || rehearsal) return;
    void getSessionToken().then((token) => {
      auth.current = token ? "optional" : "none";
    });
  }, [nearEnd, rehearsal]);

  /** False when this play was already sent. */
  const save = useCallback((finished: Finished): boolean => {
    const thisPlay = play.current;
    if (thisPlay.sent) return false;
    thisPlay.sent = true;
    if (rehearsal) return true;

    // The result does not wait for this. `keepalive` lets it finish if the person leaves the page, and if it
    // fails there is no XP badge and nothing else changes.
    // Auth is optional here on purpose: anonymous plays are still recorded, they just don't earn XP for anyone.
    void apiFetch<SavedPlay>(`/quizzes/${quizId}/results`, {
      method: "POST",
      keepalive: true,
      auth: auth.current,
      body: JSON.stringify(finished),
    }).then(({ data }) => {
      if (!data) return;
      if (play.current === thisPlay) setSaved(data);
      if (data.guest) keepTicket(data.guest.claim);
      if (data.xp_gained > 0) refreshRanking();
    });
    return true;
  }, [quizId, rehearsal]);

  const again = useCallback(() => {
    play.current = { sent: false };
    setSaved(null);
  }, []);
  /** Back from the login: the result on screen was saved when it first showed. If it was with no account, it now gets an
   *  owner. */
  const alreadySaved = useCallback(() => {
    play.current.sent = true;
    void claimGuestPlays().then((claimed) => claimed && setSaved(claimed));
  }, []);

  return { saved, save, again, alreadySaved };
}

/** Somebody who left the result to log in comes back to it, in front of the comments. It was saved when it first showed. */
export function useComeBack<Game>(slug: string, rehearsal: boolean, show: (game: Game) => void) {
  const [back, setBack] = useState(false);
  const showing = useRef(show);
  useEffect(() => {
    if (rehearsal || !comesBack()) return;
    const game = readPlay(slug)?.game;
    if (!game) return;
    showing.current(game as Game);
    setBack(true);
  }, [slug, rehearsal]);
  useEffect(() => {
    if (back) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, [back]);
}
