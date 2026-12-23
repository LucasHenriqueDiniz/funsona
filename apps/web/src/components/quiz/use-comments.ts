import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth-fetch";

export interface Comment {
  id: string;
  content: string;
  created_at: string;
  updated_at: string;
  user: { id: string; handle: string; display_name: string; avatar_url: string | null };
}

export const MAX_COMMENT = 1000;

/** The comments of a quiz: reading, writing, deleting one's own and reporting others'. The sections only draw it. */
export function useComments(quizSlug: string) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await apiFetch<Comment[]>(`/quizzes/${quizSlug}/comments`, { auth: "none" });
    if (res.data) {
      setComments(res.data);
      setTotal((res.meta as { total?: number } | null)?.total || 0);
    } else {
      setError(res.error || "Erro ao carregar comentários");
    }
    setLoading(false);
  }, [quizSlug]);

  useEffect(() => {
    void load();
  }, [load]);

  /** True when it was saved, and the form can be cleared. */
  async function send(content: string): Promise<boolean> {
    if (!content.trim() || submitting) return false;
    setError("");
    setSubmitting(true);
    const res = await apiFetch<Comment>(`/quizzes/${quizSlug}/comments`, {
      method: "POST",
      auth: "required",
      body: JSON.stringify({ content: content.trim() }),
    });
    setSubmitting(false);
    if (!res.data) {
      setError(res.unauthenticated ? "Entre para comentar" : res.error || "Erro ao enviar comentário");
      return false;
    }
    const saved = res.data;
    setComments((before) => [saved, ...before]);
    setTotal((count) => count + 1);
    return true;
  }

  async function remove(commentId: string) {
    if (deletingId) return;
    setDeletingId(commentId);
    const res = await apiFetch(`/quizzes/${quizSlug}/comments/${commentId}`, { method: "DELETE", auth: "required" });
    if (res.error) {
      setError(res.error || "Erro ao excluir comentário");
    } else {
      setComments((before) => before.filter((comment) => comment.id !== commentId));
      setTotal((count) => Math.max(0, count - 1));
    }
    setDeletingId(null);
  }

  async function report(commentId: string) {
    if (reportedIds.has(commentId)) return;
    // Silent on failure — reporting isn't critical-path.
    const res = await apiFetch(`/quizzes/${quizSlug}/comments/${commentId}/report`, {
      method: "POST",
      auth: "required",
      body: JSON.stringify({}),
    });
    if (!res.error) setReportedIds((before) => new Set(before).add(commentId));
  }

  return { comments, total, loading, error, submitting, deletingId, reportedIds, load, send, remove, report };
}

/** The comments' own address on the page: after the login the person is back in front of the box. */
export const COMMENTS_ID = "comentarios";

/** On click, not in the HTML: a crawler would find one more copy of the login page in every quiz. */
export const loginHereHref = () => `/login?redirect=${encodeURIComponent(`${window.location.pathname}#${COMMENTS_ID}`)}`;

export const commentDate = (value: string) =>
  new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
