import { isOfficial } from "@funsona/shared";
import { categoryOf } from "@/lib/categories";
import { publicCount } from "@/lib/public-count";
import { number, say } from "@/lib/say";
import { partsOf, type QuizPayload } from "@/components/quiz/play/quiz-content";

/** A quiz as the listings return it. */
export interface ListedQuiz extends Pick<QuizPayload, "id" | "slug" | "title" | "description" | "cover_url" | "tags" | "author_id" | "others_work"> {
  /** The profile lists leave it out. */
  content?: QuizPayload["content"];
  type: string;
  likes_count?: number;
  attempts_count?: number;
}

/** What a card says about a quiz. Counts below the public threshold are absent, not zero. */
export function cardFacts(quiz: ListedQuiz) {
  const parts = partsOf(quiz as QuizPayload);
  const likes = publicCount(quiz.likes_count);
  const plays = publicCount(quiz.attempts_count);
  return {
    category: categoryOf(quiz),
    official: isOfficial(quiz),
    hot: (quiz.likes_count ?? 0) > 50 || (quiz.attempts_count ?? 0) > 100,
    facts: [
      parts.count > 0 && `${parts.count} ${parts.name}`,
      plays !== null && say("{0} jogadas", number(plays)),
      likes !== null && say("{0} curtidas", number(likes)),
    ]
      .filter((fact): fact is string => Boolean(fact))
      // A line may break between two facts, not inside one.
      .map((fact) => fact.replace(" ", "\u00a0")),
  };
}
