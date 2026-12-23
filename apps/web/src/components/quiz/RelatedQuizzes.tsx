import { useCallback, useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { picture } from "@/lib/picture";
import { cardFacts, type ListedQuiz } from "@/lib/quiz-card";

const COUNT = 3;

interface RelatedQuizzesProps {
  quizId: string;
  tags?: string[];
  /** The list has reached its final height: quizzes, none, or an error that the retries did not fix. */
  onLoaded?: () => void;
}

/** What to play next, right after a result. Asks for one more than it shows, because this quiz may be in the list. */
export default function RelatedQuizzes({ quizId, tags, onLoaded }: RelatedQuizzesProps) {
  const [quizzes, setQuizzes] = useState<ListedQuiz[] | null>(null);
  const [failed, setFailed] = useState(false);
  // The first tag every curated quiz carries is "personality": a later one, when there is one, says more.
  const tag = tags?.find((name) => name !== "personality") ?? tags?.[0];

  const load = useCallback(async () => {
    setFailed(false);
    setQuizzes(null);
    const query = tag ? `tag=${encodeURIComponent(tag)}&sort=plays` : "sort=likes";
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data } = await apiFetch<ListedQuiz[]>(`/quizzes?${query}&limit=${COUNT + 1}`, { auth: "none" });
      if (data) {
        setQuizzes(data.filter((quiz) => quiz.id !== quizId).slice(0, COUNT));
        onLoaded?.();
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
    setFailed(true);
    onLoaded?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onLoaded only tells the parent, it does not change what loads
  }, [quizId, tag]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-labelledby="relacionados">
      <h2 id="relacionados" className="text-2xl font-bold lg:text-3xl">Quizzes relacionados</h2>
      {failed ? (
        <p className="mt-4 text-[var(--color-text-secondary)]">
          Não foi possível carregar os quizzes agora.{" "}
          <button type="button" onClick={() => void load()} className="font-bold text-brand-300 underline underline-offset-4">Tentar novamente</button>
        </p>
      ) : quizzes?.length === 0 ? (
        <p className="mt-4 text-[var(--color-text-secondary)]">Nenhum quiz relacionado encontrado.</p>
      ) : (
        <div className="mt-6 grid gap-x-6 gap-y-8 sm:grid-cols-3" aria-busy={!quizzes}>
          {quizzes
            ? quizzes.map((quiz) => <NextQuiz key={quiz.id} quiz={quiz} />)
            : Array.from({ length: COUNT }, (_, i) => (
                <div key={i} className="quiz-card quiz-card-auto">
                  <div className="quiz-card-link">
                    <div className="quiz-card-cover bone" />
                    <div className="quiz-card-text space-y-2.5"><span className="bone block h-5" /><span className="bone block h-5 w-2/3" /></div>
                  </div>
                </div>
              ))}
        </div>
      )}
    </section>
  );
}

function NextQuiz({ quiz }: { quiz: ListedQuiz }) {
  const { medals, hot, facts } = cardFacts(quiz);
  return (
    <article className="quiz-card quiz-card-auto group">
      <a href={`/quiz/${quiz.slug}`} className="quiz-card-link">
        <div className="quiz-card-cover">
          {quiz.cover_url ? <img src={picture(quiz.cover_url, 640)} alt="" loading="lazy" /> : <span className="quiz-card-blank"><Icon name="star" className="h-10 w-10" /></span>}
          {hot && <span className="quiz-card-hot">HOT</span>}
          <span className="quiz-card-play"><Icon name="play" className="h-6 w-6" /></span>
        </div>
        <div className="quiz-card-fan fan" aria-hidden="true">
          {medals.slice(0, 4).map((url) => <img key={url} className="object-cover" src={picture(url, 240)} alt="" loading="lazy" />)}
        </div>
        <div className="quiz-card-text">
          <h3>{quiz.title}</h3>
          <p className="quiz-card-facts">{facts.join(" · ")}</p>
        </div>
      </a>
    </article>
  );
}
