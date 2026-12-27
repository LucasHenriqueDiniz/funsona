import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { readDraft, readPlay, saveDraft } from "@/lib/last-play";
import { medalPicture } from "@/lib/picture";
import type { CastMember } from "./play/quiz-content";
import { COMMENTS_ID, loginHereHref, MAX_COMMENT } from "./use-comments";
import { say } from "@/lib/say";

interface CommentComposerProps {
  quizSlug: string;
  signedIn: boolean;
  /** Everybody the person can turn out to be. */
  cast: CastMember[];
  /** Who the person turned out to be, on the result screen. */
  result?: CastMember | null;
  submitting: boolean;
  /** True when the comment was saved. */
  onSend: (content: string) => Promise<boolean>;
}

/** The place to write, and who asks for it. Somebody who already played is asked about their own result; before that,
 *  the cast asks for a guess. Without an account the person writes first and logs in after: the text waits for them. */
export default function CommentComposer({ quizSlug, signedIn, cast, result, submitting, onSend }: CommentComposerProps) {
  const [content, setContent] = useState("");
  const [guess, setGuess] = useState<CastMember | null>(null);
  const [played, setPlayed] = useState<CastMember | null>(null);
  // A line this box wrote, which the next tap may replace. What the person wrote stays.
  const [offered, setOffered] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);

  // What this tab remembers: a play that ended here, and a comment that waited for the login.
  useEffect(() => {
    setPlayed(readPlay(quizSlug));
    const draft = readDraft(quizSlug);
    if (!draft) return;
    setContent(draft);
    if (signedIn && window.location.hash === `#${COMMENTS_ID}`) field.current?.focus({ preventScroll: true });
  }, [quizSlug, signedIn]);

  const mine = result ?? played;
  const speaker = mine ?? guess;
  const faces = cast.filter((member) => member.imageUrl);
  const canGuess = !mine && faces.length > 1;

  // Only a character or a kind of person can match somebody: a score, a vote or a list cannot.
  const matches = mine && cast.some(({ title }) => title === mine.title);
  const question = matches
    ? say("Você tirou {0}. Combina com você?", mine.title)
    : canGuess
      ? say("Qual resultado você acha que vai tirar?")
      : say("O que você achou deste quiz?");
  const replies = matches
    ? [
        { label: say("Acertou em cheio"), text: say("Tirei {0}. Acertou em cheio!", mine.title) },
        { label: say("Passou longe"), text: say("Tirei {0}, mas passou longe.", mine.title) },
        { label: say("Queria outro"), text: say("Tirei {0}, mas queria outro resultado.", mine.title) },
      ]
    : [];

  function offer(text: string) {
    if (content.trim() && content !== offered) return;
    setContent(text);
    setOffered(text);
    field.current?.focus({ preventScroll: true });
  }

  async function submit(event: FormSubmitEvent) {
    event.preventDefault();
    if (!signedIn) {
      saveDraft(quizSlug, content);
      window.location.href = loginHereHref();
      return;
    }
    if (await onSend(content)) {
      setContent("");
      setOffered("");
      saveDraft(quizSlug, "");
    }
  }

  return (
    <form onSubmit={submit} className="ask" data-loud={signedIn ? undefined : ""}>
      {canGuess ? (
        <div className="ask-cast" role="group" aria-label={say("Seu palpite")} style={{ "--all": faces.length, "--per-row": faces.length > 6 ? Math.ceil(faces.length / 2) : faces.length } as CSSProperties}>
          {faces.map((member) => (
            <button key={member.title} type="button" aria-pressed={guess?.title === member.title} aria-label={member.title} title={member.title} onClick={() => { setGuess(member); offer(say("Acho que vou tirar {0}.", member.title)); }}>
              <img src={medalPicture(member.imageUrl!, 240)} alt="" width={240} height={240} loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      ) : speaker?.imageUrl ? (
        <img className="ask-face" src={medalPicture(speaker.imageUrl, 240)} alt="" width={240} height={240} loading="lazy" decoding="async" />
      ) : null}

      <div className="ask-words">
        {speaker?.title && <p className="ask-name">{speaker.title}</p>}
        <p id="ask-question" className="title">{question}</p>
        {replies.length > 0 && (
          <div className="ask-replies">
            {replies.map((reply) => <button key={reply.label} type="button" onClick={() => offer(reply.text)}>{reply.label}</button>)}
          </div>
        )}
      </div>

      <div className="ask-field">
        <label htmlFor="novo-comentario" className="sr-only">{say("Seu comentário")}</label>
        <textarea
          ref={field}
          id="novo-comentario"
          aria-describedby="ask-question"
          value={content}
          onChange={(event) => setContent(event.target.value)}
          placeholder={say("Escreva um comentário...")}
          rows={2}
          maxLength={MAX_COMMENT}
        />
        <div className="ask-send">
          <span>{content.length > 0 ? `${content.length}/${MAX_COMMENT}` : signedIn ? "" : say("Escreva e entre depois: o texto fica guardado.")}</span>
          <button type="submit" disabled={submitting || (signedIn && !content.trim())} className="btn btn-play">
            {signedIn ? (submitting ? say("Enviando...") : say("Comentar")) : <>{say("Entrar e comentar")}<Icon name="next" /></>}
          </button>
        </div>
      </div>
    </form>
  );
}
