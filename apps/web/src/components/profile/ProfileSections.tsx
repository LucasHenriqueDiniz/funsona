import { useState, type ReactNode } from "react";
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

const tabs = [
  { id: "created", label: "Quizzes criados" },
  { id: "played", label: "Quizzes jogados" },
  { id: "achievements", label: "Conquistas" },
] as const;

export default function ProfileActivityTabs({ userId, createdQuizzes, playedQuizzes, isOwnProfile = false, numbers = false }: Props) {
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]["id"]>("created");

  const counts = { created: createdQuizzes.length, played: playedQuizzes.length, achievements: null };

  return (
    <section className="px-4 pb-20 pt-10 sm:px-6 lg:px-10">
      <div className="tabs no-bar">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} aria-current={activeTab === tab.id ? "true" : undefined}>
            {tab.label}
            {counts[tab.id] !== null && <span className="font-medium">{counts[tab.id]}</span>}
          </button>
        ))}
      </div>
      <h2 className="sr-only">{tabs.find((tab) => tab.id === activeTab)?.label}</h2>

      <div className="mt-6">
        {activeTab === "achievements" ? (
          <AchievementBadges userId={userId} isOwnProfile={isOwnProfile} />
        ) : (
          <QuizList quizzes={activeTab === "created" ? createdQuizzes : playedQuizzes} own={activeTab === "created" && isOwnProfile} numbers={numbers}>
            {activeTab === "created" ? (
              <Empty title="Nenhum quiz ainda" text="Ainda não há quizzes criados aqui." href={isOwnProfile ? "/quiz/new" : undefined} action="Criar quiz" />
            ) : (
              <Empty title="Sem jogos ainda" text="Os quizzes jogados vão aparecer aqui." href={isOwnProfile ? "/explore" : undefined} action="Explorar quizzes" />
            )}
          </QuizList>
        )}
      </div>
    </section>
  );
}

function Empty({ title, text, href, action }: { title: string; text: string; href?: string; action: string }) {
  return (
    <div className="py-10">
      <p className="title text-[clamp(2.6rem,8vw,4.5rem)]">{title}</p>
      <p className="mt-2 text-lg text-[var(--color-text-secondary)]">{text}</p>
      {href && <a href={href} className="btn btn-play mt-5">{action}</a>}
    </div>
  );
}

function QuizList({ quizzes, own, numbers = false, children }: { quizzes: ProfileQuiz[]; own: boolean; numbers?: boolean; children: ReactNode }) {
  if (quizzes.length === 0) return children;
  return (
    <div className="grid grid-cols-2 [--shape:3/4.6] sm:[--shape:3/4] gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-4 lg:gap-y-7">
      {quizzes.map((quiz) => (
        <div key={quiz.id}>
          <Poster quiz={quiz} about />
          {own && <OwnQuiz quiz={quiz} numbers={numbers} />}
        </div>
      ))}
    </div>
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
