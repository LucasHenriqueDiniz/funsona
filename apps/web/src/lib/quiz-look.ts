import type { QuizTheme, QuizType } from "@funsona/shared";
import { coverHue } from "@/lib/picture";
import { SCENES } from "@/lib/scenes";

export const TYPE_NAMES: Record<QuizType, string> = {
  TRIVIA: "Trivia",
  PERSONALITY: "Personalidade",
  DUEL: "Enquete",
  GUESS: "Adivinhe a imagem",
  TIER: "Tier list",
};

/** What each type finds out, in the words of who makes a quiz: the editor asks this, and not for the name of a format. */
export const TYPE_ASKS: Record<QuizType, { name: string; text: string; example: string }> = {
  PERSONALITY: { name: "Quem a pessoa é", text: "Cada resposta puxa para um dos resultados que você escreve.", example: "Qual viagem combina com você?" },
  TRIVIA: { name: "Quanto a pessoa sabe", text: "Perguntas com uma resposta certa. No fim, a pessoa vê quantas acertou.", example: "Quanto você sabe de capitais?" },
  DUEL: { name: "O que a maioria escolhe", text: "Uma enquete: sem certo nem errado. Quem vota vê na hora a porcentagem de cada opção.", example: "Praia, serra ou cidade?" },
  GUESS: { name: "Quem reconhece a imagem", text: "A imagem aparece aos poucos, e responder antes vale mais.", example: "Que cidade é essa?" },
  TIER: { name: "Como cada um ordena as coisas", text: "Itens para arrumar do melhor ao pior, e uma imagem para mandar aos amigos.", example: "O melhor sabor de batata" },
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
