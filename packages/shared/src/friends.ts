import { z } from "zod";
import type { StoredQuizContent } from "./schemas.js";

// "Quanto meus amigos me conhecem": a person answers about themselves and sends the link, and friends try to guess. It is a quiz
// that only opens by its link, played with a nickname and no account.

export const FRIENDS = {
  /** Questions in a quiz, options in a question and letters in each text. */
  fewest: 5,
  most: 30,
  options: 6,
  title: 100,
  question: 160,
  option: 100,
  nickname: 24,
  /** Plays that a quiz takes, and the days each one is kept. The privacy policy says the days. */
  plays: 200,
  days: 90,
} as const;

const text = (max: number) => z.string().trim().min(1).max(max);

export const FriendsQuizSchema = z.object({
  title: text(FRIENDS.title),
  questions: z
    .array(
      z
        .object({
          id: text(60),
          text: text(FRIENDS.question),
          options: z.array(z.object({ id: text(60), text: text(FRIENDS.option) })).min(2).max(FRIENDS.options),
          /** The option that is true about the person. */
          right: text(60),
        })
        .refine(({ options, right }) => options.some(({ id }) => id === right) && new Set(options.map(({ id }) => id)).size === options.length)
    )
    .min(FRIENDS.fewest)
    .max(FRIENDS.most)
    .refine((questions) => new Set(questions.map(({ id }) => id)).size === questions.length),
});
export type FriendsQuiz = z.infer<typeof FriendsQuizSchema>;
export type FriendsQuestion = FriendsQuiz["questions"][number];

export const FriendPlaySchema = z.object({
  name: z.string().max(200),
  answers: z.record(z.string().max(60), z.string().max(60)),
  /** A random code that this browser keeps, so that a person plays once and can delete what they sent. */
  browser: z.string().uuid(),
});

/** Who played, as everybody with the link sees it. */
export interface FriendScore {
  id: string;
  name: string;
  score: number;
}
/** The same for the author, who also sees when and what was answered. */
export interface FriendPlay extends FriendScore {
  answers: Record<string, string>;
  created_at: string;
}

/** What the page of the link gets. Only the author gets the right options and the answers. */
export interface FriendsPage {
  id: string;
  code: string;
  title: string;
  author: string;
  closed: boolean;
  mine: boolean;
  questions: { id: string; text: string; options: { id: string; text: string }[]; right?: string }[];
  plays: (FriendScore & Partial<FriendPlay>)[];
}

/** One space between words, and none of the characters that are not seen. */
export const cleanNickname = (raw: string) => raw.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim();

/** What is wrong with a nickname, or null. The API also refuses offensive words: apps/api/src/lib/nickname.ts. */
export function nicknameProblem(raw: string): string | null {
  const name = cleanNickname(raw);
  if (!name) return "Escreva um apelido.";
  if ([...name].length > FRIENDS.nickname) return `Use até ${FRIENDS.nickname} letras.`;
  if (!/[\p{L}\p{N}]/u.test(name)) return "Use pelo menos uma letra.";
  if (/@|:\/\/|www\.|\.(com|br|net|org|me|gg|tv|io|app)\b/i.test(name) || (name.match(/\d/g) ?? []).length > 5) return "Sem link, @ nem telefone: só um apelido.";
  return null;
}

const KNOWS: [number, string][] = [
  [0.9, "Conhece de cor"],
  [0.65, "Conhece bem"],
  [0.4, "Conhece mais ou menos"],
  [0.15, "Conhece de vista"],
  [0, "Quem é você mesmo?"],
];
/** What a score says about how well somebody knows the author. */
export const howWellKnown = (score: number, total: number) => KNOWS.find(([from]) => score / total >= from)![1];

/** The questions of a trivia as questions about its author, with `right` empty where nothing was marked. Null when something would
 *  be lost: a picture, or more questions or options than fit. */
export function friendsFrom({ questions }: StoredQuizContent): FriendsQuestion[] | null {
  if (!questions?.length || questions.length > FRIENDS.most) return null;
  const asked = questions.map((question): FriendsQuestion | null => {
    const options = question.options ?? question.answers ?? [];
    const text = (question.title || question.text)?.trim().slice(0, FRIENDS.question);
    const pictured = question.imageUrl || question.image_url || options.some((option) => option.imageUrl || option.image_url);
    if (!question.id || !text || pictured || options.length < 2 || options.length > FRIENDS.options) return null;
    if (!options.every((option) => option.id && (option.label || option.text)?.trim())) return null;
    return {
      id: question.id,
      text,
      options: options.map((option) => ({ id: option.id!, text: (option.label || option.text)!.trim().slice(0, FRIENDS.option) })),
      right: options.find((option) => option.is_correct ?? option.isCorrect)?.id ?? "",
    };
  });
  return asked.every((question) => question !== null) ? asked : null;
}
