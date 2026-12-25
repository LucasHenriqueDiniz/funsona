import { friendsFrom } from "./friends.js";
import { MOST_CHOICES, type QuizType } from "./quiz-types.js";
import type { CreateQuiz, StoredQuizContent } from "./schemas.js";

// People make a poll with the type they find first. These say when a quiz looks like one, for the site to offer the change.
// Nobody is stopped, and only the author changes the type.

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const POLL_WORDS = /\b(enquete|votacao|preferem|voces escolhem|mais votad[oa]s?)\b/;
/** "Praia ou serra?": two short sides and nothing else. */
const TWO_SIDES = /^[^\s?]+( [^\s?]+){0,2} ou [^\s?]+( [^\s?]+){0,2} ?\?+$/;
/** "Verdadeiro ou falso?" has a right answer, and "Você é herói ou vilão?" is about who the person is. */
const NOT_SIDES = /^(voce|vc|sou|eu|qual|quem|verdadeiro|falso|verdade|mentira|fato|mito|real|certo|errado)\b/;

/** What a quiz could be in place of what it is: a poll, or a quiz for friends to guess about its author. */
export type BetterType = "DUEL" | "FRIENDS";

/** "Quem me conhece melhor?" */
const ABOUT_ME = /\b(me conhec\w*|conhec\w* (mesmo |realmente |bem )?(eu|a mim)|sobre mim|quem sou eu)\b/;

/** The type that a title asks for, when it asks for one. `friends` says whether that mode is on. */
export function typeByTitle(title: string, friends: boolean): BetterType | null {
  const text = plain(title);
  if (friends && ABOUT_ME.test(text)) return "FRIENDS";
  return POLL_WORDS.test(text) || (TWO_SIDES.test(text) && !NOT_SIDES.test(text)) ? "DUEL" : null;
}

const right = ({ is_correct, isCorrect }: { is_correct?: boolean | null; isCorrect?: boolean | null }) => is_correct ?? isCorrect ?? false;

/** The same questions as a poll. Null when something would be lost: a result, a picture of a question or an option too many. */
export function pollFrom({ questions, outcomes }: StoredQuizContent): CreateQuiz["content"] | null {
  if (!questions?.length || outcomes?.length) return null;
  const asked = questions.map((question) => {
    const text = (question.title || question.text)?.trim();
    const options = (question.options ?? question.answers ?? []).map((option) => ({ id: option.id, text: (option.label || option.text)?.trim(), image_url: option.imageUrl || option.image_url || null }));
    const whole = question.id && text && !question.imageUrl && !question.image_url && options.length >= 2 && options.length <= MOST_CHOICES && options.every(({ id, text }) => id && text);
    return whole ? { id: question.id!, text, image_url: null, options: options as { id: string; text: string; image_url: string | null }[] } : null;
  });
  return asked.every((question) => question !== null) ? { questions: asked } : null;
}

/** "Qual é a minha comida favorita?": most of the questions are about whoever wrote them. */
function isAboutAuthor({ questions }: StoredQuizContent): boolean {
  const mine = (questions ?? []).filter((question) => /\b(eu|me|mim|meu|minha|meus|minhas)\b/.test(plain(question.title || question.text || "")));
  return mine.length >= 3 && mine.length * 2 > questions!.length;
}

/** The type that a quiz should have been, when its questions can go to it as they are. */
export function suggestedType({ type, title, content }: { type: QuizType; title: string; content: StoredQuizContent }, friends: boolean): BetterType | null {
  if (type !== "TRIVIA" && type !== "PERSONALITY") return null;
  const asked = typeByTitle(title, friends);
  if (asked === "FRIENDS" || (friends && isAboutAuthor(content))) return type === "TRIVIA" && friendsFrom(content) ? "FRIENDS" : null;
  if (!pollFrom(content)) return null;
  const marked = content.questions!.some((question) => (question.options ?? question.answers ?? []).some(right));
  return !marked || asked === "DUEL" ? "DUEL" : null;
}
