import { useCallback, useEffect, useState, type CSSProperties, type Ref } from "react";
import AdSlot from "@/components/ads/AdSlot";
import Icon from "@/components/ui/Icon";
import { coverHue, coverPicture, medalPicture } from "@/lib/picture";
import { drawShareImage, resultMessage } from "@/lib/share-result";
import CommentSection from "./CommentSection";
import RelatedQuizzes from "./RelatedQuizzes";
import ShareResult from "./play/ShareResult";
import Wheel from "./play/Wheel";
import type { QuizPayload, QuizResult } from "./play/quiz-content";
import { shareCard } from "./play/share-card";

interface QuizResultScreenProps {
  quiz: QuizPayload;
  result: QuizResult;
  medals: string[];
  /** What the API saved. 0 until it answers, for a visitor and for a quiz played before, and then nothing shows. */
  xpGained: number;
  titleRef: Ref<HTMLHeadingElement>;
  currentUserId?: string | null;
  onRestart: () => void;
}

const paragraphs = (text: string) => text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

export default function QuizResultScreen({ quiz, result, medals, xpGained, titleRef, currentUserId, onRestart }: QuizResultScreenProps) {
  // The result takes the place of the button under the finger, and the second tap of a double tap would land on
  // whatever is there now.
  const [tappable, setTappable] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTappable(true), 500);
    return () => clearTimeout(timer);
  }, []);

  const [relatedLoaded, setRelatedLoaded] = useState(false);
  const showAd = useCallback(() => setRelatedLoaded(true), []);

  const won = result.type === "outcome" ? result.imageUrl : undefined;
  // The wheel stops with the medal they won at the top, under the pointer, and then it fills the middle.
  const stop = won ? -(360 / Math.max(medals.length, 4)) * medals.indexOf(won) : 0;
  const affinities = result.type === "outcome" ? result.affinities : [];
  const most = affinities[0]?.points ?? 1;

  return (
    <div className={`result ${tappable ? "" : "pointer-events-none"}`}>
      <div className="result-top">
        <div className="result-wheel">
          <Wheel medals={medals} hue={coverHue(quiz.cover_url)} won={won} className="wheel-spin" style={{ "--stop": `${stop}deg`, "--hub": "58cqw", "--medal-max": "17cqw", "--radius": "41cqw" } as CSSProperties}>
            {won ? (
              <img src={medalPicture(won, 640)} alt="" className="medal" />
            ) : result.type === "score" ? (
              <span className="grid h-full place-items-center bg-[var(--color-surface-elevated)] text-center">
                <span>
                  <span className="block font-display text-[17cqw] font-extrabold leading-none tracking-[-0.05em]">{result.value}</span>
                  <span className="text-lg text-[var(--color-text-secondary)]">Acertos</span>
                </span>
              </span>
            ) : quiz.cover_url ? (
              <img src={coverPicture(quiz.cover_url, 640)} alt="" className="medal" />
            ) : null}
          </Wheel>
        </div>

        <div className="result-text">
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-lg text-[var(--color-text-secondary)] max-lg:justify-center" role="status">
            {result.type === "score" ? "Quiz concluído" : "Seu resultado"}
            {xpGained > 0 && <span className="xp"><Icon name="star" className="h-5 w-5" />+{xpGained} XP</span>}
          </p>
          <h1 ref={titleRef} tabIndex={-1} className="mt-1 text-[clamp(2.2rem,10vw,3rem)] font-extrabold leading-[1.02] outline-none lg:text-[clamp(3rem,4.8vw,4.5rem)]">
            {result.title}
          </h1>
          <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:max-w-lg">
            <ShareResult {...resultMessage(quiz, result.title)} makeImage={() => drawShareImage(shareCard(quiz, result, medals))} />
            <button type="button" onClick={onRestart} className="btn btn-quiet h-14 text-lg"><Icon name="again" className="h-6 w-6" />Jogar novamente</button>
          </div>
          <a href={`/quiz/${quiz.slug}`} className="act mt-1.5 lg:-ml-3"><Icon name="back" />Voltar ao quiz</a>
        </div>
      </div>

      <div className="result-body">
        {result.description && (
          <div className="reading space-y-4 lg:text-xl lg:leading-[1.65]">
            {paragraphs(result.description).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        )}

        {affinities.length > 1 && (
          <section aria-labelledby="puxaram">
            <h2 id="puxaram" className="text-2xl font-bold">Para onde suas respostas puxaram</h2>
            <ol className="mt-5 space-y-3">
              {affinities.slice(0, 5).map((item, i) => (
                <li key={item.key} className="pull" style={{ "--pull": item.points / most, "--i": i } as CSSProperties}>
                  {item.imageUrl ? <img className="medal" src={medalPicture(item.imageUrl, 240)} alt="" /> : <span className="medal" />}
                  <span className="pull-name">{item.title}</span>
                  <span className="pull-points">{item.points} {item.points === 1 ? "ponto" : "pontos"}</span>
                  <span className="pull-bar" />
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <div className="mx-auto max-w-7xl space-y-16 px-4 pb-20 sm:px-6 lg:px-8">
        <RelatedQuizzes quizId={quiz.id} tags={quiz.tags} onLoaded={showAd} />
        <div className="max-w-3xl"><CommentSection quizSlug={quiz.slug} currentUserId={currentUserId} /></div>
        {quiz.ads_eligible && relatedLoaded && (
          // Google asks for 150 px between an ad and what people press, against accidental clicks. The ad waits for the
          // quizzes above to load, or it would jump up when three placeholders give way to one line.
          <div className="ad-space"><AdSlot slot="quiz-result" /></div>
        )}
      </div>
    </div>
  );
}
