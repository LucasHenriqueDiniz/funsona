import { type CosmeticSlot, type Counted, type NextPiece } from "@funsona/shared";
import { number, say, text, type Unsaid } from "@/lib/say";

/** What a saved play brought to the wardrobe. */
export interface PlayedPieces {
  fresh: string[];
  next: NextPiece | null;
}

const UNITS: Record<Counted, [Unsaid, Unsaid]> = {
  quiz_count: [text("quiz jogado"), text("quizzes jogados")],
  xp: [text("XP"), text("XP")],
  streak: [text("dia seguido"), text("dias seguidos")],
  quiz_created: [text("quiz criado"), text("quizzes criados")],
  likes_received: [text("curtida recebida"), text("curtidas recebidas")],
};
export const counted = (n: number, of: Counted) => `${number(n)} ${say(UNITS[of][n === 1 ? 0 : 1])}`;

/** What each slot is called when a piece of it opens. */
export const NEW_PIECE: Record<CosmeticSlot, Unsaid> = { banner: text("Novo banner"), frame: text("Nova moldura"), name: text("Novo estilo de nome"), comment: text("Novo balão de comentário") };
