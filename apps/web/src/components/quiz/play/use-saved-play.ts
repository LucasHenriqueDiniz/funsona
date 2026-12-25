import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayedDay, RankingClimb } from "@funsona/shared";
import { apiFetch, getSessionToken } from "@/lib/auth-fetch";
import { PUBLIC_API_BASE_URL } from "@/lib/public-env";
import { keepDay, keptDays, STREAK_ID } from "@/lib/daily";
import { claimGuestPlays, CLIMB_ID, keepTicket } from "@/lib/guest-plays";
import { readPlay } from "@/lib/last-play";
import type { PlayedPieces } from "@/lib/pieces";
import { refreshDaily } from "@/lib/use-daily";
import { refreshRanking } from "@/lib/use-ranking";
import { COMMENTS_ID } from "../use-comments";
import type { Answers } from "./quiz-content";

/** What the API answers to a saved result. The XP is 0 for a visitor and for a quiz played before. */
export interface SavedPlay {
  xp_gained: number;
  climb?: RankingClimb | null;
  pieces?: PlayedPieces | null;
  /** The days in a row, and whether this was the challenge of the day. */
  day?: PlayedDay | null;
  /** For a visitor: what this play would be worth with an account, and the ticket that makes it count later. */
  guest?: { xp: number; claim: string; climb: RankingClimb } | null;
}

/** Where the page of a result opens for who comes back from the login or the sign-up. */
export const comesBack = () => [COMMENTS_ID, CLIMB_ID, STREAK_ID].includes(window.location.hash.slice(1));

/** As plain text: a JSON body would first ask the API for permission, and the page is closing. */
const sendLeft = (quizId: string, at: number, before: number | null) => navigator.sendBeacon(`${PUBLIC_API_BASE_URL}/quizzes/${quizId}/left`, JSON.stringify({ at, before }));

interface Finished {
  result_type: "TRIVIA_SUM" | "PERSONALITY_TALLY";
  result_value: string;
  /** What was chosen, for the types that show what everybody chose. */
  answers?: Answers;
}

/** Somebody who opens a quiz and closes it at once did not start it. */
const STARTED_MS = 4000;

/** Saves one play, and counts where it stopped if the person leaves before the end: `at` is the question on screen, from 0.
 *  `nearEnd` is when to find out who is playing: Clerk can take seconds to answer, or never do it, and the
 *  save has to start before the person leaves the result. A `rehearsal` is the author trying the quiz: nothing is saved. */
export function useSavedPlay(quizId: string, { at, nearEnd, rehearsal = false }: { at: number; nearEnd: boolean; rehearsal?: boolean }) {
  const [saved, setSaved] = useState<SavedPlay | null>(null);
  const auth = useRef<"optional" | "none">("optional");
  // One play, from the first question to the result. "Jogar Novamente" starts another, so an answer from the API that
  // arrives late knows it is not about the result on screen.
  const play = useRef<{ sent: boolean; leftAt: number | null }>({ sent: false, leftAt: null });

  useEffect(() => {
    if (rehearsal) return;
    const opened = Date.now();
    function onLeave() {
      const { sent, leftAt } = play.current;
      if (sent || leftAt === at || (at === 0 && Date.now() - opened < STARTED_MS)) return;
      play.current.leftAt = at;
      sendLeft(quizId, at, leftAt);
    }
    // The page may never come back from hidden, so it is counted then. If it does come back, the count moves with it.
    const onHide = () => document.visibilityState === "hidden" && onLeave();
    document.addEventListener("visibilitychange", onHide);
    // A link of the site changes the page without hiding it.
    document.addEventListener("astro:before-swap", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("astro:before-swap", onLeave);
    };
  }, [quizId, at, rehearsal]);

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
      body: JSON.stringify({ ...finished, left_at: thisPlay.leftAt, days: keptDays().token }),
    }).then(({ data }) => {
      if (!data) return;
      if (play.current === thisPlay) setSaved(data);
      if (data.guest) keepTicket(data.guest.claim);
      if (data.day) {
        keepDay(data.day);
        refreshDaily();
      }
      if (data.xp_gained > 0) refreshRanking();
    });
    return true;
  }, [quizId, rehearsal]);

  const again = useCallback(() => {
    play.current = { sent: false, leftAt: null };
    setSaved(null);
  }, []);
  /** Back from the login: the result on screen was saved when it first showed. If it was with no account, it now gets an
   *  owner. */
  const alreadySaved = useCallback(() => {
    play.current.sent = true;
    void claimGuestPlays().then((claimed) => claimed && setSaved(claimed));
  }, []);

  /** The person had already played, on another day: there is only something to look at. */
  const nothingToSave = useCallback(() => {
    play.current.sent = true;
  }, []);

  return { saved, save, again, alreadySaved, nothingToSave };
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
