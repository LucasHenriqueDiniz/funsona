import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { showsAds } from "@funsona/shared";
import AdSlot from "@/components/ads/AdSlot";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { DAILY_PATH } from "@/lib/daily";
import { isGif, isSticker, stillGif } from "@/lib/picture";
import { placeOf } from "@/lib/quiz-look";
import Cast from "./play/Cast";
import ExitDialog from "./play/ExitDialog";
import { bareStage, Place } from "./play/Place";
import RightAnswers from "./play/RightAnswers";
import { outcomePictures, type Answers, type Option, type QuizPayload } from "./play/quiz-content";
import { useQuizPlay } from "./play/use-quiz-play";
import { useReveal } from "./play/use-reveal";
import QuizResultScreen from "./QuizResultScreen";
import { say } from "@/lib/say";

const LETTERS = "ABCDEFGH";

/** The answer is the picture, and not words with a sticker beside them. */
const isPictured = ({ imageUrl }: Option) => Boolean(imageUrl) && !isSticker(imageUrl);

function Choice({ option, asked, index, picked, fresh, onPick }: { option: Option; asked: string; index: number; picked: boolean; fresh: boolean; onPick: () => void }) {
  return (
    <button type="button" data-option onClick={onPick} aria-pressed={picked} className={`choice ${isPictured(option) ? "choice-picture" : ""}`} style={{ "--i": index } as CSSProperties}>
      {option.imageUrl && <img key={option.imageUrl} src={option.imageUrl} alt="" className={isPictured(option) ? undefined : "choice-sticker"} />}
      <span className="choice-letter" aria-hidden="true">{LETTERS[index] ?? index + 1}</span>
      <span key={asked} className="choice-label">{option.label}</span>
      {picked && fresh && <span className="sparks" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--s": i } as CSSProperties} />)}</span>}
    </button>
  );
}

/** The question stands on its own: a picture that does not come leaves no hole. */
function QuestionPicture({ url }: { url: string }) {
  const [lost, setLost] = useState(false);
  if (lost) return null;
  return (
    <picture>
      {isGif(url) && <source media="(prefers-reduced-motion: reduce)" srcSet={stillGif(url)} />}
      <img src={url} alt="" className="question-picture" onError={() => setLost(true)} />
    </picture>
  );
}

export interface PlayProps {
  quiz: QuizPayload;
  currentUserId?: string | null;
  /** The author trying the quiz before it is published: what to do to leave. Nothing is saved, and there is no ad. */
  onLeave?: () => void;
  /** It was opened as the challenge of the day. The API knows by itself which quiz that is: this is only what the screen says. */
  daily?: boolean;
}

/** A quiz whose answers go somewhere else: nothing is saved as a play of the site, and the end is another screen. */
export interface SentAnswers {
  /** Where "Sair do quiz" goes. */
  exit: string;
  send: (answers: Answers) => void;
  sending: boolean;
  error: string;
}

export default function QuizPlay({ quiz, currentUserId, onLeave, sent, daily }: PlayProps & { sent?: SentAnswers }) {
  const play = useQuizPlay(quiz, Boolean(onLeave || sent));
  const { questions, question, current, isLast, picked, leaving, given, result, revealing } = play;
  const pictures = useMemo(() => outcomePictures(quiz), [quiz]);
  const pictured = questions.some(({ options }) => options.some(isPictured));
  const stage = useRef<HTMLDivElement>(null);
  const quizUrl = sent?.exit ?? (daily ? DAILY_PATH : `/quiz/${quiz.slug}`);
  const winner = result?.type === "outcome" ? pictures.indexOf(result.imageUrl ?? "") : -1;
  const light = useReveal(revealing, pictures.length, winner, play.endReveal);

  // On a computer the depths move apart a little under the pointer.
  function look(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    stage.current?.style.setProperty("--px", String((event.clientX / window.innerWidth) * 2 - 1));
    stage.current?.style.setProperty("--py", String((event.clientY / window.innerHeight) * 2 - 1));
  }

  if (result && !revealing) {
    return (
      <div ref={play.cardRef}>
        <QuizResultScreen
          quiz={quiz}
          result={result}
          revealed={given.id > 0 && pictures.length > 2}
          saved={play.saved}
          titleRef={play.titleRef}
          currentUserId={currentUserId}
          onRestart={play.restart}
          onLeave={onLeave}
          daily={daily}
        >
          {result.type === "score" && quiz.settings?.show_correct_answers && <RightAnswers questions={questions} answers={play.answers} />}
        </QuizResultScreen>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="px-4 pt-40">
        <div className="speech mx-auto max-w-xl p-6 pt-10 text-center">
          <span className="speech-name">FunSona</span>
          <p className="title text-[2.8rem]">{say("Este quiz não possui perguntas.")}</p>
          {onLeave ? <button type="button" onClick={onLeave} className="btn btn-play mt-6">{say("Voltar a editar")}</button> : <a href={quizUrl} className="btn btn-play mt-6">{say("Voltar ao quiz")}</a>}
        </div>
      </div>
    );
  }

  const withPictures = question.options.some(isPictured);
  // Every place on the screen has the size of the longest text that goes in it, so from one question to the next only
  // the words change. Pictures have a size of their own.
  const places = pictured ? null : Array.from({ length: Math.max(...questions.map(({ options }) => options.length)) }, (_, i) => i);
  const choice = (option: Option, i: number) => (
    <Choice key={i} option={option} asked={question.id} index={i} picked={picked === option.id} fresh={play.fresh} onPick={() => play.pick(option.id)} />
  );
  const lit = (current + (picked ? 1 : 0)) / questions.length;

  return (
    <>
      <div ref={stage} className="stage night tinted" data-reveal={revealing ? "" : undefined} {...bareStage(placeOf(quiz) ?? pictures[0], questions.map(({ title }) => title))} onPointerMove={look}>
        <Place cover={placeOf(quiz)} at={0.5} up={0.5} lit={lit} />
        <div className="stage-shade" />
        {/* The light passes over the scene from the side of the answer. */}
        {given.id > 0 && !revealing && <div key={given.id} className="stage-flash" style={{ "--from": given.from } as CSSProperties} aria-hidden="true" />}

        <div className="stage-top" inert={revealing}>
          <ExitDialog href={quizUrl} answered={play.answered} onLeave={onLeave} />
          {/* The page's own title: on screen the question is what matters. */}
          <h1 className={daily ? "sr-only" : "stage-title max-sm:sr-only"}>{quiz.title}</h1>
          {daily && <p className="daily-mark"><Icon name="star" className="h-5 w-5" />{say("Desafio do dia")}</p>}
        </div>

        <Cast pictures={pictures} answer={given} lit={lit} ring={revealing ? light : null} />

        {revealing ? (
          <section ref={play.cardRef} className="reveal-talk">
            <h2 ref={play.titleRef} tabIndex={-1} className="title">{say("E você é…")}</h2>
          </section>
        ) : (
          <section ref={play.cardRef} className="stage-talk" data-said={current > 0 ? "" : undefined} data-leaving={leaving ?? undefined}>
            <div className="min-w-0">
              {play.said
                ? <p key={question.id} className="said"><b>{say("Você")}<span className="sr-only">:</span></b> <span>{play.said}</span></p>
                : <p className="said reserve" aria-hidden="true"><b>{say("Você")}</b></p>}
              <div className="speech question">
                <p className="speech-name">{say("Pergunta")} {current + 1} {say("de")} {questions.length}</p>
                {question.imageUrl && <QuestionPicture key={question.id} url={question.imageUrl} />}
                <div className="same-place">
                  <h2 key={question.id} ref={play.titleRef} tabIndex={-1} className="question-text">
                    {(question.title || say("Pergunta")).split(" ").map((word, i) => <span key={i} style={{ "--i": i } as CSSProperties}>{word} </span>)}
                  </h2>
                  {questions.map(({ id, title }) => <span key={id} className="question-text reserve" aria-hidden="true">{title}</span>)}
                </div>
                <div className="question-steps" role="progressbar" aria-label={say("Progresso do quiz")} aria-valuemin={1} aria-valuemax={questions.length} aria-valuenow={current + 1}>
                  {questions.map((item, i) => <span key={item.id} data-done={i < current || (i === current && picked) ? "" : undefined} />)}
                </div>
              </div>
            </div>

            <div className={withPictures ? "choices choices-pictures" : "choices"}>
              {places
                ? places.map((i) => (
                    <div key={i} className="same-place">
                      {question.options[i] && choice(question.options[i], i)}
                      {questions.map(({ id, options }) => options[i] && <span key={id} className="choice reserve" aria-hidden="true">{options[i].imageUrl && <span className="choice-sticker" />}<span className="choice-letter">A</span><span className="choice-label">{options[i].label}</span></span>)}
                    </div>
                  ))
                : question.options.map(choice)}
            </div>

            <div className="stage-controls">
              {current > 0 ? (
                <button type="button" onClick={play.back} className="act -ml-1 text-white"><Icon name="back" />{say("Anterior")}</button>
              ) : <span />}
              <p className="stage-keys" aria-hidden="true">
                {question.options.map((option, i) => <kbd key={option.id}>{LETTERS[i] ?? i + 1}</kbd>)} {say("respondem pelo teclado")}
              </p>
              {isLast ? (
                <button type="button" onClick={sent ? () => sent.send(play.answers) : play.finish} disabled={!picked || sent?.sending} className="btn btn-play h-14 flex-1 text-xl sm:flex-none sm:px-10">{sent?.sending ? say("Enviando…") : say("Ver resultado")}</button>
              ) : picked && !leaving ? (
                <button type="button" onClick={play.next} className="act -mr-1 text-white">{say("Próxima")}<Icon name="next" /></button>
              ) : <span />}
            </div>
            {sent && <div className="lg:col-span-2"><FormError>{sent.error}</FormError></div>}
          </section>
        )}
      </div>

      {showsAds(quiz) && !onLeave && (
        // Under the scene, at least 150 px below the last button: the 2026-10-22 audit measured 41 px, an
        // accidental-click placement.
        <aside className="play-ad"><AdSlot slot="quiz-play-interval" /></aside>
      )}
    </>
  );
}
