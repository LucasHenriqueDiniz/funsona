import type { CSSProperties } from "react";
import { type QuizType, TIERS } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import type { KeptDraft } from "@/lib/editable-quiz";
import { TYPE_ASKS, TYPE_NAMES } from "@/lib/quiz-look";
import { TIER_HUES } from "../play/tier-list";
import RevealDemo from "./RevealDemo";
import { SAMPLES } from "./samples";
import { say, text } from "@/lib/say";

/** A quiz for friends is not a type of quiz: it has an address and an editor of its own. */
type Offered = QuizType | "FRIENDS";
const TYPES: Offered[] = ["PERSONALITY", "TRIVIA", "FRIENDS", "DUEL", "GUESS", "TIER"];
const ASKS: Record<Offered, (typeof TYPE_ASKS)[QuizType]> = {
  ...TYPE_ASKS,
  FRIENDS: { name: text("Quanto meus amigos me conhecem"), text: text("Você responde sobre você e manda o link. Depois vê quem acertou o quê."), example: text("Qual é a minha comida favorita?") },
};

/** Each type playing by itself, small. */
function Example({ type }: { type: Offered }) {
  switch (type) {
    case "FRIENDS":
      return (
        <div className="mini-friends">
          <p className="title">{say("Quem me conhece")}</p>
          {[[say("Bia"), "9/10", 350], [say("Téo"), "7/10", 200], [say("Caio"), "3/10", 120]].map(([name, score, hue]) => <p key={name} style={{ "--c": hue } as CSSProperties}><i className="title">{String(name)[0]}</i>{name}<b>{score}</b></p>)}
        </div>
      );
    case "TRIVIA":
      return (
        <div className="mini-trivia">
          <p className="title">{say("Qual é a capital da Austrália?")}</p>
          {[say("Sydney"), say("Camberra"), say("Melbourne")].map((text, i) => <p key={text} data-right={i === 1 ? "" : undefined}><b className="title">{"ABC"[i]}</b>{text}</p>)}
        </div>
      );
    case "PERSONALITY":
      return (
        <div className="mini-cast">
          <p className="title">{say("E você é…")}</p>
          <div>{[SAMPLES.serra, SAMPLES.praia, SAMPLES.cidade, SAMPLES.cachoeira].map((src, i) => <img key={src} src={src} alt="" style={{ "--i": i } as CSSProperties} />)}</div>
        </div>
      );
    case "DUEL":
      return (
        <div className="mini-poll">
          {[[say("Praia"), 48], [say("Serra"), 31], [say("Cidade"), 21]].map(([text, share]) => <p key={text} style={{ "--share": share } as CSSProperties}>{text}<b>{share}%</b></p>)}
        </div>
      );
    case "GUESS":
      return <RevealDemo effect="tiles" src={SAMPLES.lisboa} />;
    case "TIER":
      return (
        <div className="mini-tier">
          {TIERS.slice(0, 3).map((tier, row) => (
            <div key={tier} style={{ "--tier": TIER_HUES[tier] } as CSSProperties}>
              <b className="title">{tier}</b>
              {[[SAMPLES.sal, SAMPLES.churrasco], [SAMPLES.queijo], [SAMPLES.tradicional, SAMPLES.jalapeno]][row].map((src, i) => <img key={src} src={src} alt="" style={{ "--i": row * 2 + i } as CSSProperties} />)}
            </div>
          ))}
        </div>
      );
  }
}

interface TypePickerProps {
  /** The type the quiz has now, when this is a change of mind. */
  current?: QuizType;
  /** What was being written in this browser and was not published. */
  kept?: KeptDraft[];
  onPick: (type: QuizType) => void;
  /** Opens the friends mode. Without it, the mode is not offered. */
  onFriends?: () => void;
  onResume?: (kept: KeptDraft) => void;
  onDiscard?: (kept: KeptDraft) => void;
  onBack?: () => void;
}

/** The first thing the editor asks. */
export default function TypePicker({ current, kept = [], onPick, onFriends, onResume, onDiscard, onBack }: TypePickerProps) {
  return (
    <div className="pb-16">
      {onBack && <button type="button" onClick={onBack} className="act -ml-3 mb-2"><Icon name="back" />{say("Voltar a editar")}</button>}
      {kept.map((one) => (
        <div key={one.id} className="kept">
          <p><span className="title">{one.draft.title.trim() || say("Quiz sem título")}</span><span className="text-[var(--color-text-secondary)]">{say(TYPE_NAMES[one.draft.type])}{say(", ainda não publicado. Está guardado só neste aparelho.")}</span></p>
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onDiscard?.(one)} className="act">{say("Descartar")}</button>
            <button type="button" onClick={() => onResume?.(one)} className="btn btn-play">{say("Continuar")}</button>
          </span>
        </div>
      ))}
      <h2 className="title text-[clamp(2.4rem,7vw,3.4rem)]">{say("O que você quer descobrir?")}</h2>
      {current && <p className="mt-1 text-lg text-[var(--color-text-secondary)]">{say("O título, a capa e o que você já escreveu ficam guardados.")}</p>}
      <ul className="types">
        {TYPES.filter((type) => type !== "FRIENDS" || onFriends).map((type) => (
          <li key={type}>
            <button type="button" onClick={() => (type === "FRIENDS" ? onFriends!() : onPick(type))} aria-current={current === type ? "true" : undefined} className="type night tinted" data-type={type}>
              <span className="type-show" aria-hidden="true"><Example type={type} /></span>
              <span className="type-words">
                <span className="title type-name">{say(ASKS[type].name)}</span>
                <span className="type-text">{say(ASKS[type].text)}</span>
                <span className="type-example">{say("Ex.:")} {say(ASKS[type].example)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
