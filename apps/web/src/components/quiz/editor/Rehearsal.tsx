import { lazy, Suspense, useEffect, useRef, type CSSProperties } from "react";
import { hueOf } from "@/lib/quiz-look";
import type { QuizPayload } from "../play/quiz-content";
import { say } from "@/lib/say";

// Each game comes only when its author wants to try it.
const GAMES = {
  TRIVIA: lazy(() => import("../QuizPlay")),
  PERSONALITY: lazy(() => import("../QuizPlay")),
  DUEL: lazy(() => import("../play/PollPlay")),
  GUESS: lazy(() => import("../play/GuessPlay")),
  TIER: lazy(() => import("../play/TierPlay")),
};

/** The quiz as whoever plays it will see it, over the editor. Nothing is saved. */
export default function Rehearsal({ quiz, onLeave }: { quiz: QuizPayload; onLeave: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  const Game = GAMES[quiz.type];
  return (
    <dialog ref={dialog} aria-label={say("Testar o quiz")} className="rehearsal night tinted" style={{ "--hue": hueOf(quiz), "--page-hue": hueOf(quiz) } as CSSProperties} onClose={onLeave}>
      <Suspense fallback={<p className="grid min-h-dvh place-content-center"><span className="spin" aria-hidden="true" /><span className="sr-only">{say("Abrindo…")}</span></p>}>
        <Game quiz={quiz} onLeave={onLeave} />
      </Suspense>
    </dialog>
  );
}
