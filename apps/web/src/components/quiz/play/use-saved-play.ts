import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch, viewer, viewerId } from "@/lib/auth-fetch";
import { PUBLIC_API_BASE_URL } from "@/lib/public-env";
import { STREAK_ID } from "@/lib/daily";
import { claimGuestPlays, CLIMB_ID } from "@/lib/guest-plays";
import { readPlay } from "@/lib/last-play";
import { keepPlay, pendingPlays, signPlay } from "@/lib/pending-plays";
import { onSaved, sendPlays, type SavedPlay } from "@/lib/send-plays";
import { COMMENTS_ID } from "../use-comments";
import { inShort, type Answers, type QuizResult } from "./quiz-content";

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

interface Play {
  /** Missing until it is needed. */
  id?: string;
  start?: string;
  sent: boolean;
  leftAt: number | null;
}
const newPlay = (): Play => ({ sent: false, leftAt: null });

/** A random UUID. The older browsers do not have the function for it, and the play cannot end in an error. */
const newId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
const idOf = (play: Play) => (play.id ??= newId());

/** Saves one play, and counts where it stopped if the person leaves before the end: `at` is the question on screen, from 0.
 *  `nearEnd` is when to find out who is playing: Clerk can take seconds to answer, or never do it, and the
 *  save has to start before the person leaves the result. A `rehearsal` is the author trying the quiz: nothing is saved. */
export function useSavedPlay(quizId: string, { at, nearEnd, rehearsal = false }: { at: number; nearEnd: boolean; rehearsal?: boolean }) {
  const [saved, setSaved] = useState<SavedPlay | null>(null);
  // One play, from the first question to the result. "Jogar Novamente" starts another, so an answer from the API that
  // arrives late knows it is not about the result on screen.
  const play = useRef(newPlay());
  useEffect(() => onSaved((id, answer) => { if (id === play.current.id) setSaved(answer); }), []);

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
    if (nearEnd && !rehearsal) void viewer();
  }, [nearEnd, rehearsal]);

  // Without a connection at the end, this is what says on which day it was played. Each question asks again while there is none.
  const started = at > 0 || nearEnd;
  useEffect(() => {
    const thisPlay = play.current;
    if (!started || rehearsal || thisPlay.start || thisPlay.sent) return;
    const id = idOf(thisPlay);
    void apiFetch<{ start: string }>(`/quizzes/${quizId}/start?play=${id}`, { auth: "none" }).then(({ data }) => {
      if (!data || thisPlay.start) return;
      thisPlay.start = data.start;
      signPlay(id, data.start);
    });
  }, [quizId, started, at, rehearsal]);

  /** False when this play was already sent. */
  const save = useCallback((finished: Finished, result: QuizResult): boolean => {
    const thisPlay = play.current;
    if (thisPlay.sent) return false;
    thisPlay.sent = true;
    if (rehearsal) return true;

    // The result does not wait for this. The plays with no account are saved too: they just don't earn XP for anyone.
    keepPlay({ id: idOf(thisPlay), quizId, user: viewerId(), result: { ...finished, left_at: thisPlay.leftAt }, start: thisPlay.start, ended: Date.now(), ...inShort(result) });
    void sendPlays();
    return true;
  }, [quizId, rehearsal]);

  const again = useCallback(() => {
    play.current = newPlay();
    setSaved(null);
  }, []);
  /** Back from the login: the result on screen was sent when it first showed. If it was with no account, it now gets an
   *  owner. */
  const alreadySaved = useCallback(() => {
    play.current = { ...newPlay(), sent: true, id: pendingPlays().filter((play) => play.quizId === quizId).at(-1)?.id };
    void sendPlays().then(claimGuestPlays).then((claimed) => claimed && setSaved(claimed));
  }, [quizId]);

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
