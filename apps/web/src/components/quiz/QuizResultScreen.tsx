import { useCallback, useEffect, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { keepsNoResult, showsAds, streakOn } from "@funsona/shared";
import AdSlot from "@/components/ads/AdSlot";
import DailyEnd from "@/components/daily/DailyEnd";
import { dailyCard, dailyMessage } from "@/components/daily/daily-image";
import Icon from "@/components/ui/Icon";
import { inDays, STREAK_ID } from "@/lib/daily";
import { NEW_PIECE } from "@/lib/pieces";
import { isScene, medalPicture } from "@/lib/picture";
import { placeOf } from "@/lib/quiz-look";
import { drawShareImage, resultMessage } from "@/lib/share-result";
import { useProfile } from "@/lib/use-profile";
import { NextPieceTile, OpenedPieces, PIECES_ID, useOpened } from "@/components/player/Pieces";
import { ClimbInvite, RankClimb, SaveWithAccount } from "@/components/ranking/RankClimb";
import CommentSection from "./CommentSection";
import { Place } from "./play/Place";
import RelatedQuizzes from "./RelatedQuizzes";
import ShareResult from "./play/ShareResult";
import { castOf, inShort, type QuizPayload, type QuizResult } from "./play/quiz-content";
import { shareCard } from "./play/share-card";
import Unsaved from "./Unsaved";
import type { SavedPlay } from "@/lib/send-plays";
import { ordinal, say, to } from "@/lib/say";

interface QuizResultScreenProps {
  quiz: QuizPayload;
  result: QuizResult;
  /** The cast already showed who it is, so the screen does not make a second entrance. */
  revealed?: boolean;
  /** What the API saved, once it answers. */
  saved: SavedPlay | null;
  titleRef: Ref<HTMLHeadingElement>;
  currentUserId?: string | null;
  /** A poll has no other try: it shows the button only to the author trying it. */
  onRestart: () => void;
  /** The author trying the quiz: nothing was saved, so there is nothing to share, to climb or to comment. */
  onLeave?: () => void;
  /** What a game shows in place of the medal, and what comes under the words. */
  emblem?: ReactNode;
  children?: ReactNode;
  /** The picture to share, when the game draws its own. */
  card?: (canvas: CanvasRenderingContext2D, width: number, height: number) => Promise<void>;
  /** It was opened as the challenge of the day. */
  daily?: boolean;
}

const nameOf = (result: QuizResult) => (result.type === "score" ? say("Quiz concluído") : result.type === "outcome" ? say("Seu resultado") : result.name);
const messageOf = (quiz: QuizPayload, result: QuizResult) => ({
  ...resultMessage(quiz, result.title),
  ...(result.type === "poll" ? { text: say("Veja o que a galera escolheu em “{0}” e vote também:", quiz.title) } : {}),
});

const paragraphs = (text: string) => text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

export default function QuizResultScreen({ quiz, result, revealed, saved, titleRef, currentUserId, onRestart, onLeave, emblem, children, card, daily }: QuizResultScreenProps) {
  // The result takes the place of the button under the finger, and the second tap of a double tap would land on
  // whatever is there now.
  const [tappable, setTappable] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setTappable(true), 500);
    return () => clearTimeout(timer);
  }, []);

  const [relatedLoaded, setRelatedLoaded] = useState(false);
  const showAd = useCallback(() => setRelatedLoaded(true), []);

  const { profile } = useProfile();
  const xpGained = saved?.xp_gained ?? 0;
  const climb = xpGained > 0 ? saved?.climb : null;
  const me = climb?.around.find(({ mine }) => mine)?.player ?? profile ?? { handle: "", display_name: say("Você") };
  const affinities = result.type === "outcome" ? result.affinities : [];
  const most = affinities[0]?.points ?? 1;
  const poll = result.type === "poll";
  // The API says whether this was the challenge of the day, wherever it was played from.
  const day = saved?.day?.daily ? saved.day : null;
  const streak = day && streakOn(day.streak, day.today);
  const challenge = day?.daily?.day;
  const { title: said, imageUrl: picture } = inShort(result);
  const pieces = useOpened(saved?.pieces?.fresh);
  const next = saved?.pieces?.next;
  // With no connection the picture does not come either. It is asked for again when the play is saved.
  const [lost, setLost] = useState(false);
  const shared = challenge && streak ? dailyMessage(challenge, streak.days, said) : messageOf(quiz, result);
  const drawing = card ?? (challenge && streak ? dailyCard({ quiz, day: challenge, days: streak.days, title: said, imageUrl: picture }) : shareCard(quiz, result));
  const score = result.type === "score" ? { value: result.value, label: say("Acertos") } : result.type === "game" ? result.score : undefined;

  return (
    <div className={tappable ? "" : "pointer-events-none"}>
      <div className="stage result-stage night tinted" data-revealed={revealed ? "" : undefined} data-poll={poll ? "" : undefined} data-bare={placeOf(quiz) ? undefined : ""}>
        <Place cover={placeOf(quiz)} at={0.5} up={0.5} lit={1} />
        <div className="stage-shade" />

        {emblem ?? (score ? (
          <div className="result-emblem result-score">
            <span className="title text-[clamp(5rem,22vw,10rem)]">{score.value}</span>
            <span className="text-lg font-semibold text-[var(--color-text-secondary)]">{score.label}</span>
          </div>
        ) : result.type === "outcome" && result.imageUrl && (!lost || saved) ? (
          <img key={lost ? "again" : "first"} src={medalPicture(result.imageUrl, 640)} alt="" className="result-emblem" data-scene={isScene(result.imageUrl) ? "" : undefined} onError={() => setLost(true)} />
        ) : null)}

        <div className="w-full min-w-0">
          <p className="flex flex-wrap items-center gap-2 max-lg:justify-center" role="status">
            <span className="result-name">{nameOf(result)}</span>
            {xpGained > 0 && <span className="result-name !bg-[var(--color-earned)] !text-[#2a1a00]"><Icon name="star" className="h-5 w-5" />+{xpGained} XP{day?.daily?.doubled && say(", em dobro")}</span>}
            {streak && <a href={`#${STREAK_ID}`} className="result-name !bg-[var(--box-hover)] !text-white">{inDays(streak.days)} {say("de sequência")}<Icon name="down" className="-mr-1 h-4 w-4" /></a>}
            {climb && (climb.from === null || climb.from > climb.to) && (
              <a href="#subida" className="result-name !bg-[var(--box-hover)] !text-white"><Icon name="ranking" className="h-5 w-5 text-[#ffc24d]" />{climb.from !== null && <>{ordinal(climb.from)}<Icon name="next" className="-mx-1 h-4 w-4" /></>}{ordinal(climb.to)}</a>
            )}
            {pieces.length > 0 && <a href={`#${PIECES_ID}`} className="result-name !bg-[var(--box-hover)] !text-white">{say(NEW_PIECE[pieces[0].slot])}<Icon name="down" className="-mr-1 h-4 w-4" /></a>}
          </p>
          {!onLeave && <Unsaved quizId={quiz.id} what={daily ? "day" : poll ? "vote" : "play"} />}
          <h1 ref={titleRef} tabIndex={-1} className="title mt-3">{result.title}</h1>
          {poll && <p className="result-lead">{result.lead}</p>}
          <div className="result-actions mt-5 lg:mt-8">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:max-w-xl">
              {onLeave
                ? <button type="button" onClick={onLeave} className="btn btn-play h-16 text-xl">{say("Voltar a editar")}</button>
                : // The votes of a poll may arrive after the result, and change it: the picture is drawn again.
                  <ShareResult key={poll ? result.name + result.lead : `${said} ${score?.value} ${challenge}`} {...shared} makeImage={() => drawShareImage(drawing)} />}
              {poll && !onLeave
                ? <a href={to("/quiz/new?tipo=duel")} className="btn btn-quiet h-16 text-xl"><Icon name="plus" className="h-6 w-6" />{say("Fazer a minha")}</a>
                : <button type="button" onClick={onRestart} className="btn btn-quiet h-16 text-xl"><Icon name="again" className="h-6 w-6" />{poll ? say("Votar de novo") : say("Jogar novamente")}</button>}
            </div>
            {!onLeave && <a href={`/quiz/${quiz.slug}`} className="act mt-1.5 text-white lg:-ml-3"><Icon name="back" />{poll ? say("Voltar à enquete") : say("Voltar ao quiz")}</a>}
          </div>
        </div>
      </div>

      {day && !onLeave && <div className="px-4 pt-6 sm:px-6 lg:px-10"><DailyEnd played={day} quiz={quiz} xp={xpGained || (saved?.guest?.xp ?? 0)} /></div>}
      {pieces.length > 0 && (
        <div className="grid items-stretch gap-4 px-4 pt-6 sm:px-6 lg:grid-flow-col lg:auto-cols-fr lg:px-10">
          <OpenedPieces items={pieces} look={me} />
          {/* On a phone the words of the result come first. */}
          {next && <div className="grid max-lg:hidden"><NextPieceTile next={next} look={me} /></div>}
        </div>
      )}

      <div className="grid items-start gap-x-20 gap-y-12 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:px-10 lg:pb-24 lg:pt-14">
        {result.description && (
          <div className="reading space-y-4 lg:text-[1.35rem] lg:leading-[1.6]">
            {paragraphs(result.description).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        )}
        {affinities.length > 1 && (
          <section aria-labelledby="puxaram">
            <h2 id="puxaram" className="title text-[clamp(2.4rem,7vw,3.4rem)]">{say("Para onde suas respostas puxaram")}</h2>
            <ol className="mt-5 space-y-2">
              {affinities.slice(0, 5).map((item) => (
                <li key={item.key} className="pull" style={{ "--pull": item.points / most } as CSSProperties}>
                  {item.imageUrl ? <img src={medalPicture(item.imageUrl, 240)} alt="" /> : <span />}
                  <span className="title">{item.title}</span>
                  <span className="font-semibold">{item.points} {item.points === 1 ? say("ponto") : say("pontos")}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
        {children}
      </div>

      {!onLeave && <div className="space-y-20 px-4 pb-20 sm:px-6 lg:px-10">
        {climb
          ? <RankClimb climb={climb} xpGained={xpGained} />
          : saved?.guest
            ? <RankClimb climb={saved.guest.climb} xpGained={saved.guest.xp} invite={<SaveWithAccount slug={quiz.slug} />} />
            : !currentUserId && saved && <ClimbInvite slug={quiz.slug} />}
        {next && <div className={pieces.length > 0 ? "lg:hidden" : "max-w-[34rem]"}><NextPieceTile next={next} look={me} /></div>}
        <RelatedQuizzes quizId={quiz.id} tags={quiz.tags} onLoaded={showAd} />
        <div className="max-w-3xl"><CommentSection quizSlug={quiz.slug} authorId={quiz.author_id} currentUserId={currentUserId} cast={keepsNoResult(quiz) ? [] : castOf(quiz)} result={result.type === "outcome" ? result : null} /></div>
        {showsAds(quiz) && relatedLoaded && (
          // Google asks for 150 px between an ad and what people press, against accidental clicks. The ad waits for the
          // quizzes above to load, or it would jump up when three placeholders give way to one line.
          <div className="ad-space"><AdSlot slot="quiz-result" /></div>
        )}
      </div>}
    </div>
  );
}
