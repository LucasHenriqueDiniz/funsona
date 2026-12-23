import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/auth-fetch";

// target_type and target arrive as separate columns, so neither narrows the other
// on its own. Pairing them in a discriminated union is what lets report.target
// resolve to the right shape once target_type has been checked.
type Report = {
  id: string;
  target_id: string;
  reason: string | null;
  created_at: string;
  reporter: { handle: string; display_name: string } | null;
} & (
  | {
      target_type: "comment";
      target: { content: string; quiz_id: string; hidden: boolean; deleted_at: string | null } | null;
    }
  | { target_type: "quiz"; target: { title: string; slug: string; status: string } | null }
);

export default function ModerationQueue() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [acting, setActing] = useState<{ id: string; action: "hide" | "dismiss" } | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  useEffect(() => {
    fetchReports();
  }, []);

  async function fetchReports() {
    setLoading(true);
    setError("");
    const res = await apiFetch<Report[]>("/moderation/reports", { auth: "required" });
    if (res.data) {
      setReports(res.data);
    } else {
      setError(res.error || "Erro ao carregar denúncias");
    }
    setLoading(false);
  }

  async function act(report: Report, action: "hide" | "dismiss") {
    setActing({ id: report.id, action });
    setFailedId(null);
    const sameTarget = reports.filter((r) => r.target_id === report.target_id);
    const hidePath =
      report.target_type === "comment"
        ? `/quizzes/_/comments/${report.target_id}/hide`
        : `/quizzes/${report.target_id}/hide`;
    const res =
      action === "hide"
        ? await apiFetch(hidePath, { method: "POST", auth: "required" })
        : await apiFetch("/moderation/reports/dismiss", {
            method: "POST",
            auth: "required",
            body: JSON.stringify({ ids: sameTarget.map((r) => r.id) }),
          });
    if (res.error) {
      setFailedId(report.id);
    } else {
      const left = reports.filter((r) => !sameTarget.includes(r));
      setReports(left);
      // The API sends the 100 newest: there may be older ones.
      if (left.length === 0) await fetchReports();
    }
    setActing(null);
  }

  if (loading) return <p className="text-[var(--color-text-muted)]">Carregando…</p>;
  if (error) return <p className="text-red-500">{error}</p>;
  if (reports.length === 0) return <p className="text-[var(--color-text-muted)]">Nenhuma denúncia pendente.</p>;

  return (
    <div className="space-y-4">
      {reports.map((report) => (
        <div
          key={report.id}
          className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-elevated)] p-5"
        >
          <div className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
            <span>{report.target_type === "comment" ? "Comentário" : "Quiz"}</span>
            <span>{new Date(report.created_at).toLocaleString("pt-BR")}</span>
          </div>
          <p className="mb-2 font-medium text-[var(--color-text-primary)]">
            {report.target_type === "comment" ? (
              report.target?.content || "(conteúdo não encontrado)"
            ) : report.target?.status === "PUBLISHED" ? (
              <a href={`/quiz/${report.target.slug}`} target="_blank" className="underline hover:text-brand-500">
                {report.target.title}
              </a>
            ) : report.target ? (
              `${report.target.title} (fora do ar)`
            ) : (
              "(quiz não encontrado)"
            )}
          </p>
          {report.reason && (
            <p className="mb-3 text-sm text-[var(--color-text-secondary)]">Motivo: {report.reason}</p>
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={() => act(report, "hide")}
              disabled={acting !== null}
              className="rounded-lg bg-red-500/10 px-4 py-2 text-sm font-bold text-red-500 transition hover:bg-red-500/20 disabled:opacity-50"
            >
              {acting?.id === report.id && acting.action === "hide" ? "Ocultando…" : "Ocultar"}
            </button>
            <button
              onClick={() => act(report, "dismiss")}
              disabled={acting !== null}
              className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-bold text-[var(--color-text-secondary)] transition hover:bg-[var(--color-surface-muted)] disabled:opacity-50"
            >
              {acting?.id === report.id && acting.action === "dismiss" ? "Descartando…" : "Descartar denúncia"}
            </button>
          </div>
          {failedId === report.id && (
            <p role="alert" className="mt-3 text-sm text-red-500">
              Não deu certo. Recarregue a página e tente de novo.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
