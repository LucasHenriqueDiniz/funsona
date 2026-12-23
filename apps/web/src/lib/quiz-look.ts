import type { QuizTheme, QuizType } from "@funsona/shared";
import { coverHue } from "@/lib/picture";
import { SCENES } from "@/lib/scenes";

export const TYPE_NAMES: Record<QuizType, string> = {
  TRIVIA: "Trivia",
  PERSONALITY: "Personalidade",
  DUEL: "Isso ou aquilo",
  GUESS: "Adivinhe a imagem",
  TIER: "Tier list",
};

// The author of a quiz may give it another place and another colour. Without them it is the cover that says both.

interface Looked {
  cover_url?: string | null;
  settings?: { theme?: QuizTheme | null } | null;
}

export const sceneOf = (name: string | null | undefined): string | null => (name && name in SCENES ? SCENES[name as keyof typeof SCENES] : null);

/** The picture of the place the quiz happens in. */
export const placeOf = (quiz: Looked): string | null => sceneOf(quiz.settings?.theme?.scene) ?? quiz.cover_url ?? null;

export const hueOf = (quiz: Looked): number => quiz.settings?.theme?.hue ?? coverHue(placeOf(quiz));
