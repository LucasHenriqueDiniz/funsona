import type { QuizTheme, QuizType } from "@funsona/shared";
import { coverHue } from "@/lib/picture";
import { SCENES } from "@/lib/scenes";
import { text, type Unsaid } from "@/lib/say";

export const TYPE_NAMES: Record<QuizType, Unsaid> = {
  TRIVIA: text("Trivia"),
  PERSONALITY: text("Personalidade"),
  DUEL: text("Enquete"),
  GUESS: text("Adivinhe a imagem"),
  TIER: text("Tier list"),
};

/** What each type finds out, in the words of who makes a quiz: the editor asks this, and not for the name of a format. */
export const TYPE_ASKS: Record<QuizType, { name: Unsaid; text: Unsaid; example: Unsaid }> = {
  PERSONALITY: { name: text("Quem a pessoa é"), text: text("Cada resposta puxa para um dos resultados que você escreve."), example: text("Qual viagem combina com você?") },
  TRIVIA: { name: text("Quanto a pessoa sabe"), text: text("Perguntas com uma resposta certa. No fim, a pessoa vê quantas acertou."), example: text("Quanto você sabe de capitais?") },
  DUEL: { name: text("O que a maioria escolhe"), text: text("Uma enquete: sem certo nem errado. Quem vota vê na hora a porcentagem de cada opção."), example: text("Praia, serra ou cidade?") },
  GUESS: { name: text("Quem reconhece a imagem"), text: text("A imagem aparece aos poucos, e responder antes vale mais."), example: text("Que cidade é essa?") },
  TIER: { name: text("Como cada um ordena as coisas"), text: text("Itens para arrumar do melhor ao pior, e uma imagem para mandar aos amigos."), example: text("O melhor sabor de batata") },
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
