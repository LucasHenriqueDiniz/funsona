import { TIERS, type QuizTally, type Tier } from "@funsona/shared";
import { balanceText, loadForCanvas } from "@/lib/share-result";
import { hueOf } from "@/lib/quiz-look";
import { drawAddress, drawCover, drawPlace } from "./share-card";
import type { GameResult, Item, QuizPayload } from "./quiz-content";
import { say } from "@/lib/say";

/** The ids of the items of each row, in order. What is in none of them was not placed yet. */
export type Board = Record<Tier, string[]>;

export const EMPTY_BOARD: Board = { S: [], A: [], B: [], C: [], D: [] };
/** The hue of each row, from the hot one to the cold one. */
export const TIER_HUES: Record<Tier, number> = { S: 15, A: 50, B: 90, C: 150, D: 235 };

export const tierOf = (board: Board, id: string): Tier | null => TIERS.find((tier) => board[tier].includes(id)) ?? null;

/** The board with an item somewhere else: in a row, at a place in it, or out of all of them. */
export function moved(board: Board, id: string, tier: Tier | null, at?: number): Board {
  const next = Object.fromEntries(TIERS.map((row) => [row, board[row].filter((other) => other !== id)])) as Board;
  if (tier) next[tier].splice(at ?? next[tier].length, 0, id);
  return next;
}

/** Where everybody together puts an item: the middle of all the votes. Null while there are too few. */
export function crowdTier(tally: QuizTally | null, id: string): Tier | null {
  const votes = TIERS.map((tier) => tally?.[id]?.[tier] ?? 0);
  const total = votes.reduce((sum, n) => sum + n, 0);
  if (total < 5) return null;
  return TIERS[Math.round(votes.reduce((sum, n, i) => sum + n * i, 0) / total)];
}

export interface Compared {
  item: Item;
  mine: Tier;
  crowd: Tier | null;
  /** How many rows apart. */
  apart: number;
}

export function compared(items: Item[], board: Board, tally: QuizTally | null): Compared[] {
  return TIERS.flatMap((mine) =>
    board[mine].flatMap((id) => {
      const item = items.find((one) => one.id === id);
      const crowd = crowdTier(tally, id);
      return item ? [{ item, mine, crowd, apart: crowd ? Math.abs(TIERS.indexOf(mine) - TIERS.indexOf(crowd)) : 0 }] : [];
    })
  );
}

export function tierResult(list: Compared[]): GameResult {
  const best = list[0];
  const furthest = list.reduce<Compared | undefined>((most, one) => (one.apart > (most?.apart ?? 0) ? one : most), undefined);
  const counted = list.some(({ crowd }) => crowd);
  return {
    type: "game",
    value: best ? say("{0} no topo", best.item.text) : say("Lista vazia"),
    name: say("Sua tier list"),
    title: best ? say("{0} no topo", best.item.text) : say("Lista vazia"),
    description: furthest && furthest.apart > 1
      ? say("Onde você mais discorda de todo mundo: {0}. Você pôs em {1}, e a maioria põe em {2}.", furthest.item.text, furthest.mine, furthest.crowd)
      : counted
        ? say("Você pensa quase igual a todo mundo que já fez esta lista.")
        : say("Você é uma das primeiras pessoas a fazer esta lista. Mande para alguém que vai discordar."),
  };
}

const tint = (hue: number, light = 0.8) => `oklch(${light} 0.14 ${hue})`;

/** The board as a picture to send: the question on top and the five rows. */
export function boardCard(quiz: QuizPayload, items: Item[], board: Board) {
  return async (canvas: CanvasRenderingContext2D, width: number, height: number) => {
    const hue = hueOf(quiz);
    const margin = 48;
    await drawPlace(canvas, quiz, width, height);
    canvas.fillStyle = `oklch(0.155 0.035 ${hue} / 0.82)`;
    canvas.fillRect(0, 0, width, height);

    canvas.fillStyle = "#ffffff";
    canvas.textBaseline = "alphabetic";
    let size = 120;
    let lines: string[];
    do {
      size -= 4;
      canvas.font = `900 ${size}px "Sofia Sans Extra Condensed"`;
      lines = balanceText(canvas, quiz.title.toLocaleUpperCase("pt-BR"), width - margin * 2);
    } while (lines.length * size > 190 && size > 40);
    lines.forEach((line, i) => canvas.fillText(line, margin, margin + size * 0.8 + i * size * 0.9));

    const pictures = new Map(await Promise.all(items.map(async (item) => [item.id, await loadForCanvas(item.image_url)] as const)));
    const top = 260;
    const gap = 10;
    const rowHeight = (height - 160 - top - gap * 4) / 5;
    const label = 130;
    TIERS.forEach((tier, row) => {
      const y = top + row * (rowHeight + gap);
      canvas.fillStyle = `oklch(0.24 0.05 ${hue} / 0.92)`;
      canvas.fillRect(margin + label, y, width - margin * 2 - label, rowHeight);
      canvas.fillStyle = tint(TIER_HUES[tier]);
      canvas.fillRect(margin, y, label, rowHeight);
      canvas.fillStyle = "#14101c";
      canvas.font = '900 120px "Sofia Sans Extra Condensed"';
      canvas.textAlign = "center";
      canvas.fillText(tier, margin + label / 2, y + rowHeight / 2 + 40);

      // The largest square that lets every item of the row in.
      const room = width - margin * 2 - label - gap;
      const lineCount = [1, 2, 3, 4].find((n) => Math.floor(room / (rowHeight / n)) * n >= board[tier].length) ?? 5;
      const side = rowHeight / lineCount;
      const perLine = Math.floor(room / side);
      board[tier].forEach((id, i) => {
        const item = items.find((one) => one.id === id);
        if (!item) return;
        const [x, itemY] = [margin + label + gap + (i % perLine) * side, y + Math.floor(i / perLine) * side];
        const inner = side - gap;
        const picture = pictures.get(id);
        canvas.fillStyle = `oklch(0.42 0.12 ${hue})`;
        canvas.fillRect(x, itemY + gap / 2, inner, inner);
        if (picture) drawCover(canvas, picture, x, itemY + gap / 2, inner, inner);
        if (picture && lineCount > 1) return;
        const band = picture ? 40 : inner;
        let letters = picture ? 32 : Math.round(inner / 4);
        let words: string[];
        do {
          letters -= 2;
          canvas.font = `800 ${letters}px "Sofia Sans Extra Condensed"`;
          words = picture ? [item.text] : balanceText(canvas, item.text, inner - 12);
        } while (letters > 14 && (words.some((line) => canvas.measureText(line).width > inner - 12) || words.length * letters > band));
        if (picture) {
          canvas.fillStyle = "rgb(8 8 18 / 0.78)";
          canvas.fillRect(x, itemY + gap / 2 + inner - band, inner, band);
        }
        canvas.fillStyle = "#ffffff";
        const start = itemY + gap / 2 + inner - band / 2 - ((words.length - 1) * letters) / 2 + letters * 0.34;
        words.forEach((line, n) => canvas.fillText(line, x + inner / 2, start + n * letters));
      });
      canvas.textAlign = "left";
    });
    await drawAddress(canvas, hue, height + 10);
  };
}
