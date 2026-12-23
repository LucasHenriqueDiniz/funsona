import type { CSSProperties } from "react";
import AdSlot from "@/components/ads/AdSlot";
import Icon from "@/components/ui/Icon";
import { coverHue, coverPicture } from "@/lib/picture";
import ExitDialog from "./play/ExitDialog";
import Wheel from "./play/Wheel";
import { outcomePictures, type Option, type QuizPayload } from "./play/quiz-content";
import { useQuizPlay } from "./play/use-quiz-play";
import QuizResultScreen from "./QuizResultScreen";

const LETTERS = "ABCDEFGH";

function OptionButton({ option, letter, picked, onPick }: { option: Option; letter: string; picked: boolean; onPick: () => void }) {
  return (
    <button type="button" data-option onClick={onPick} aria-pressed={picked} className={`answer ${option.imageUrl ? "answer-picture" : ""}`}>
      {option.imageUrl && <img src={option.imageUrl} alt="" />}
      <span className="answer-letter" aria-hidden="true">{picked ? <Icon name="check" className="h-5 w-5" /> : letter}</span>
      <span className="answer-label">{option.label}</span>
    </button>
  );
}

export default function QuizPlay({ quiz, currentUserId }: { quiz: QuizPayload; currentUserId?: string | null }) {
  const play = useQuizPlay(quiz);
  const { questions, question, current, isLast, picked, leaving } = play;
  const quizUrl = `/quiz/${quiz.slug}`;
  const medals = outcomePictures(quiz);

  if (play.result) {
    return (
      <div ref={play.cardRef} className="scroll-mt-16">
        <QuizResultScreen
          quiz={quiz}
          result={play.result}
          medals={medals}
          xpGained={play.xpGained}
          titleRef={play.titleRef}
          currentUserId={currentUserId}
          onRestart={play.restart}
        />
      </div>
    );
  }

  if (!question) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <p className="font-display text-2xl font-bold tracking-[-0.03em]">Este quiz não possui perguntas.</p>
        <a href={quizUrl} className="btn btn-quiet mt-6">Voltar ao quiz</a>
      </div>
    );
  }

  const withPictures = question.options.some((option) => option.imageUrl);
  // One turn of the wheel per quiz, a step at each question.
  const turn = -(360 / questions.length) * current;

  return (
    <div className="play">
      <div className="play-bar">
        <ExitDialog href={quizUrl} answered={play.answered} />
        <p className="text-[var(--color-text-secondary)]">
          Pergunta <strong className="font-bold text-white">{current + 1}</strong> de {questions.length}
        </p>
      </div>
      <div
        className="play-steps"
        role="progressbar"
        aria-label="Progresso do quiz"
        aria-valuemin={1}
        aria-valuemax={questions.length}
        aria-valuenow={current + 1}
      >
        {questions.map((item, i) => <span key={item.id} data-done={i < current || (i === current && picked) ? "" : undefined} data-now={i === current ? "" : undefined} />)}
      </div>

      <div className="play-wheel">
        <Wheel medals={medals} hue={coverHue(quiz.cover_url)} turn={turn} style={{ "--hub": "50cqw", "--medal-max": "21cqw", "--radius": "39cqw" } as CSSProperties}>
          {quiz.cover_url && <img src={coverPicture(quiz.cover_url, 640)} alt="" fetchPriority="low" className="h-full w-full object-cover" />}
        </Wheel>
      </div>

      <section ref={play.cardRef} className="play-question" data-leaving={leaving ?? undefined}>
        {/* The page's own title, for a screen reader: on screen the question is what matters. */}
        <h1 className="play-title">{quiz.title}</h1>
        {question.imageUrl && <img src={question.imageUrl} alt="" className="mb-5 max-h-80 w-full rounded-[1.25rem] object-cover" />}
        <h2 ref={play.titleRef} tabIndex={-1} className="text-[clamp(1.6rem,6.6vw,2rem)] font-bold leading-[1.14] outline-none lg:text-[2.35rem]">
          {question.title}
        </h2>
        <div className={withPictures ? "answers answers-pictures" : "answers"}>
          {question.options.map((option, i) => (
            <OptionButton key={option.id} option={option} letter={LETTERS[i] ?? String(i + 1)} picked={picked === option.id} onPick={() => play.pick(option.id)} />
          ))}
        </div>
        <div className="mt-5 flex min-h-14 items-center justify-between gap-3">
          {current > 0 ? (
            <button type="button" onClick={play.back} className="act -ml-3"><Icon name="back" />Anterior</button>
          ) : <span />}
          {isLast ? (
            <button type="button" onClick={play.finish} disabled={!picked} className="btn btn-play h-14 flex-1 text-lg sm:flex-none sm:px-8">Ver resultado</button>
          ) : picked && !leaving ? (
            <button type="button" onClick={play.next} className="act -mr-3">Próxima<Icon name="next" /></button>
          ) : null}
        </div>
      </section>

      {quiz.ads_eligible && (
        // On a phone the ad stacks under the answers, at least 150 px below the last button: the 2026-10-22 audit
        // measured 41 px, an accidental-click placement. On desktop it has a column of its own. AdSense allows sticky
        // units on desktop only, one in view.
        <aside className="play-ad"><AdSlot slot="quiz-play-interval" /></aside>
      )}
    </div>
  );
}
