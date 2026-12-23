import { useId, useState, type ReactNode } from "react";
import AchievementBadges from "@/components/profile/AchievementBadges";
import DeleteQuizButton from "@/components/profile/DeleteQuizButton";
import Poster from "@/components/quiz/Poster";
import Icon from "@/components/ui/Icon";

export type ProfileQuiz = {
  id: string;
  slug: string;
  title: string;
  description?: string;
  cover_url?: string | null;
  type: string;
  status?: string;
  likes_count: number;
  attempts_count: number;
  /** What keeps a published quiz from playing right. Only the author's own list has it. */
  problems?: string[];
};

type Props = {
  userId: string;
  createdQuizzes: ProfileQuiz[];
  playedQuizzes: ProfileQuiz[];
  isOwnProfile?: boolean;
  /** Whether the author's own quizzes link to their numbers. */
  numbers?: boolean;
};

/** What a person did here, one thing under the other: achievements, quizzes made, quizzes played. */
export default function ProfileSections({ userId, createdQuizzes, playedQuizzes, isOwnProfile = false, numbers = false }: Props) {
  return (
    <div className="grid gap-16 px-4 pb-20 pt-12 sm:px-6 lg:gap-20 lg:px-10">
      <AchievementBadges userId={userId} isOwnProfile={isOwnProfile} />
      <Quizzes anchor="criados" title="Quizzes criados" quizzes={createdQuizzes} own={isOwnProfile} numbers={numbers}>
        <Empty text="Nenhum quiz criado ainda." href={isOwnProfile ? "/quiz/new" : undefined} action="Criar quiz" />
      </Quizzes>
      <Quizzes anchor="jogados" title="Quizzes jogados" quizzes={playedQuizzes}>
        <Empty text="Nenhum quiz jogado ainda." href={isOwnProfile ? "/explore" : undefined} action="Explorar quizzes" />
      </Quizzes>
    </div>
  );
}

function Empty({ text, href, action }: { text: string; href?: string; action: string }) {
  return (
    <>
      <p className="text-lg text-[var(--color-text-secondary)]">{text}</p>
      {href && <a href={href} className="btn btn-play mt-4">{action}</a>}
    </>
  );
}

// Two rows, until somebody asks for the rest: two posters a row on a phone, four on a computer.
const ON_PHONE = 4;
const ON_COMPUTER = 8;

function Quizzes({ anchor, title, quizzes, own = false, numbers = false, children }: { anchor: string; title: string; quizzes: ProfileQuiz[]; own?: boolean; numbers?: boolean; children: ReactNode }) {
  const [all, setAll] = useState(false);
  const id = useId();
  return (
    <section id={anchor} className="scroll-mt-24" aria-labelledby={id}>
      <div className="section-head">
        <h2 id={id} className="title">{title}</h2>
        {quizzes.length > ON_PHONE && (
          <button type="button" className={`act ${quizzes.length > ON_COMPUTER ? "" : "lg:!hidden"}`} aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Ver menos" : `Ver todos os ${quizzes.length}`}</button>
        )}
      </div>
      {quizzes.length === 0 ? children : (
        <div className="grid grid-cols-2 [--shape:3/4.6] sm:[--shape:3/4] gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-4 lg:gap-y-7">
          {quizzes.map((quiz, i) => (
            <div key={quiz.id} className={all || i < ON_PHONE ? undefined : i < ON_COMPUTER ? "max-lg:hidden" : "hidden"}>
              <Poster quiz={quiz} about />
              {own && <OwnQuiz quiz={quiz} numbers={numbers} />}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function OwnQuiz({ quiz, numbers }: { quiz: ProfileQuiz; numbers: boolean }) {
  const problems = quiz.problems ?? [];
  return (
    <>
      {problems.length > 0 && (
        <div className="note mt-2 !block">
          <p className="font-bold text-[var(--color-earned)]">Precisa de correção</p>
          <ul className="text-[var(--color-text-secondary)]">
            {problems.slice(0, 2).map((problem) => <li key={problem}>{problem}</li>)}
            {problems.length > 2 && <li>E mais {problems.length - 2}.</li>}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap">
        {quiz.status === "PUBLISHED" && (
          <a href={`/quiz/${quiz.slug}/edit`} aria-label={`Editar o quiz ${quiz.title}`} className="act"><Icon name="edit" />Editar</a>
        )}
        {numbers && quiz.status === "PUBLISHED" && (
          <a href={`/quiz/${quiz.slug}/numbers`} aria-label={`Números do quiz ${quiz.title}`} className="act"><Icon name="ranking" />Números</a>
        )}
        <DeleteQuizButton quizId={quiz.id} title={quiz.title} />
      </div>
    </>
  );
}
