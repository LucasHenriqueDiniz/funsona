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
    <img src={user.avatar_url} alt="" width={44} height={44} loading="lazy" className="h-11 w-11 rounded-full object-cover" />
  ) : (
    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-lg font-bold text-white">{name[0].toUpperCase()}</span>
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
    <section aria-labelledby="comentarios" className="scroll-mt-24">
      <h3 id="comentarios" className="flex items-baseline gap-3 text-2xl font-bold">
        Comentários
        {total > 0 && <span className="text-lg font-semibold text-[var(--color-text-muted)]">{total}</span>}
      </h3>

      {currentUserId ? (
        <form onSubmit={handleSubmit} className="mt-4 rounded-[1.25rem] bg-[var(--color-surface-elevated)] focus-within:ring-2 focus-within:ring-brand-400">
          <label htmlFor="novo-comentario" className="sr-only">Seu comentário</label>
          <textarea
            id="novo-comentario"
            value={content}
            onChange={(event) => setContent(event.target.value)}
            placeholder="Escreva um comentário..."
            rows={3}
            maxLength={MAX_COMMENT}
            className="block w-full resize-none bg-transparent px-5 pt-4 text-[1.05rem] leading-relaxed text-white outline-none placeholder:text-[var(--color-text-muted)]"
          />
          <div className="flex items-center justify-between gap-4 p-2.5 pl-5">
            <span className="text-sm text-[var(--color-text-muted)]">{content.length}/{MAX_COMMENT}</span>
            <button type="submit" disabled={submitting || !content.trim()} className="btn btn-quiet">
              {submitting ? "Enviando..." : "Comentar"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-4 rounded-[1.25rem] bg-[var(--color-surface-elevated)] px-5 py-5 text-[1.05rem] text-[var(--color-text-secondary)]">
          <a href="/login" onClick={(event) => (event.currentTarget.href = loginHereHref())} className="font-bold text-brand-300 underline underline-offset-4 hover:text-white">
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
        <div className="mt-6 space-y-6" role="status" aria-label="Carregando…">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="flex gap-4">
              <span className="bone h-11 w-11 shrink-0 !rounded-full" />
              <span className="flex-1 space-y-2.5 pt-1">
                <span className="bone block h-4 w-36" />
                <span className="bone block h-4 w-4/5" />
              </span>
            </div>
          ))}
        </div>
      ) : comments.length === 0 && !error ? (
        <p className="mt-4 text-[1.05rem] text-[var(--color-text-muted)]">Nenhum comentário ainda. Seja o primeiro!</p>
      ) : (
        <ul className="mt-7 space-y-7">
          {comments.map((comment) => (
            <li key={comment.id} className="grid grid-cols-[2.75rem_1fr] gap-x-4">
              <a href={`/profile/${comment.user.handle}`} tabIndex={-1} aria-hidden="true"><Face user={comment.user} /></a>
              <div className="min-w-0">
                <p className="flex flex-wrap items-baseline gap-x-2 leading-snug">
                  <a href={`/profile/${comment.user.handle}`} className="font-bold text-white hover:text-brand-300">
                    {comment.user.display_name || comment.user.handle}
                  </a>
                  <span className="text-sm text-[var(--color-text-muted)]">@{comment.user.handle} · <time dateTime={comment.created_at}>{commentDate(comment.created_at)}</time></span>
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-[1.05rem] leading-relaxed text-[var(--color-text-secondary)]">{comment.content}</p>
                {currentUserId === comment.user.id ? (
                  <button type="button" onClick={() => void remove(comment.id)} disabled={deletingId === comment.id} className="comment-act" title="Excluir comentário">
                    <Icon name="trash" className="h-4 w-4" />
                    {deletingId === comment.id ? "Excluindo…" : "Excluir"}
                  </button>
                ) : currentUserId ? (
                  <button type="button" onClick={() => void report(comment.id)} disabled={reportedIds.has(comment.id)} className="comment-act" title="Denunciar comentário">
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
