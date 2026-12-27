import type { CSSProperties } from "react";
import CategoryIcon from "@/components/ui/CategoryIcon";
import Icon from "@/components/ui/Icon";
import { categoryHue, categoryIcon } from "@/lib/categories";
import { cardGif, cardPicture, coverHue, coverPicture, coverScene, hasCards } from "@/lib/picture";
import { cardFacts, type ListedQuiz } from "@/lib/quiz-card";
import { say } from "@/lib/say";

/** QuizCard.astro for the lists that React draws. */
export default function Poster({ quiz, about = false, className = "" }: { quiz: ListedQuiz; about?: boolean; className?: string }) {
  const { category, official, hot, facts } = cardFacts(quiz);
  const drawn = hasCards(quiz.cover_url) ? quiz.cover_url! : null;
  const scene = coverScene(quiz.cover_url);
  return (
    <article className={`poster night tinted ${className}`} data-drawn={drawn ? "" : undefined} style={{ "--hue": coverHue(quiz.cover_url) } as CSSProperties}>
      <a href={`/quiz/${quiz.slug}`} className="poster-link">
        {drawn && (["wide", "tall"] as const).map((shape) => <img key={shape} className={`card-${shape}`} src={cardPicture(drawn, shape)} alt="" loading="lazy" decoding="async" />)}
        {scene && <img className="card-scene" src={cardGif(scene)} alt="" loading="lazy" decoding="async" />}
        {quiz.cover_url && !drawn && <img src={coverPicture(quiz.cover_url, 640)} alt="" loading="lazy" decoding="async" />}
        {hot && <span className="poster-hot">{say("HOT")}</span>}
        <h3 className="poster-title">{quiz.title}</h3>
        <span className="poster-category tinted" style={{ "--hue": categoryHue(category) } as CSSProperties}><CategoryIcon d={categoryIcon(category)} />{say(category.name)}</span>
        {official && <span className="poster-official"><Icon name="official" className="h-[1.15em] w-[1.15em]" /><span>{say("Oficial")}</span></span>}
        <p className="poster-facts facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</p>
        {about && quiz.description && <div className="poster-about"><p><span className="block pt-2">{quiz.description}</span></p></div>}
      </a>
    </article>
  );
}
