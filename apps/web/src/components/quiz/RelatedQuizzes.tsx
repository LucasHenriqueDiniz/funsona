import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { apiFetch } from "@/lib/auth-fetch";
import { coverHue, coverPicture } from "@/lib/picture";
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
  }, [quizId, tag, onLoaded]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section aria-labelledby="relacionados">
      <h2 id="relacionados" className="title text-[clamp(2.8rem,8vw,4.6rem)]">Quizzes relacionados</h2>
      {failed ? (
        <p className="mt-4 text-[var(--color-text-secondary)]">
          Não foi possível carregar os quizzes agora.{" "}
          <button type="button" onClick={() => void load()} className="font-bold text-[var(--tint)] underline underline-offset-4">Tentar novamente</button>
        </p>
      ) : quizzes?.length === 0 ? (
        <p className="mt-4 text-[var(--color-text-secondary)]">Nenhum quiz relacionado encontrado.</p>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-3 lg:gap-4" aria-busy={!quizzes}>
          {quizzes
            ? quizzes.map((quiz) => <NextQuiz key={quiz.id} quiz={quiz} />)
            : Array.from({ length: COUNT }, (_, i) => <div key={i} className="bone aspect-[16/10] rounded-[1.1rem] sm:aspect-[3/4]" />)}
        </div>
      )}
    </section>
  );
}

function NextQuiz({ quiz }: { quiz: ListedQuiz }) {
  const { hot, facts } = cardFacts(quiz);
  return (
    <article className="poster tinted next-quiz" style={{ "--hue": coverHue(quiz.cover_url) } as CSSProperties}>
      <a href={`/quiz/${quiz.slug}`} className="poster-link">
        {quiz.cover_url && <img src={coverPicture(quiz.cover_url, 640)} alt="" loading="lazy" />}
        {hot && <span className="poster-hot">HOT</span>}
        <h3 className="poster-title">{quiz.title}</h3>
        <p className="poster-facts facts">{facts.map((fact) => <span key={fact}>{fact}</span>)}</p>
      </a>
    </article>
  );
}
