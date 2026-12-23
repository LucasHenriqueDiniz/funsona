import { publicCount } from "@/lib/public-count";
import { outcomePictures, questionsOf, type QuizPayload } from "@/components/quiz/play/quiz-content";

/** A quiz as the listings return it. */
export interface ListedQuiz extends Pick<QuizPayload, "id" | "slug" | "title" | "description" | "cover_url" | "content" | "tags"> {
  type: string;
  likes_count?: number;
  attempts_count?: number;
}

/** What a card says about a quiz. Counts below the public threshold are absent, not zero. */
export function cardFacts(quiz: ListedQuiz) {
  const questions = questionsOf(quiz as QuizPayload).length;
  const likes = publicCount(quiz.likes_count);
  const plays = publicCount(quiz.attempts_count);
  return {
    medals: outcomePictures(quiz),
    hot: (quiz.likes_count ?? 0) > 50 || (quiz.attempts_count ?? 0) > 100,
    facts: [
      quiz.type === "TRIVIA" ? "Trivia" : "Personalidade",
      questions > 0 && `${questions} perguntas`,
      plays !== null && `${plays.toLocaleString("pt-BR")} jogadas`,
      likes !== null && `${likes.toLocaleString("pt-BR")} curtidas`,
    ]
      .filter((fact): fact is string => Boolean(fact))
      // A line may break between two facts, not inside one.
      .map((fact) => fact.replace(" ", "\u00a0")),
  };
}
