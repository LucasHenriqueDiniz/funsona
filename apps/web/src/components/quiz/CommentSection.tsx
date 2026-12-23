import { useState, type ComponentProps } from "react";
import Icon from "@/components/ui/Icon";
import { commentDate, loginHereHref, MAX_COMMENT, useComments, type Comment } from "./use-comments";

type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];

interface CommentSectionProps {
  quizSlug: string;
  currentUserId?: string | null;
}

function Face({ user }: { user: Comment["user"] }) {
  const name = user.display_name || user.handle || "?";
  return user.avatar_url ? (
    <img src={user.avatar_url} alt="" width={28} height={28} loading="lazy" className="-ml-1 h-7 w-7 rounded-md object-cover" />
  ) : (
    <span className="-ml-1 flex h-7 w-7 items-center justify-center rounded-md bg-[var(--tint-ink)] text-sm font-bold text-white">{name[0].toUpperCase()}</span>
  );
}

export default function CommentSection({ quizSlug, currentUserId }: CommentSectionProps) {
  const { comments, total, loading, error, submitting, deletingId, reportedIds, load, send, remove, report } = useComments(quizSlug);
  const [content, setContent] = useState("");

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();
    if (await send(content)) setContent("");
  }

  return (
    <section aria-labelledby="comentarios">
      <h3 id="comentarios" className="title scroll-mt-24 text-[clamp(2.4rem,7vw,3.4rem)]">
        Comentários {total > 0 && <span className="text-[var(--tint)]">{total}</span>}
      </h3>

      {currentUserId ? (
        <form onSubmit={handleSubmit} className="mt-4 rounded-[1.25rem] border-2 border-[var(--line)] focus-within:border-[var(--tint)]">
          <label htmlFor="novo-comentario" className="sr-only">Seu comentário</label>
          <textarea
            id="novo-comentario"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Escreva um comentário..."
            rows={3}
            maxLength={MAX_COMMENT}
            className="block w-full resize-none bg-transparent px-5 pt-4 text-lg leading-relaxed text-white outline-none placeholder:text-[var(--color-text-muted)]"
          />
          <div className="flex items-center justify-between gap-4 p-2.5 pl-5">
            <span className="text-[var(--color-text-muted)]">{content.length}/{MAX_COMMENT}</span>
            <button type="submit" disabled={submitting || !content.trim()} className="btn btn-play">
              {submitting ? "Enviando..." : "Comentar"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-4 rounded-[1.25rem] border-2 border-dashed border-[var(--line)] px-5 py-5 text-lg text-[var(--color-text-secondary)]">
          <a href="/login" onClick={(event) => (event.currentTarget.href = loginHereHref())} className="font-bold text-[var(--tint)] underline underline-offset-4 hover:text-white">
            Faça login
          </a>{" "}
          para comentar
        </p>
      )}

      {error && (
        <p role="alert" className="mt-4 text-[var(--color-like)]">
          {error}{" "}
          {comments.length === 0 && (
            <button type="button" onClick={() => void load()} className="font-bold underline underline-offset-4">Tentar de novo</button>
          )}
        </p>
      )}

      {loading ? (
        <div className="mt-9 space-y-9" role="status" aria-label="Carregando…">
          <span className="bone block h-24 rounded-[1.25rem]" />
          <span className="bone block h-24 rounded-[1.25rem]" />
        </div>
      ) : comments.length === 0 && !error ? (
        <p className="mt-4 text-lg text-[var(--color-text-muted)]">Nenhum comentário ainda. Seja o primeiro!</p>
      ) : (
        <ul className="mt-10 space-y-10">
          {comments.map((comment) => (
            <li key={comment.id} className="speech px-5 pb-2 pt-7">
              <a href={`/profile/${comment.user.handle}`} className="speech-name hover:bg-[var(--tint-strong)]">
                <Face user={comment.user} />
                <span className="truncate">{comment.user.display_name || comment.user.handle}</span>
              </a>
              <p className="whitespace-pre-wrap break-words text-lg leading-relaxed">{comment.content}</p>
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 text-[var(--color-text-muted)]">
                <span className="text-[0.95rem]">@{comment.user.handle} · <time dateTime={comment.created_at}>{commentDate(comment.created_at)}</time></span>
                {currentUserId === comment.user.id ? (
                  <button type="button" onClick={() => void remove(comment.id)} disabled={deletingId === comment.id} className="act -mr-3 text-[0.95rem]" title="Excluir comentário">
                    <Icon name="trash" className="h-4 w-4" />
                    {deletingId === comment.id ? "Excluindo…" : "Excluir"}
                  </button>
                ) : currentUserId ? (
                  <button type="button" onClick={() => void report(comment.id)} disabled={reportedIds.has(comment.id)} className="act -mr-3 text-[0.95rem]" title="Denunciar comentário">
                    <Icon name="flag" className="h-4 w-4" />
                    {reportedIds.has(comment.id) ? "Denunciado" : "Denunciar"}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
