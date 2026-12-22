import { useState, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import QuizProgressBar from "./QuizProgressBar";
import QuizQuestionCard from "./QuizQuestionCard";
import QuizOptionButton from "./QuizOptionButton";
import QuizResultScreen from "./QuizResultScreen";
import QuizExitControl from "./QuizExitControl";
import AdSlot from "@/components/ads/AdSlot";
import { apiFetch, getSessionToken } from "@/lib/auth-fetch";

// Support both old imported data format and new schema format
interface RawOption {
  id: string;
  text?: string;
  label?: string;
  image_url?: string;
  imageUrl?: string;
  is_correct?: boolean;
  isCorrect?: boolean;
  outcome_key?: string;
  outcomeWeights?: Record<string, number>;
}

interface RawQuestion {
  id: string;
  text?: string;
  title?: string;
  image_url?: string;
  imageUrl?: string;
  options?: RawOption[];
  answers?: RawOption[];
}

interface QuizPlayProps {
  quiz: QuizPayload;
}

interface NormalizedQuestion {
  id: string;
  title: string;
  imageUrl?: string;
  options: { id: string; label: string; imageUrl?: string }[];
}

interface QuizOutcome {
  key?: string;
  title?: string;
  description?: string;
  imageUrl?: string;
  image_url?: string;
}

interface QuizContent {
  questions?: RawQuestion[];
  outcomes?: QuizOutcome[];
}

export interface QuizPayload {
  id: string;
  slug: string;
  title: string;
  description?: string;
  type: "TRIVIA" | "PERSONALITY";
  content: QuizContent;
  tags?: string[];
  // Community quizzes publish instantly with no review, so ads are gated
  // separately from publishing — only quizzes an admin has vetted (or the
  // platform's own editorial catalog) render AdSlot. See migration
  // 0004_ads_eligible.sql for why.
  ads_eligible?: boolean;
}

interface TriviaResult {
  type: "score";
  value: string;
  title: string;
  description: string;
}

interface PersonalityResult {
  type: "outcome";
  value: string;
  title: string;
  description: string;
  imageUrl?: string;
}

type QuizResult = TriviaResult | PersonalityResult;

function normalizeQuestions(quiz: QuizPayload): NormalizedQuestion[] {
  const rawQuestions = quiz?.content?.questions || [];
  return rawQuestions.map((q: RawQuestion): NormalizedQuestion => {
    const rawOpts = q.options || q.answers || [];
    return {
      id: q.id,
      title: q.title || q.text || "Pergunta",
      imageUrl: q.imageUrl || q.image_url,
      options: rawOpts.map((o: RawOption) => ({
        id: o.id,
        label: o.label || o.text || "Opção",
        imageUrl: o.imageUrl || o.image_url,
      })),
    };
  });
}

const letters = ["A", "B", "C", "D", "E", "F", "G", "H"];

export default function QuizPlay({ quiz }: QuizPlayProps) {
  const questions = normalizeQuestions(quiz);
  const quizType: "TRIVIA" | "PERSONALITY" = quiz.type === "TRIVIA" ? "TRIVIA" : "PERSONALITY";
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showResult, setShowResult] = useState(false);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [xpGained, setXpGained] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  // One play, from the first question to the result. "Jogar Novamente" starts another, so an answer from the API
  // that arrives late knows it is not about the result on screen.
  const play = useRef({ sent: false });

  // The question or the result on screen: where the page scrolls to, and what a screen reader reads.
  const cardRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);

  const question = questions[currentQuestion];
  const isLast = currentQuestion === questions.length - 1;

  const selectAnswer = useCallback((optionId: string) => {
    if (!question) return;
    setSelectedOption(optionId);
    setAnswers((prev) => ({ ...prev, [question.id]: optionId }));
  }, [question]);

  // Warm the browser cache for the current and next question's images so
  // navigating between questions doesn't show a blank/stale image while the
  // new one downloads.
  useEffect(() => {
    const toPreload = [questions[currentQuestion], questions[currentQuestion + 1]]
      .filter((q): q is NormalizedQuestion => Boolean(q))
      .flatMap((q) => [q.imageUrl, ...q.options.map((o) => o.imageUrl)])
      .filter((src): src is string => Boolean(src));
    toPreload.forEach((src) => {
      const img = new window.Image();
      img.src = src;
    });
  }, [currentQuestion, questions]);

  useLayoutEffect(() => {
    // The page opens where the browser puts it.
    if (!opened.current) {
      opened.current = true;
      return;
    }
    const card = cardRef.current;
    if (!card) return;
    const { top, bottom } = card.getBoundingClientRect();
    const header = parseFloat(getComputedStyle(card).scrollMarginTop);
    if (top < header || bottom > window.innerHeight) card.scrollIntoView({ behavior: "instant" });
    titleRef.current?.focus({ preventScroll: true });
  }, [currentQuestion, showResult]);

  // Who is playing, asked while they read the last question: Clerk can take seconds to answer, or never do it, and
  // the save has to start before the person leaves the result.
  const auth = useRef<"optional" | "none">("optional");
  useEffect(() => {
    if (!isLast) return;
    void getSessionToken().then((token) => {
      auth.current = token ? "optional" : "none";
    });
  }, [isLast]);

  function calculateTriviaResult(): TriviaResult {
    const rawQuestions = quiz.content.questions || [];
    let score = 0;
    rawQuestions.forEach((q) => {
      const selectedId = answers[q.id];
      const allOpts = q.options || q.answers || [];
      const selected = allOpts.find((o) => o.id === selectedId);
      if (selected?.is_correct ?? selected?.isCorrect) score++;
    });
    let title = "Continue praticando";
    if (score === questions.length) title = "Perfeito!";
    else if (score > questions.length / 2) title = "Muito bem!";
    return {
      type: "score",
      value: `${score}/${questions.length}`,
      title,
      description: `Você acertou ${score} de ${questions.length} perguntas.`,
    };
  }

  function calculatePersonalityResult(): PersonalityResult {
    const rawQuestions = quiz.content.questions || [];
    const tally: Record<string, number> = {};
    rawQuestions.forEach((q) => {
      const selectedId = answers[q.id];
      const allOpts = q.options || q.answers || [];
      const selected = allOpts.find((o) => o.id === selectedId);
      if (selected?.outcome_key) {
        tally[selected.outcome_key] = (tally[selected.outcome_key] || 0) + 1;
      }
      // Also check outcomeWeights for imported data
      if (selected?.outcomeWeights) {
        Object.entries(selected.outcomeWeights).forEach(([key, weight]) => {
          tally[key] = (tally[key] || 0) + (weight as number);
        });
      }
    });

    const topKey = Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0];
    const outcomes = quiz.content.outcomes || [];
    const outcome = outcomes.find((o) => o.key === topKey || o.title === topKey);

    return {
      type: "outcome",
      value: topKey || "unknown",
      title: outcome?.title || "Seu resultado",
      description: outcome?.description || "Obrigado por jogar!",
      imageUrl: outcome?.imageUrl || outcome?.image_url,
    };
  }

  function finishQuiz() {
    const current = play.current;
    if (current.sent) return;
    current.sent = true;

    const quizResult = quizType === "TRIVIA" ? calculateTriviaResult() : calculatePersonalityResult();
    setResult(quizResult);
    setShowResult(true);

    // The result does not wait for this. `keepalive` lets it finish if the person leaves the page, and if it
    // fails there is no XP badge and nothing else changes.
    // Auth is optional here on purpose: anonymous plays are still recorded, they just don't earn XP for anyone.
    void apiFetch<{ xp_gained: number }>(`/quizzes/${quiz.id}/results`, {
      method: "POST",
      keepalive: true,
      auth: auth.current,
      body: JSON.stringify({
        result_type: quizType === "TRIVIA" ? "TRIVIA_SUM" : "PERSONALITY_TALLY",
        result_value: quizResult.value,
      }),
    }).then(({ data }) => {
      if (play.current === current) setXpGained(data?.xp_gained ?? 0);
    });
  }

  function restart() {
    play.current = { sent: false };
    setCurrentQuestion(0);
    setAnswers({});
    setShowResult(false);
    setResult(null);
    setXpGained(0);
    setSelectedOption(null);
  }

  function shareResult() {
    const text = `Joguei "${quiz.title}" no FunSona e meu resultado foi: ${result?.title}`;
    const url = `${window.location.origin}/quiz/${quiz.slug}`;
    if (navigator.share) {
      navigator.share({ title: quiz.title, text, url });
    } else {
      navigator.clipboard.writeText(`${text}\n${url}`);
      alert("Link copiado para a área de transferência!");
    }
  }

  // Result screen
  if (showResult && result) {
    return (
      <div ref={cardRef} className="mx-auto w-full max-w-6xl scroll-mt-[6.5rem]">
        <QuizResultScreen
          titleRef={titleRef}
          title={result.title}
          description={result.description}
          imageUrl={result.type === "outcome" ? result.imageUrl : undefined}
          xpGained={xpGained}
          quizType={quizType}
          resultValue={result.value}
          quizId={quiz.id}
          tags={quiz.tags}
          adsEligible={quiz.ads_eligible}
          onRestart={restart}
          onShare={shareResult}
          onBackToQuiz={() => window.location.href = `/quiz/${quiz.slug}`}
        />
      </div>
    );
  }

  if (!question) {
    return (
      <div className="mx-auto w-full max-w-6xl">
        <QuizExitControl href={`/quiz/${quiz.slug}`} />
        <div className="rounded-[2rem] border border-white/10 bg-white/[0.06] px-6 py-16 text-center shadow-2xl shadow-black/20 backdrop-blur-xl">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-white/10">
            <svg className="h-10 w-10 text-white/55" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
          </div>
          <p className="mb-2 text-lg font-bold text-white">Este quiz não possui perguntas.</p>
          <a href={`/quiz/${quiz.slug}`} className="text-sm font-bold text-cyan-300 transition hover:text-cyan-200">
            Voltar ao quiz
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <QuizExitControl href={`/quiz/${quiz.slug}`} />
      {/* DOM order is the phone's order: progress, question, answers, controls, then the aside
          with the ad, so the ad sits under the answers and nothing on a phone is sticky. From lg
          the question spans both rows on the left; the progress bar pins at the top of the right
          column and the aside (title card and the ad, 300 px at most) pins right under it. AdSense
          allows sticky units on desktop only, one in view. */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:items-start">
      <div className="lg:sticky lg:top-28 lg:col-start-2 lg:row-start-1">
        <QuizProgressBar
          current={currentQuestion}
          total={questions.length}
          quizType={quizType}
        />
      </div>

      <section className="space-y-5 lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <div ref={cardRef} className="scroll-mt-[6.5rem]">
          <QuizQuestionCard
            titleRef={titleRef}
            title={question.title}
            imageUrl={question.imageUrl}
            isAnimating={animating}
          />
        </div>

        {(() => {
          const hasAnyImages = question.options.some(opt => opt.imageUrl);
          const count = question.options.length;
          // Keep columns evenly filled instead of jumping breakpoints mid-grid
          // (e.g. 4 options briefly becoming a 3-col grid with an orphan row).
          const gridCols =
            count === 3 ? "grid-cols-1 sm:grid-cols-3" :
            count <= 4 ? "grid-cols-2" :
            "grid-cols-2 sm:grid-cols-3";

          return (
            <div
              className={hasAnyImages ? `grid ${gridCols} gap-3 sm:gap-4` : "space-y-3"}
            >
              {question.options.map((option, idx) => {
                const letter = letters[idx] || String(idx + 1);
                const isSelected = selectedOption === option.id || answers[question.id] === option.id;
                return (
                  <QuizOptionButton
                    key={option.id}
                    letter={letter}
                    label={option.label}
                    imageUrl={option.imageUrl}
                    isSelected={isSelected}
                    isDisabled={animating}
                    onClick={() => selectAnswer(option.id)}
                  />
                );
              })}
            </div>
          );
        })()}

        <div className="flex gap-3 pt-2">
          <button
            onClick={() => {
              if (currentQuestion > 0) {
                setAnimating(true);
                setTimeout(() => {
                  setCurrentQuestion(prev => prev - 1);
                  setSelectedOption(null);
                  setAnimating(false);
                }, 200);
              }
            }}
            disabled={currentQuestion === 0 || animating}
            className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-5 py-4 text-sm font-black text-white/65 shadow-xl shadow-black/10 backdrop-blur-xl transition hover:border-white/25 hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Anterior
          </button>

          {isLast ? (
            <button
              onClick={finishQuiz}
              disabled={!answers[question.id] || animating}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-300 via-brand-500 to-accent-500 px-6 py-4 text-sm font-black text-white shadow-2xl shadow-brand-500/25 transition hover:-translate-y-0.5 hover:shadow-brand-500/35 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
            >
              Ver resultado
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </button>
          ) : (
            <button
              onClick={() => {
                if (currentQuestion < questions.length - 1 && answers[question.id]) {
                  setAnimating(true);
                  setTimeout(() => {
                    setCurrentQuestion(prev => prev + 1);
                    setSelectedOption(null);
                    setAnimating(false);
                  }, 200);
                }
              }}
              disabled={animating || !answers[question.id]}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-300 via-brand-500 to-accent-500 px-6 py-4 text-sm font-black text-white shadow-2xl shadow-brand-500/25 transition hover:-translate-y-0.5 hover:shadow-brand-500/35 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
            >
              Próxima
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>
      </section>

      {/* The sticky offset clears the pinned progress bar above, so the two never overlap. */}
      <aside className="space-y-5 lg:sticky lg:top-[14.25rem] lg:col-start-2 lg:row-start-2 lg:self-start">
        <div className="hidden rounded-[2rem] border border-white/10 bg-white/[0.05] p-5 shadow-2xl shadow-black/15 backdrop-blur-xl lg:block">
          <p className="text-xs font-black uppercase tracking-[0.22em] text-white/40">Quiz</p>
          <h1 className="mt-2 line-clamp-3 text-2xl font-black leading-tight text-white">{quiz.title}</h1>
          {quiz.description && (
            <p className="mt-3 line-clamp-3 text-sm font-medium leading-relaxed text-white/55">{quiz.description}</p>
          )}
        </div>
        {quiz.ads_eligible && (
          // On a phone this column stacks under the answer buttons. The margin keeps the
          // ad at least 150 px below "Próxima", which the player presses ten times: the
          // 2026-10-22 audit measured 41 px, an accidental-click placement. On desktop the
          // ad sits in its own column and needs no margin.
          <div className="mx-auto mt-36 w-full lg:mt-0 lg:max-w-[300px]">
            <AdSlot slot="quiz-play-interval" />
          </div>
        )}
      </aside>
      </div>
    </div>
  );
}
