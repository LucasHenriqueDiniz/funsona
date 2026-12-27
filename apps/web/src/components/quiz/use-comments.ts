import { useCallback, useEffect, useState } from "react";
import type { PlayerLook } from "@funsona/shared";
import { apiFetch } from "@/lib/auth-fetch";
import { locale, say, to } from "@/lib/say";

export interface Comment {
  id: string;
  content: string;
  created_at: string;
  updated_at: string;
  user: PlayerLook & { id: string };
  /** The comment this one answers. An answer to an answer hangs from the same comment. */
  parent_id?: string | null;
  /** Absent while the API does not count likes, and then there is no button. */
  likes?: number;
  liked?: boolean;
}

export const MAX_COMMENT = 1000;

/** The comments of a quiz: reading, writing, liking, answering and deleting one's own. The sections only draw it. */
export function useComments(quizSlug: string) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  /** The list did not come, and it can be asked for again. */
  const [unread, setUnread] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setUnread(false);
    const res = await apiFetch<Comment[]>(`/quizzes/${quizSlug}/comments`, { auth: "optional" });
    if (res.data) {
      const meta = res.meta as { total?: number; more?: boolean } | null;
      setComments(res.data);
      setTotal(meta?.total || 0);
      setPage(1);
      setMore(Boolean(meta?.more));
    } else {
      setError(res.error || say("Erro ao carregar comentários"));
      setUnread(true);
    }
    setLoading(false);
  }, [quizSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadMore() {
    setLoadingMore(true);
    const res = await apiFetch<Comment[]>(`/quizzes/${quizSlug}/comments?page=${page + 1}`, { auth: "optional" });
    setLoadingMore(false);
    if (!res.data) return setError(res.error || say("Erro ao carregar comentários"));
    // One written since the first page pushes the last one of it into this one.
    setComments((before) => [...before, ...res.data!.filter(({ id }) => !before.some((comment) => comment.id === id))]);
    setPage(page + 1);
    setMore(Boolean((res.meta as { more?: boolean } | null)?.more));
  }

  /** True when it was saved, and the form can be cleared. */
  async function send(content: string, parentId?: string): Promise<boolean> {
    if (!content.trim() || submitting) return false;
    setError("");
    setSubmitting(true);
    const res = await apiFetch<Comment>(`/quizzes/${quizSlug}/comments`, {
      method: "POST",
      auth: "required",
      body: JSON.stringify({ content: content.trim(), ...(parentId && { parent_id: parentId }) }),
    });
    setSubmitting(false);
    if (!res.data) {
      setError(res.unauthenticated ? say("Entre para comentar") : res.error || say("Erro ao enviar comentário"));
      return false;
    }
    const saved = res.data;
    setComments((before) => (parentId ? [...before, saved] : [saved, ...before]));
    setTotal((count) => count + 1);
    return true;
  }

  async function remove(commentId: string) {
    if (deletingId) return;
    setDeletingId(commentId);
    const res = await apiFetch(`/quizzes/${quizSlug}/comments/${commentId}`, { method: "DELETE", auth: "required" });
    if (res.error) {
      setError(res.error || say("Erro ao excluir comentário"));
    } else {
      const gone = comments.filter((comment) => comment.id === commentId || comment.parent_id === commentId).length;
      setComments((before) => before.filter((comment) => comment.id !== commentId && comment.parent_id !== commentId));
      setTotal((count) => Math.max(0, count - gone));
    }
    setDeletingId(null);
  }

  /** The heart fills at once, and empties again if the API refuses. */
  async function like(commentId: string) {
    const flip = (comment: Comment) => (comment.id === commentId ? { ...comment, liked: !comment.liked, likes: (comment.likes ?? 0) + (comment.liked ? -1 : 1) } : comment);
    const liked = comments.find((comment) => comment.id === commentId)?.liked;
    setComments((before) => before.map(flip));
    const res = await apiFetch(`/quizzes/${quizSlug}/comments/${commentId}/like`, { method: liked ? "DELETE" : "POST", auth: "required" });
    if (res.error) setComments((before) => before.map(flip));
  }

  return { comments, total, more, loading, loadingMore, error, unread, submitting, deletingId, load, loadMore, send, remove, like };
}

/** The comments' own address on the page: after the login the person is back in front of the box. */
export const COMMENTS_ID = "comentarios";

/** On click, not in the HTML: a crawler would find one more copy of the login page in every quiz. */
export const loginHereHref = () => to(`/login?redirect=${encodeURIComponent(`${window.location.pathname}#${COMMENTS_ID}`)}`);

/** "há 3 h" for what is recent, the day for what is not. */
export function commentDate(value: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return say("agora");
  if (minutes < 60) return say("há {0} min", minutes);
  if (minutes < 60 * 24) return say("há {0} h", Math.floor(minutes / 60));
  const days = Math.floor(minutes / (60 * 24));
  if (days < 7) return days === 1 ? say("há 1 dia") : say("há {0} dias", days);
  return new Date(value).toLocaleDateString(locale(), { day: "numeric", month: "short", year: "numeric" });
}
export const fullDate = (value: string) => new Date(value).toLocaleString(locale(), { dateStyle: "long", timeStyle: "short" });
