import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { flushSync } from "react-dom";
import { cleanNickname, FRIENDS, howWellKnown, nicknameProblem, type FriendScore, type FriendsPage } from "@funsona/shared";
import ReportDialog, { type ReportTarget } from "@/components/moderation/ReportDialog";
import type { FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { browserCode, deleteMyPlay, keepMyPlay, myPlay, NOT_NOW, type MyPlay } from "@/lib/friends";
import { FRIENDS_PLACE } from "@/lib/scenes";
import { drawShareImage } from "@/lib/share-result";
import QuizPlay from "../quiz/QuizPlay";
import { Place } from "../quiz/play/Place";
import type { Answers } from "../quiz/play/quiz-content";
import { shareCard } from "../quiz/play/share-card";
import ShareResult from "../quiz/play/ShareResult";
import { asPayload, Board, Sure } from "./pieces";
import "@/styles/friends.css";
import { say, to, translate } from "@/lib/say";

/** What the API says is written for the person when it is about what they sent, and in English when something broke. */
const reasonOf = ({ status, error }: { status: number; error: string | null }) => ([400, 409, 429].includes(status) && error) || say(NOT_NOW);

/** The link as a friend opens it: a nickname, the questions and the board. */
export default function FriendsPlay({ quiz }: { quiz: FriendsPage }) {
  const { code, author, questions } = quiz;
  const [plays, setPlays] = useState<FriendScore[]>(quiz.plays);
  // Null until the browser says whether it has a play here.
  const [mine, setMine] = useState<MyPlay | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const invited = useRef<HTMLHeadingElement>(null);
  const payload = useMemo(() => asPayload(quiz), [quiz]);

  // The page hides the invitation from who has a play here until this runs: pages/amigos/[code].astro.
  useLayoutEffect(() => {
    const kept = myPlay(code);
    // The author deleted it, or its 90 days are over.
    if (kept && !quiz.plays.some(({ id }) => id === kept.id)) keepMyPlay(code, null);
    else if (kept) setMine(kept);
    delete document.documentElement.dataset.played;
  }, [code, quiz.plays]);

  async function send(answers: Answers) {
    setSending(true);
    setError("");
    const res = await apiFetch<MyPlay & { plays: FriendScore[] }>(`/friends/${code}/plays`, { method: "POST", auth: "none", body: JSON.stringify({ name, answers, browser: browserCode() }) });
    setSending(false);
    if (!res.data) return setError(reasonOf(res));
    const { plays, ...play } = res.data;
    keepMyPlay(code, play);
    setPlays(plays);
    setMine(play);
  }

  async function forget() {
    const failed = await deleteMyPlay(code, mine!.id);
    if (failed) return failed;
    flushSync(() => {
      setPlays(plays.filter(({ id }) => id !== mine!.id));
      setName(null);
      setMine(null);
    });
    window.scrollTo({ top: 0, behavior: "instant" });
    invited.current?.focus({ preventScroll: true });
    return null;
  }

  const report = (
    <button type="button" className="act" aria-haspopup="dialog" onClick={() => setReporting({ kind: "quiz", path: `/friends/${code}/report`, name: quiz.title })}><Icon name="flag" />{say("Denunciar")}</button>
  );
  const dialog = <ReportDialog target={reporting} onClose={() => setReporting(null)} />;
  const me = mine && plays.find(({ id }) => id === mine.id);

  if (mine && me) return <End quiz={quiz} plays={plays} mine={mine} me={me} onForget={forget} report={<>{report}{dialog}</>} />;
  if (name !== null) return <QuizPlay quiz={payload} sent={{ exit: `/amigos/${code}`, send: (answers) => void send(answers), sending, error }} />;
  return (
    <div className="stage friends-invite night tinted">
      <Place cover={FRIENDS_PLACE} at={0.5} up={0.5} lit={0.8} />
      <div className="stage-shade" />
      {quiz.closed ? (
        <div className="speech">
          <p className="speech-name">{author}</p>
          <h1 ref={invited} tabIndex={-1} className="title">{say("Este quiz já fechou")}</h1>
          <p className="mt-2 text-lg">{author} {say("não está mais recebendo respostas.")}</p>
          <a href={to("/amigos/novo")} data-astro-reload className="btn btn-play mt-5 w-full">{say("Fazer o meu")}</a>
        </div>
      ) : (
        <Invite code={code} title={quiz.title} author={author} count={questions.length} played={plays.length} heading={invited} onReady={setName} report={report} />
      )}
      {dialog}
    </div>
  );
}

function Invite({ code, title, author, count, played, heading, onReady, report }: { code: string; title: string; author: string; count: number; played: number; heading: RefObject<HTMLHeadingElement | null>; onReady: (name: string) => void; report: ReactNode }) {
  const [name, setName] = useState("");
  const [said, setSaid] = useState<{ bad: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /** A nickname that the API gave in place of one that is taken. */
  const given = useRef("");

  function refuse(text: string, bad = true) {
    setSaid({ bad, text });
    setChecking(false);
    input.current?.focus();
  }
  async function submit(event: FormSubmitEvent) {
    event.preventDefault();
    const problem = nicknameProblem(name);
    if (problem) return refuse(translate(problem));
    if (given.current && cleanNickname(name) === given.current) return onReady(given.current);
    setChecking(true);
    const res = await apiFetch<{ name: string }>(`/friends/${code}/nickname`, { method: "POST", auth: "none", body: JSON.stringify({ name }) });
    if (!res.data) return refuse(reasonOf(res));
    if (res.data.name === cleanNickname(name)) return onReady(res.data.name);
    given.current = res.data.name;
    setName(res.data.name);
    refuse(say("Já tem “{0}” neste placar. Entre como “{1}” ou escolha outro.", cleanNickname(name), res.data.name), false);
  }

  return (
    <form onSubmit={submit} noValidate className="speech">
      <p className="speech-name">{say("{0} pergunta", author)}</p>
      <h1 ref={heading} tabIndex={-1} className="title">{title}</h1>
      <p className="mt-2 text-lg text-[var(--color-text-secondary)]">{count} {say("perguntas, sem criar conta.")}{played > 0 && ` ${played} ${played === 1 ? say("amigo já jogou") : say("amigos já jogaram")}.`}</p>
      <div className="mt-5">
        <div className="field-head"><label htmlFor="apelido">{say("Seu apelido")}</label></div>
        <input ref={input} id="apelido" type="text" className="input" maxLength={FRIENDS.nickname} autoComplete="off" autoCapitalize="words" enterKeyHint="go" value={name} aria-invalid={said?.bad || undefined} aria-describedby="apelido-diz" onChange={(event) => { setName(event.target.value); setSaid(null); }} />
        <p id="apelido-diz" role="status" className={`friends-say ${said?.bad ? "font-semibold text-[var(--bad-text)]" : ""}`}>{said?.text ?? say("Um apelido basta: não precisa do seu nome.")}</p>
      </div>
      <div className="friends-warn">
        <p><strong>{author} {say("vai ver este apelido e cada resposta sua.")}</strong></p>
        <p className="text-[var(--color-text-secondary)]">{say("Quem tem o link vê o apelido e quantas você acertou. Some em")} {FRIENDS.days} {say("dias, e você pode apagar antes.")}</p>
      </div>
      <button type="submit" disabled={checking} className="btn btn-play h-14 w-full text-xl">{checking ? say("Só um instante…") : say("Começar")}</button>
      <p className="mt-1.5 text-center">{report}</p>
    </form>
  );
}

function End({ quiz: { code, title, author, questions }, plays, mine, me, onForget, report }: { quiz: FriendsPage; plays: FriendScore[]; mine: MyPlay; me: FriendScore; onForget: () => Promise<string | null>; report: ReactNode }) {
  const total = questions.length;
  const heading = useRef<HTMLHeadingElement>(null);
  const knows = say(howWellKnown(me.score, total));
  const wrong = questions.filter(({ id }) => mine.wrong.includes(id));
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, []);
  const card = shareCard(asPayload({ code, title: `${author}: ${title}`, questions }), { type: "score", value: `${me.score}/${total}`, title: knows, description: "", correct: me.score, total });

  return (
    <>
      <div className="stage result-stage friends-end night tinted">
        <Place cover={FRIENDS_PLACE} at={0.5} up={0.5} lit={1} />
        <div className="stage-shade" />
        <div className="result-emblem result-score">
          <span className="title text-[clamp(5rem,22vw,10rem)]">{me.score}/{total}</span>
          <span className="text-lg font-semibold text-[var(--color-text-secondary)]">{say("Acertos")}</span>
        </div>
        <div className="w-full min-w-0">
          <p className="flex flex-wrap gap-2 max-lg:justify-center" role="status"><span className="result-name">{me.name}</span></p>
          <h1 ref={heading} tabIndex={-1} className="title mt-3">{knows}</h1>
          <div className="result-actions mt-5 grid gap-2.5 sm:grid-cols-2 lg:mt-8 lg:max-w-xl">
            <ShareResult text={say("Acertei {0} de {1} em “{2}”, de {3}. E você?", me.score, total, title, author)} url={location.origin + to(`/amigos/${code}`)} makeImage={() => drawShareImage(card)} />
            <a href={to("/amigos/novo")} data-astro-reload className="btn btn-quiet h-16 text-xl"><Icon name="plus" className="h-6 w-6" />{say("Fazer o meu")}</a>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-6xl items-start gap-12 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-2 lg:gap-x-16 lg:pt-14">
        <section aria-labelledby="placar">
          <h2 id="placar" className="title text-[clamp(2.4rem,7vw,3.4rem)]">{say("Quem já jogou")}</h2>
          <Board plays={plays} total={total} mine={mine.id} />
          <div className="mt-4 flex flex-wrap items-start justify-between gap-2">
            <Sure label={say("Apagar a minha resposta")} question={say("Apagar o seu apelido e as suas respostas? Não dá para desfazer.")} yes={say("Apagar")} onYes={onForget}><Icon name="trash" />{say("Apagar a minha resposta")}</Sure>
            {report}
          </div>
        </section>
        <section aria-labelledby="errou">
          <h2 id="errou" className="title text-[clamp(2.4rem,7vw,3.4rem)]">{wrong.length ? say("O que você errou") : say("Nenhum erro")}</h2>
          <p className="mt-1.5 text-lg text-[var(--color-text-secondary)]">{wrong.length ? say("A resposta certa fica com {0}. Pergunte!", author) : say("Você acertou tudo sobre {0}.", author)}</p>
          <ul className="mt-4 grid gap-2">
            {wrong.map(({ id, text, options }) => (
              <li key={id} className="friends-miss">
                <p>{text}</p>
                <p>{say("Você disse")} <b>{options.find((option) => option.id === mine.answers[id])?.text}</b></p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
