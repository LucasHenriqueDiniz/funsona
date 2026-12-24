import { type Cosmetic, type CosmeticSlot, type Counted, type NextPiece } from "@funsona/shared";

/** What a saved play brought to the wardrobe. */
export interface PlayedPieces {
  fresh: string[];
  next: NextPiece | null;
}

const UNITS: Record<Counted, [string, string]> = {
  quiz_count: ["quiz jogado", "quizzes jogados"],
  xp: ["XP", "XP"],
  streak: ["dia seguido", "dias seguidos"],
  quiz_created: ["quiz criado", "quizzes criados"],
  likes_received: ["curtida recebida", "curtidas recebidas"],
};
export const counted = (n: number, of: Counted) => `${n.toLocaleString("pt-BR")} ${UNITS[of][n === 1 ? 0 : 1]}`;

/** What each slot is called when a piece of it opens. */
export const NEW_PIECE: Record<CosmeticSlot, string> = { banner: "Novo banner", frame: "Nova moldura", name: "Novo estilo de nome", comment: "Novo balão de comentário" };

/** "Nova moldura: Costura", for a screen reader and for a list of them. */
export const newPiece = ({ slot, name }: Cosmetic) => `${NEW_PIECE[slot]}: ${name}`;
