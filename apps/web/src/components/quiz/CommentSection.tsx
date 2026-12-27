import { useState } from "react";
import ReportDialog, { type ReportTarget } from "@/components/moderation/ReportDialog";
import CommentComposer from "./CommentComposer";
import CommentItem from "./CommentItem";
import ReplyBox from "./ReplyBox";
import type { CastMember } from "./play/quiz-content";
import { COMMENTS_ID, loginHereHref, useComments, type Comment } from "./use-comments";
import { say } from "@/lib/say";

interface CommentSectionProps {
  quizSlug: string;
  /** Who wrote the quiz. */
  authorId?: string | null;
  currentUserId?: string | null;
  /** The possible results of the quiz, for the question over the box. */
  cast?: CastMember[];
  result?: CastMember | null;
}

export default function CommentSection({ quizSlug, authorId, currentUserId, cast = [], result }: CommentSectionProps) {
  const { comments, total, more, loading, loadingMore, error, unread, submitting, deletingId, load, loadMore, send, remove, like } = useComments(quizSlug);
  const [answering, setAnswering] = useState<string | null>(null);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const goLogin = () => void (window.location.href = loginHereHref());

  // Answers, the oldest first, under the comment they answer.
  const answersOf = (id: string) => comments.filter((comment) => comment.parent_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const canAnswer = comments.some((comment) => comment.parent_id !== undefined);

  const item = (comment: Comment, root: Comment) => (
    <CommentItem
      comment={comment}
      authorId={authorId}
      currentUserId={currentUserId}
      deleting={deletingId === comment.id}
      onLike={() => (currentUserId ? void like(comment.id) : goLogin())}
      onReply={canAnswer ? () => (currentUserId ? setAnswering(root.id) : goLogin()) : undefined}
      onRemove={() => void remove(comment.id)}
      onReport={() => setReporting({ kind: "comment", path: `/quizzes/${quizSlug}/comments/${comment.id}/report`, name: say("Comentário de {0}", comment.user.display_name) })}
    >
      {comment === root && (
        <>
          <ul className="remark-answers">
            {answersOf(root.id).map((answer) => <li key={answer.id}>{item(answer, root)}</li>)}
          </ul>
          {answering === root.id && (
            <ReplyBox to={root.user.display_name} submitting={submitting} onCancel={() => setAnswering(null)} onSend={async (content) => {
              const sent = await send(content, root.id);
              if (sent) setAnswering(null);
              return sent;
            }} />
          )}
        </>
      )}
    </CommentItem>
  );

  return (
    <section aria-labelledby={COMMENTS_ID}>
      <h3 id={COMMENTS_ID} className="title scroll-mt-24 text-[clamp(2.4rem,7vw,3.4rem)]">
        {say("Comentários")} {total > 0 && <span className="text-[var(--tint)]">{total}</span>}
      </h3>

      <CommentComposer quizSlug={quizSlug} signedIn={Boolean(currentUserId)} cast={cast} result={result} submitting={submitting && !answering} onSend={send} />

      {error && (
        <p role="alert" className="mt-4 text-[var(--color-like)]">
          {error}{" "}
          {unread && (
            <button type="button" onClick={() => void load()} className="font-bold underline underline-offset-4">{say("Tentar de novo")}</button>
          )}
        </p>
      )}

      {loading ? (
        <div className="mt-9 space-y-9" role="status" aria-label={say("Carregando…")}>
          <span className="bone block h-24 rounded-[1.25rem]" />
          <span className="bone block h-24 rounded-[1.25rem]" />
        </div>
      ) : comments.length === 0 && !error ? (
        <p className="mt-4 text-lg text-[var(--color-text-muted)]">{say("Nenhum comentário ainda. Seja o primeiro!")}</p>
      ) : (
        <ul className="remarks">
          {comments.filter((comment) => !comment.parent_id).map((comment) => <li key={comment.id}>{item(comment, comment)}</li>)}
        </ul>
      )}

      {more && <button type="button" className="btn btn-quiet mt-6 max-sm:w-full" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? say("Carregando…") : say("Ver mais comentários")}</button>}

      <ReportDialog target={reporting} onClose={() => setReporting(null)} />
    </section>
  );
}
