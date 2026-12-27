import { useRef, useState } from "react";
import { FRIENDS, type FriendPlay, type FriendsPage, type FriendsQuestion } from "@funsona/shared";
import DeleteQuizButton from "@/components/profile/DeleteQuizButton";
import { FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { Face, SendLink, Sure } from "./pieces";
import "@/styles/friends.css";
import { locale, say, to } from "@/lib/say";

const HEADING = "title text-[clamp(2.4rem,7vw,3.2rem)]";
const when = (value: string) => new Date(value).toLocaleDateString(locale(), { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
const problem = ({ unauthenticated }: { unauthenticated: boolean }) => (unauthenticated ? say("Sua sessão terminou. Entre de novo e tente outra vez.") : say("Não deu certo agora. Tente de novo."));

/** The link as its author opens it: how to send it, who played and what each one got wrong. */
export default function FriendsPanel({ quiz, url, fresh }: { quiz: FriendsPage; url: string; fresh: boolean }) {
  const { code, title } = quiz;
  const questions = quiz.questions as FriendsQuestion[];
  const [plays, setPlays] = useState(quiz.plays as FriendPlay[]);
  const [closed, setClosed] = useState(quiz.closed);
  const [error, setError] = useState("");
  const friends = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  async function forget(path: string, left: FriendPlay[]) {
    const res = await apiFetch(`/friends/${code}/plays${path}`, { method: "DELETE", auth: "required" });
    // 404: the friend deleted it first.
    if (res.error && res.status !== 404) return problem(res);
    setPlays(left);
    (left.length ? friends : heading).current?.focus();
    return null;
  }
  async function close() {
    setError("");
    const res = await apiFetch(`/friends/${code}`, { method: "PATCH", auth: "required", body: JSON.stringify({ closed: !closed }) });
    if (res.error) setError(problem(res));
    else setClosed(!closed);
  }

  return (
    <div className="friends-page">
      <h1 ref={heading} tabIndex={-1} className="title text-[clamp(2.9rem,12vw,4.4rem)]">{fresh ? say("Pronto. Agora mande para os amigos.") : plays.length ? say("Quem te conhece") : say("Ninguém jogou ainda")}</h1>
      <p className="mt-2 text-lg leading-snug text-[var(--color-text-secondary)]">
        <strong className="break-words text-[var(--color-text-primary)]">{title}</strong>{" "}
        {plays.length ? (plays.length === 1 ? say("1 amigo jogou. Só você vê as respostas.") : say("{0} amigos jogaram. Só você vê as respostas.", plays.length)) : say("Os apelidos aparecem aqui quando alguém jogar.")}
      </p>
      <div className="mt-6"><SendLink url={url} message={say("{0} Responda e veja se você me conhece mesmo:", title)} /></div>
      {closed && <p className="note note-warn mt-4">{say("Este quiz está fechado: quem abrir o link não consegue responder.")}</p>}

      {(fresh || plays.length === 0) && (
        <ul className="friends-facts">
          <li><Icon name="lock" /><span>{say("Só abre pelo link. Fica fora do Google, do Explorar e do seu perfil público. Quem recebe o link pode passar adiante.")}</span></li>
          <li><Icon name="user" /><span>{say("Seus amigos veem o seu nome do perfil,")} {quiz.author}{say(", e jogam só com um apelido, sem conta. Eles sabem antes que você vai ver as respostas.")}</span></li>
          <li><Icon name="trash" /><span>{say("Cada resposta some sozinha depois de")} {FRIENDS.days} {say("dias. Você também pode apagar quando quiser.")}</span></li>
        </ul>
      )}

      {plays.length > 0 && (
        <>
          <section className="mt-12" aria-labelledby="amigos">
            <h2 ref={friends} tabIndex={-1} id="amigos" className={HEADING}>{say("Os amigos")}</h2>
            <p className="mb-4 mt-1 text-[var(--color-text-secondary)]">{say("Toque em um apelido para ver o que errou.")}</p>
            <div className="grid gap-2">
              {plays.map((play) => {
                const wrong = questions.filter(({ id, right }) => play.answers[id] !== right);
                return (
                  <details key={play.id} className="friend-more">
                    <summary>
                      <span className="friend">
                        <Face name={play.name} />
                        <span className="friend-name">{play.name}<small>{when(play.created_at)}</small></span>
                        <span className="friend-score title">{play.score}/{questions.length}</span>
                        <Icon name="down" />
                      </span>
                    </summary>
                    <div className="friend-wrong">
                      {wrong.length === 0 ? <p>{say("Acertou tudo.")}</p> : (
                        <ul className="grid gap-3">
                          {wrong.map(({ id, text, options, right }) => (
                            <li key={id}>
                              <p className="font-bold leading-snug">{text}</p>
                              <p className="leading-snug text-[var(--color-text-secondary)]">{say("Disse")} <b>{textOf(options, play.answers[id])}</b>{say(". É")} <b>{textOf(options, right)}</b>.</p>
                            </li>
                          ))}
                        </ul>
                      )}
                      <Sure label={say("Apagar a resposta de {0}", play.name)} question={say("Apagar o apelido e as respostas de {0}? Não dá para desfazer.", play.name)} yes={say("Apagar")} onYes={() => forget(`/${play.id}`, plays.filter(({ id }) => id !== play.id))}><Icon name="trash" />{say("Apagar esta resposta")}</Sure>
                    </div>
                  </details>
                );
              })}
            </div>
          </section>
          <section className="mt-12" aria-labelledby="erram">
            <h2 id="erram" className={HEADING}>{say("O que mais erram")}</h2>
            <ul className="mt-4 grid gap-2">
              {hardestFirst(questions, plays).map(({ id, text, answer, hits, trap }) => (
                <li key={id} className="friends-hard">
                  <p className="font-bold leading-snug">{text} <span className="text-[var(--tint)]">{answer}</span></p>
                  <p className="leading-snug text-[var(--color-text-secondary)]">{hits === 1 ? say("1 de {0} acertou.", plays.length) : say("{0} de {1} acertaram.", hits, plays.length)}{trap && <> {say("O erro mais comum foi")} <b>{trap}</b>.</>}</p>
                  <span className="friends-hits" aria-hidden="true"><i style={{ width: `${(hits / plays.length) * 100}%` }} /></span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section className="mt-12" aria-labelledby="este">
        <h2 id="este" className={HEADING}>{say("Este quiz")}</h2>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          <a href={to(`/amigos/${code}/edit`)} data-astro-reload className="btn btn-quiet"><Icon name="edit" />{say("Mudar as perguntas")}</a>
          <button type="button" onClick={() => void close()} className="btn btn-quiet"><Icon name={closed ? "play" : "lock"} />{closed ? say("Abrir de novo") : say("Fechar para respostas")}</button>
        </div>
        <div className="mt-3 empty:hidden"><FormError>{error}</FormError></div>
        <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-2">
          {plays.length > 0 && <Sure label={say("Apagar todas as respostas")} question={say("Apagar os apelidos e as respostas de todos? O quiz continua. Não dá para desfazer.")} yes={say("Apagar todas")} onYes={() => forget("", [])}><Icon name="trash" />{say("Apagar todas as respostas")}</Sure>}
          <span className="-ml-3"><DeleteQuizButton title={title} friends={code} label={say("Apagar o quiz e tudo")} next={to("/profile/me")} /></span>
        </div>
        <p className="field-hint">{say("Cabem")} {FRIENDS.plays} {say("respostas por quiz.")}</p>
      </section>
    </div>
  );
}

const textOf = (options: FriendsQuestion["options"], id: string) => options.find((option) => option.id === id)?.text;

/** Each question with how many got it right and the wrong option that most people chose. */
function hardestFirst(questions: FriendsQuestion[], plays: FriendPlay[]) {
  return questions
    .map(({ id, text, options, right }) => {
      const votes = (option: string) => plays.filter(({ answers }) => answers[id] === option).length;
      const [trap] = options.filter((option) => option.id !== right && votes(option.id) > 0).sort((a, b) => votes(b.id) - votes(a.id));
      return { id, text, answer: textOf(options, right), hits: votes(right), trap: trap?.text };
    })
    .sort((a, b) => a.hits - b.hits);
}
