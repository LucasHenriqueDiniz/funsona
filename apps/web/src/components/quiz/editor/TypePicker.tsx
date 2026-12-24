import type { CSSProperties } from "react";
import { type QuizType, TIERS } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import type { KeptDraft } from "@/lib/editable-quiz";
import { TYPE_NAMES } from "@/lib/quiz-look";
import { TIER_HUES } from "../play/tier-list";
import RevealDemo from "./RevealDemo";
import { SAMPLES } from "./samples";

const TYPES: { type: QuizType; text: string; example: string }[] = [
  { type: "PERSONALITY", text: "Cada resposta puxa para um dos resultados que você escreve.", example: "Qual viagem combina com você?" },
  { type: "TRIVIA", text: "Perguntas com uma resposta certa. No fim, a pessoa vê quantas acertou.", example: "Quanto você sabe de capitais?" },
  { type: "DUEL", text: "Dois lados e um voto. Depois de votar, aparece o que todo mundo escolheu.", example: "Praia ou serra?" },
  { type: "GUESS", text: "A imagem aparece aos poucos, e responder antes vale mais.", example: "Que cidade é essa?" },
  { type: "TIER", text: "Itens para arrumar de S a D e uma imagem para mandar aos amigos.", example: "O melhor sabor de batata" },
];

/** Each type playing by itself, small. */
function Example({ type }: { type: QuizType }) {
  switch (type) {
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
        <div className="mini-duel">
          <span><img src={SAMPLES.praia} alt="" /><b className="title">62%</b></span>
          <span><img src={SAMPLES.serra} alt="" /><b className="title">38%</b></span>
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
  onResume?: (kept: KeptDraft) => void;
  onDiscard?: (kept: KeptDraft) => void;
  onBack?: () => void;
}

/** The first thing the editor asks. */
export default function TypePicker({ current, kept = [], onPick, onResume, onDiscard, onBack }: TypePickerProps) {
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
      <h2 className="title text-[clamp(2.4rem,7vw,3.4rem)]">{current ? "Trocar o tipo" : "Que tipo de quiz?"}</h2>
      {current && <p className="mt-1 text-lg text-[var(--color-text-secondary)]">O título, a capa e o que você já escreveu ficam guardados.</p>}
      <ul className="types">
        {TYPES.map(({ type, text, example }) => (
          <li key={type}>
            <button type="button" onClick={() => onPick(type)} aria-current={current === type ? "true" : undefined} className="type night tinted" data-type={type}>
              <span className="type-show" aria-hidden="true"><Example type={type} /></span>
              <span className="type-words">
                <span className="title type-name">{TYPE_NAMES[type]}</span>
                <span className="type-text">{text}</span>
                <span className="type-example">Ex.: {example}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
