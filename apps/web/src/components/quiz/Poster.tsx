import type { CSSProperties } from "react";
import CategoryIcon from "@/components/ui/CategoryIcon";
import { categoryHue, categoryIcon } from "@/lib/categories";
import { coverHue, coverPicture } from "@/lib/picture";
import { cardFacts, type ListedQuiz } from "@/lib/quiz-card";

/** QuizCard.astro for the lists that React draws. */
export default function Poster({ quiz, about = false, className = "" }: { quiz: ListedQuiz; about?: boolean; className?: string }) {
  const { category, hot, facts } = cardFacts(quiz);
  return (
    <article className={`poster night tinted ${className}`} style={{ "--hue": coverHue(quiz.cover_url) } as CSSProperties}>
      <a href={`/quiz/${quiz.slug}`} className="poster-link">
        {quiz.cover_url && <img src={coverPicture(quiz.cover_url, 640)} alt="" loading="lazy" decoding="async" />}
        {hot && <span className="poster-hot">HOT</span>}
        <h3 className="poster-title">{quiz.title}</h3>
        <span className="poster-category tinted" style={{ "--hue": categoryHue(category) } as CSSProperties}><CategoryIcon d={categoryIcon(category)} />{category.name}</span>
        <p className="poster-facts facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</p>
        {about && quiz.description && <div className="poster-about"><p><span className="block pt-2">{quiz.description}</span></p></div>}
      </a>
    </article>
  );
}
