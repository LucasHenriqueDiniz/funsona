import { useState, type ReactNode } from "react";
import { Face, inMyColour, PlayerName, profileHref, worn } from "@/components/player/Player";
import Icon from "@/components/ui/Icon";
import { commentDate, fullDate, type Comment } from "./use-comments";
import { say } from "@/lib/say";

// Longer than this, a comment opens cut.
const LONG = 420;

interface CommentItemProps {
  comment: Comment;
  /** Who wrote the quiz, marked when they comment. */
  authorId?: string | null;
  currentUserId?: string | null;
  deleting: boolean;
  onLike: () => void;
  onReply?: () => void;
  onRemove: () => void;
  onReport: () => void;
  /** The answers, and the box to write one. */
  children?: ReactNode;
}

export default function CommentItem({ comment, authorId, currentUserId, deleting, onLike, onReply, onRemove, onReport, children }: CommentItemProps) {
  const { user, content, likes, liked } = comment;
  const long = content.length > LONG;
  const [open, setOpen] = useState(!long);
  const mine = currentUserId === user.id;
  return (
    <div className="remark wakes">
      <a href={profileHref(user)} className="h-fit rounded-full" tabIndex={-1} aria-hidden="true"><Face player={user} className="remark-face" /></a>
      <div className="min-w-0">
        <p className="remark-head">
          <a href={profileHref(user)} className="remark-who"><PlayerName player={user} /></a>
          {user.handle && <span className="remark-handle">@{user.handle}</span>}
          {authorId === user.id && <span className="remark-author">{say("Fez este quiz")}</span>}
          <time dateTime={comment.created_at} title={fullDate(comment.created_at)}>{commentDate(comment.created_at)}</time>
        </p>
        <div className="bubble cosmetic" data-comment={worn(user, "comment")} style={inMyColour(user)}>
          <p className={`whitespace-pre-wrap ${open ? "" : "line-clamp-5"}`}>{content}</p>
          {long && <button type="button" className="mt-1 min-h-11 font-bold underline underline-offset-4" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? say("Mostrar menos") : say("Ler tudo")}</button>}
        </div>
        <div className="remark-acts">
          {likes !== undefined && (
            <button type="button" className="act" aria-pressed={liked ?? false} aria-label={say("Curtir o comentário de {0}: {1}", user.display_name, likes)} onClick={onLike}>
              <Icon name="heart" filled={liked} className={`h-5 w-5 ${liked ? "text-[var(--color-like)]" : ""}`} />{likes > 0 && <span className="tabular-nums">{likes}</span>}
            </button>
          )}
          {onReply && <button type="button" className="act" onClick={onReply}>{say("Responder")}</button>}
          {mine ? (
            <button type="button" className="act" disabled={deleting} onClick={onRemove}><Icon name="trash" className="h-4 w-4" />{deleting ? say("Excluindo…") : say("Excluir")}</button>
          ) : (
            <button type="button" className="act" aria-label={say("Denunciar o comentário de {0}", user.display_name)} title={say("Denunciar")} onClick={onReport}><Icon name="flag" className="h-4 w-4" /></button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
