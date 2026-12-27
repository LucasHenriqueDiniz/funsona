import { useEffect, useId, useState, type ReactNode } from "react";
import type { BetterType } from "@funsona/shared";
import AchievementBadges from "@/components/profile/AchievementBadges";
import DeleteQuizButton from "@/components/profile/DeleteQuizButton";
import FriendsOffer from "@/components/profile/FriendsOffer";
import PollOffer from "@/components/profile/PollOffer";
import Poster from "@/components/quiz/Poster";
import Icon from "@/components/ui/Icon";
import { say, to, translate } from "@/lib/say";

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
  /** The type that would suit it better. Only the author's own list has it, and whether it is in the lists of the site. */
  suggests?: BetterType | null;
  ads_eligible?: number;
  /** It only opens by its link, and `friends` played it. Only the author's own list has these. */
  audience?: "friends" | null;
  friends?: number;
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
  const forFriends = createdQuizzes.filter(({ audience }) => audience === "friends");
  const forAll = createdQuizzes.filter(({ audience }) => !audience);
  return (
    <div className="grid gap-16 px-4 pb-20 pt-12 sm:px-6 lg:gap-20 lg:px-10">
      <AchievementBadges userId={userId} isOwnProfile={isOwnProfile} />
      <Quizzes anchor="criados" title={say("Quizzes criados")} quizzes={forAll} own={isOwnProfile} numbers={numbers}>
        <Empty text={say("Nenhum quiz criado ainda.")} href={isOwnProfile ? "/quiz/new" : undefined} action={say("Criar quiz")} />
      </Quizzes>
      {forFriends.length > 0 && <ForFriends quizzes={forFriends} />}
      <Quizzes anchor="jogados" title={say("Quizzes jogados")} quizzes={playedQuizzes}>
        <Empty text={say("Nenhum quiz jogado ainda.")} href={isOwnProfile ? "/explore" : undefined} action={say("Explorar quizzes")} />
      </Quizzes>
    </div>
  );
}

/** They are not posters: nobody else sees them here, and what matters is who played. */
function ForFriends({ quizzes }: { quizzes: ProfileQuiz[] }) {
  return (
    <section id="amigos" className="scroll-mt-24" aria-labelledby="amigos-titulo">
      <div className="part-head"><h2 id="amigos-titulo" className="title">{say("Para os amigos")}</h2></div>
      <p className="-mt-3 mb-5 text-[var(--color-text-secondary)]">{say("Só você vê esta parte. Estes quizzes só abrem pelo link.")}</p>
      <ul className="grid gap-3 lg:grid-cols-2">
        {quizzes.map(({ id, slug, title, status, friends = 0 }) => (
          <li key={id} className="rounded-[1.25rem] bg-[var(--box)] p-4">
            <p className="title break-words text-[1.9rem]">{title}</p>
            <p className="mb-2 mt-1 text-[var(--color-text-secondary)]">{status === "PUBLISHED" ? (friends === 0 ? say("Ninguém jogou ainda.") : friends === 1 ? say("1 amigo jogou.") : say("{0} amigos jogaram.", friends)) : say("Fora do ar pela moderação.")}</p>
            <div className="flex flex-wrap items-center gap-x-2">
              {status === "PUBLISHED" && <a href={to(`/amigos/${slug}`)} data-astro-reload aria-label={say("Ver quem jogou {0}", title)} className="btn btn-quiet"><Icon name="ranking" />{say("Ver quem jogou")}</a>}
              <DeleteQuizButton friends={slug} title={title} />
            </div>
          </li>
        ))}
      </ul>
    </section>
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
      <div className="part-head">
        <h2 id={id} className="title">{title}</h2>
        {quizzes.length > ON_PHONE && (
          <button type="button" className={`act ${quizzes.length > ON_COMPUTER ? "" : "lg:!hidden"}`} aria-expanded={all} onClick={() => setAll(!all)}>{all ? say("Ver menos") : own ? say("Ver todos os {0}", quizzes.length) : say("Ver mais")}</button>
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

/** The quizzes whose author said to leave as they are, in this browser. */
const KEEPS_KEY = "funsona:keeps-type";
function readKeeps(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEEPS_KEY) ?? "[]");
    return Array.isArray(kept) ? (kept as string[]) : [];
  } catch {
    return [];
  }
}

function OwnQuiz({ quiz, numbers }: { quiz: ProfileQuiz; numbers: boolean }) {
  const problems = quiz.problems ?? [];
  // Null until the browser says whether the author already answered.
  const [offers, setOffers] = useState<boolean | null>(quiz.suggests ? null : false);
  useEffect(() => {
    if (quiz.suggests) setOffers(!readKeeps().includes(quiz.id));
  }, [quiz]);
  function dismiss() {
    setOffers(false);
    try {
      localStorage.setItem(KEEPS_KEY, JSON.stringify([...readKeeps(), quiz.id].slice(-100)));
    } catch {
      // Without storage it is offered again on the next visit.
    }
  }
  const votes = quiz.type === "DUEL";
  return (
    <>
      {/* What is wrong with it as a quiz stops being wrong in a poll, so one of the two shows. */}
      {offers && (quiz.suggests === "FRIENDS" ? <FriendsOffer quiz={quiz} onDismiss={dismiss} /> : <PollOffer quiz={quiz} onDismiss={dismiss} />)}
      {offers === false && problems.length > 0 && (
        <div className="note mt-2 !block">
          <p className="font-bold text-[var(--color-earned)]">{say("Precisa de correção")}</p>
          <ul className="text-[var(--color-text-secondary)]">
            {problems.slice(0, 2).map((problem) => <li key={problem}>{translate(problem)}</li>)}
            {problems.length > 2 && <li>{say("E mais {0}.", problems.length - 2)}</li>}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap">
        {quiz.status === "PUBLISHED" && (
          <a href={to(`/quiz/${quiz.slug}/edit`)} aria-label={say("Editar o quiz {0}", quiz.title)} className="act"><Icon name="edit" />{say("Editar")}</a>
        )}
        {(numbers || votes) && quiz.status === "PUBLISHED" && (
          <a href={to(`/quiz/${quiz.slug}/numbers`)} aria-label={`${votes ? say("Votos da enquete") : say("Números do quiz")} ${quiz.title}`} className="act"><Icon name="ranking" />{votes ? say("Votos") : say("Números")}</a>
        )}
        <DeleteQuizButton quizId={quiz.id} title={quiz.title} />
      </div>
    </>
  );
}
