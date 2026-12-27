import type { ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import type { Draft } from "@/lib/editable-quiz";
import { say } from "@/lib/say";

// The pieces that every tab of the editor is made of.

export interface TabProps {
  draft: Draft;
  /** Changes part of the quiz. What ends later, such as an upload, gives a function: by then the quiz is another. */
  change: (part: Partial<Draft> | ((draft: Draft) => Partial<Draft>)) => void;
  onUploading: (uploading: boolean) => void;
}

/** The id of the field that a schema path points to, such as content.questions.0.text. */
export const fieldId = (...path: (string | number)[]) => path.join("-");

// ── Lists ──
export const changed = <T,>(list: T[], at: number, part: Partial<T>): T[] => list.map((one, i) => (i === at ? { ...one, ...part } : one));
export const changedById = <T extends { id: string }>(list: T[], id: string, part: Partial<T>): T[] => list.map((one) => (one.id === id ? { ...one, ...part } : one));
export const without = <T,>(list: T[], at: number): T[] => list.filter((_, i) => i !== at);
export function swapped<T>(list: T[], at: number, by: 1 | -1): T[] {
  const next = [...list];
  [next[at], next[at + by]] = [next[at + by], next[at]];
  return next;
}

/** One question, duel or result: a box with its name on the edge. */
export function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li className="speech px-4 pb-4 pt-7 sm:px-7 sm:pb-6">
      <span className="speech-name">{name}</span>
      {children}
    </li>
  );
}

export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={label} title={say("Remover")} className="act shrink-0 !px-3"><Icon name="trash" /></button>;
}

/** Two arrows that change the order. */
export function MoveButtons({ what, at, count, onMove }: { what: string; at: number; count: number; onMove: (by: 1 | -1) => void }) {
  if (count < 2) return null;
  return (
    <span className="flex">
      <button type="button" onClick={() => onMove(-1)} disabled={at === 0} aria-label={say("Subir {0}", what)} title={say("Subir")} className="act !px-3"><Icon name="up" /></button>
      <button type="button" onClick={() => onMove(1)} disabled={at === count - 1} aria-label={say("Descer {0}", what)} title={say("Descer")} className="act !px-3"><Icon name="down" /></button>
    </span>
  );
}

export function AddButton({ children, onClick, id }: { children: ReactNode; onClick: () => void; id?: string }) {
  return <button id={id} type="button" onClick={onClick} className="btn btn-quiet mt-6 w-full"><Icon name="plus" />{children}</button>;
}
