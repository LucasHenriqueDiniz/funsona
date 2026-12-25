import type { CSSProperties } from "react";
import { type QuizType, TIERS } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import type { KeptDraft } from "@/lib/editable-quiz";
import { TYPE_ASKS, TYPE_NAMES } from "@/lib/quiz-look";
import { TIER_HUES } from "../play/tier-list";
import RevealDemo from "./RevealDemo";
import { SAMPLES } from "./samples";

/** A quiz for friends is not a type of quiz: it has an address and an editor of its own. */
type Offered = QuizType | "FRIENDS";
const TYPES: Offered[] = ["PERSONALITY", "TRIVIA", "FRIENDS", "DUEL", "GUESS", "TIER"];
const ASKS: Record<Offered, (typeof TYPE_ASKS)[QuizType]> = {
  ...TYPE_ASKS,
  FRIENDS: { name: "Quanto meus amigos me conhecem", text: "Você responde sobre você e manda o link. Depois vê quem acertou o quê.", example: "Qual é a minha comida favorita?" },
};

/** Each type playing by itself, small. */
function Example({ type }: { type: Offered }) {
  switch (type) {
    case "FRIENDS":
      return (
        <div className="mini-friends">
          <p className="title">Quem me conhece</p>
          {[["Bia", "9/10", 350], ["Téo", "7/10", 200], ["Caio", "3/10", 120]].map(([name, score, hue]) => <p key={name} style={{ "--c": hue } as CSSProperties}><i className="title">{String(name)[0]}</i>{name}<b>{score}</b></p>)}
        </div>
      );
    case "TRIVIA":
      return (
        <div className="mini-trivia">
          <p className="title">Qual é a capital da Austrália?</p>
          {["Sydney", "Camberra", "Melbourne"].map((text, i) => <p key={text} data-right={i === 1 ? "" : undefined}><b className="title">{"ABC"[i]}</b>{text}</p>)}
        </div>
      );
    case "PERSONALITY":
      return (
        <div className="mini-cast">
          <p className="title">E você é…</p>
          <div>{[SAMPLES.serra, SAMPLES.praia, SAMPLES.cidade, SAMPLES.cachoeira].map((src, i) => <img key={src} src={src} alt="" style={{ "--i": i } as CSSProperties} />)}</div>
        </div>
      );
    case "DUEL":
      return (
        <div className="mini-poll">
          {[["Praia", 48], ["Serra", 31], ["Cidade", 21]].map(([text, share]) => <p key={text} style={{ "--share": share } as CSSProperties}>{text}<b>{share}%</b></p>)}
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
      {onBack && <button type="button" onClick={onBack} className="act -ml-3 mb-2"><Icon name="back" />Voltar a editar</button>}
      {kept.map((one) => (
        <div key={one.id} className="kept">
          <p><span className="title">{one.draft.title.trim() || "Quiz sem título"}</span><span className="text-[var(--color-text-secondary)]">{TYPE_NAMES[one.draft.type]}, ainda não publicado. Está guardado só neste aparelho.</span></p>
          <span className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onDiscard?.(one)} className="act">Descartar</button>
            <button type="button" onClick={() => onResume?.(one)} className="btn btn-play">Continuar</button>
          </span>
        </div>
      ))}
      <h2 className="title text-[clamp(2.4rem,7vw,3.4rem)]">O que você quer descobrir?</h2>
      {current && <p className="mt-1 text-lg text-[var(--color-text-secondary)]">O título, a capa e o que você já escreveu ficam guardados.</p>}
      <ul className="types">
        {TYPES.filter((type) => type !== "FRIENDS" || onFriends).map((type) => (
          <li key={type}>
            <button type="button" onClick={() => (type === "FRIENDS" ? onFriends!() : onPick(type))} aria-current={current === type ? "true" : undefined} className="type night tinted" data-type={type}>
              <span className="type-show" aria-hidden="true"><Example type={type} /></span>
              <span className="type-words">
                <span className="title type-name">{ASKS[type].name}</span>
                <span className="type-text">{ASKS[type].text}</span>
                <span className="type-example">Ex.: {ASKS[type].example}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
