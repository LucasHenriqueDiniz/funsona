import type { CSSProperties } from "react";
import { coverHue, coverPicture, medalPicture } from "@/lib/picture";
import { cardFacts, type ListedQuiz } from "@/lib/quiz-card";

/** QuizCard.astro for the lists that React draws. */
export default function Poster({ quiz, about = false, className = "" }: { quiz: ListedQuiz; about?: boolean; className?: string }) {
  const { medals, hot, facts } = cardFacts(quiz);
  return (
    <article className={`poster night tinted ${className}`} style={{ "--hue": coverHue(quiz.cover_url) } as CSSProperties}>
      <a href={`/quiz/${quiz.slug}`} className="poster-link">
        {quiz.cover_url && <img src={coverPicture(quiz.cover_url, 640)} alt="" loading="lazy" decoding="async" />}
        {hot && <span className="poster-hot">HOT</span>}
        {medals.length > 0 && <div className="poster-cast">{medals.slice(0, 5).map((url) => <img key={url} src={medalPicture(url, 240)} alt="" loading="lazy" decoding="async" />)}</div>}
        <h3 className="poster-title">{quiz.title}</h3>
        <p className="poster-facts facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</p>
        {about && quiz.description && <div className="poster-about"><p><span className="block pt-2">{quiz.description}</span></p></div>}
      </a>
    </article>
  );
}
