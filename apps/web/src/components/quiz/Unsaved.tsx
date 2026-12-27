import { useEffect, useRef } from "react";
import { survivesThePage, useUnsaved } from "@/lib/pending-plays";
import { sendPlays } from "@/lib/send-plays";
import { say, text } from "@/lib/say";

const WORDS = {
  day: { saving: text("Salvando seu dia…"), not: text("Seu dia ainda não foi salvo."), kept: text("Está guardado neste aparelho.") },
  play: { saving: text("Salvando sua jogada…"), not: text("Sua jogada ainda não foi salva."), kept: text("Está guardada neste aparelho.") },
  vote: { saving: text("Salvando seu voto…"), not: text("Seu voto ainda não foi salvo."), kept: text("Está guardado neste aparelho.") },
};

/** What the person played and the API does not have yet, with a button to try again. `fromTheStart` speaks of the first try too, where there is
 *  no result that says it by itself. */
export default function Unsaved({ quizId, what, fromTheStart = false }: { quizId: string; what: keyof typeof WORDS; fromTheStart?: boolean }) {
  const state = useUnsaved(quizId);
  const shown = state && (state !== "first" || fromTheStart) ? state : null;
  const { saving, not, kept } = WORDS[what];

  // The button that had the focus is gone: back to the title.
  const pressed = useRef(false);
  useEffect(() => {
    if (shown || !pressed.current) return;
    pressed.current = false;
    if (document.activeElement === document.body) document.querySelector<HTMLElement>("h1[tabindex]")?.focus({ preventScroll: true });
  }, [shown]);

  return (
    <div role="status">
      {shown && (
        <div className="unsaved">
          <p>{shown === "first" ? <strong>{say(saving)}</strong> : <><strong>{say(not)}</strong> {shown === "again" ? say("Tentando de novo…") : survivesThePage() ? say(kept) : say("Deixe esta página aberta.")}</>}</p>
          {shown !== "first" && <button type="button" className="btn" onClick={() => { pressed.current = true; void sendPlays(); }}>{say("Tentar de novo")}</button>}
        </div>
      )}
    </div>
  );
}
