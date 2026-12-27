import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { FriendScore } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { hueOfName } from "@/lib/friends";
import { whatsappLink } from "@/lib/share-result";
import { FRIENDS_PLACE } from "@/lib/scenes";
import type { QuizPayload } from "../quiz/play/quiz-content";
import { say } from "@/lib/say";

/** The questions as the play screen reads them. */
export const asPayload = ({ code, title, questions }: { code: string; title: string; questions: { id: string; text: string; options: { id: string; text: string }[] }[] }): QuizPayload => ({
  id: "",
  slug: code,
  title,
  cover_url: FRIENDS_PLACE,
  type: "TRIVIA",
  content: { questions },
});

/** The first letter of a nickname, on the colour of the nickname. */
export function Face({ name }: { name: string }) {
  return <span className="friend-face title" style={{ "--c": hueOfName(name) } as CSSProperties} aria-hidden="true">{[...name][0].toLocaleUpperCase("pt-BR")}</span>;
}

/** Everybody who played, the one who knows the author best first. */
export function Board({ plays, total, mine }: { plays: FriendScore[]; total: number; mine?: string }) {
  return (
    <ol className="mt-4 grid gap-2">
      {plays.map(({ id, name, score }) => (
        // Between two with the same score nobody is ahead.
        <li key={id} className="friend" data-me={id === mine ? "" : undefined}>
          <span className="friend-place title"><span className="sr-only">{say("Lugar")} </span>{plays.filter((other) => other.score > score).length + 1}</span>
          <Face name={name} />
          <span className="friend-name">{name}{id === mine && <small>{say("Você")}</small>}</span>
          <span className="friend-score title">{score}/{total}</span>
        </li>
      ))}
    </ol>
  );
}

/** The link, to copy or to send. */
export function SendLink({ url, message, plain = false }: { url: string; message: string; plain?: boolean }) {
  const [copied, setCopied] = useState<"yes" | "refused" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
      setTimeout(() => setCopied(null), 2500);
    } catch {
      // The browser inside another app may not let a page copy. The link is on the screen to be selected.
      setCopied("refused");
    }
  }
  return (
    <div className="grid gap-2.5">
      <div className="friend-link">
        <span className="select-all">{url.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={() => void copy()} className="btn btn-quiet !px-4"><Icon name={copied === "yes" ? "check" : "link"} />{copied === "yes" ? say("Copiado") : say("Copiar")}</button>
      </div>
      <p role="status" className={copied === "refused" ? "leading-snug" : "sr-only"}>{copied === "yes" ? say("Link copiado.") : copied === "refused" && say("Este navegador não deixou copiar. Selecione o link acima.")}</p>
      <a href={whatsappLink({ text: message, url })} target="_blank" rel="noopener noreferrer" className={`btn ${plain ? "btn-quiet" : "btn-play"}`}><Icon name="whatsapp" className="h-6 w-6" />{say("Mandar no WhatsApp")}</a>
    </div>
  );
}

/** A button that asks again in its own place, for what cannot be undone. */
export function Sure({ label, question, yes, onYes, children }: { label: string; question: string; yes: string; onYes: () => Promise<string | null>; children: ReactNode }) {
  const [state, setState] = useState<"no" | "asking" | "busy">("no");
  const [error, setError] = useState("");
  const button = useRef<HTMLButtonElement>(null);
  function keep() {
    setError("");
    flushSync(() => setState("no"));
    button.current?.focus();
  }
  if (state === "no") return <button ref={button} type="button" onClick={() => setState("asking")} aria-label={label} className="act -ml-3">{children}</button>;
  return (
    <div role="group" aria-label={label} className="grid gap-3">
      <p role="status" className="font-semibold leading-snug">{error || question}</p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          autoFocus
          disabled={state === "busy"}
          onClick={async () => {
            setState("busy");
            const failed = await onYes();
            if (!failed) return;
            setError(failed);
            setState("asking");
          }}
          className="btn btn-bad"
        >
          {state === "busy" ? say("Apagando…") : yes}
        </button>
        <button type="button" disabled={state === "busy"} onClick={keep} className="btn btn-quiet">{say("Manter")}</button>
      </div>
    </div>
  );
}
