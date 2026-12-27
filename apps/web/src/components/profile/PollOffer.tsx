import { useEffect, useRef, useState } from "react";
import type { ProfileQuiz } from "./ProfileSections";
import { say } from "@/lib/say";

type State = { at: "offered" | "busy" | "undone" } | { at: "done"; undo: (() => Promise<string | null>) | null };

/** Offers to turn a quiz into the poll that it looks like. The site only suggests: who changes it is the author. */
export default function PollOffer({ quiz, onDismiss }: { quiz: ProfileQuiz; onDismiss: () => void }) {
  const [state, setState] = useState<State>({ at: "offered" });
  const [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // The button that was pressed is gone, and the keyboard goes on from what took its place.
  const moved = state.at === "done" || state.at === "undone";
  useEffect(() => {
    if (moved) box.current?.focus({ preventScroll: true });
  }, [moved]);

  async function change() {
    setState({ at: "busy" });
    setError("");
    const { toPoll } = await import("@/lib/to-poll");
    const changed = await toPoll(quiz.slug);
    if (changed.error === null) return setState({ at: "done", undo: changed.undo });
    setError(changed.error);
    setState({ at: "offered" });
  }
  async function undo(back: () => Promise<string | null>) {
    setState({ at: "busy" });
    const failed = await back();
    setError(failed ?? "");
    setState(failed ? { at: "done", undo: back } : { at: "undone" });
  }

  return (
    <div ref={box} tabIndex={-1} role="group" aria-label={say("Sugestão para o quiz {0}", quiz.title)} className="note mt-2 !block !p-3 outline-none">
      <div role="status">
        {state.at === "done" ? (
          <p><strong>{say("Pronto, agora é uma enquete.")}</strong> {say("O link é o mesmo.")}</p>
        ) : state.at === "undone" ? (
          <p>{say("O quiz voltou a ser como era.")}{quiz.ads_eligible ? say(" Ele aparece nas listas de novo depois que a gente ler.") : ""}</p>
        ) : (
          <>
            <p className="font-bold">{say("Parece uma enquete")}</p>
            <p className="text-[var(--color-text-secondary)]">
              {say("Quem vota vê a porcentagem de cada opção, e não existe resposta certa. As perguntas, as opções e o link ficam iguais.")}
              {quiz.ads_eligible ? say(" O quiz sai das listas do site até a gente ler de novo.") : ""}
            </p>
          </>
        )}
        {error && <p className="mt-1 font-semibold text-[var(--bad-text)]">{error}</p>}
      </div>
      {state.at !== "undone" && (
        <div className="mt-2.5 grid gap-1.5">
          {state.at === "done" ? (
            <>
              <a href={`/quiz/${quiz.slug}`} className="btn btn-play !px-3 !no-underline">{say("Ver a enquete")}</a>
              {state.undo && <button type="button" onClick={() => void undo(state.undo!)} className="act justify-center">{say("Desfazer")}</button>}
            </>
          ) : (
            <>
              <button type="button" onClick={() => void change()} disabled={state.at === "busy"} className="btn btn-play !px-3">{state.at === "busy" ? say("Mudando…") : say("Virar enquete")}</button>
              <button type="button" onClick={onDismiss} disabled={state.at === "busy"} className="act justify-center">{say("Deixar como está")}</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
