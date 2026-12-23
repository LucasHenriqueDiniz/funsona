import { useEffect, useState } from "react";
import { FormError } from "@/components/ui/Form";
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

  if (loading) {
    return (
      <div className="space-y-9" role="status" aria-label="Carregando…">
        <span className="bone block h-36 rounded-[1.25rem]" />
        <span className="bone block h-36 rounded-[1.25rem]" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-4">
        <FormError>{error}</FormError>
        <button type="button" onClick={fetchReports} className="btn btn-quiet">Tentar de novo</button>
      </div>
    );
  }
  if (reports.length === 0) return <p className="text-xl text-[var(--color-text-secondary)]">Nenhuma denúncia pendente.</p>;

  return (
    <ul className="space-y-10">
      {reports.map((report) => (
        <li key={report.id} className="speech px-5 pb-5 pt-8">
          <p className="speech-name">{report.target_type === "comment" ? "Comentário" : "Quiz"}</p>
          <p className="whitespace-pre-wrap break-words text-xl font-medium leading-snug">
            {report.target_type === "comment" ? (
              report.target?.content || "(conteúdo não encontrado)"
            ) : report.target?.status === "PUBLISHED" ? (
              <a href={`/quiz/${report.target.slug}`} target="_blank" className="link">{report.target.title}</a>
            ) : report.target ? (
              `${report.target.title} (fora do ar)`
            ) : (
              "(quiz não encontrado)"
            )}
          </p>
          {report.reason && <p className="mt-2 text-[var(--color-text-secondary)]">Motivo: {report.reason}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => act(report, "hide")} disabled={acting !== null} className="btn btn-bad">
              {acting?.id === report.id && acting.action === "hide" ? "Ocultando…" : "Ocultar"}
            </button>
            <button type="button" onClick={() => act(report, "dismiss")} disabled={acting !== null} className="btn btn-quiet">
              {acting?.id === report.id && acting.action === "dismiss" ? "Descartando…" : "Descartar denúncia"}
            </button>
            <time dateTime={report.created_at} className="text-[var(--color-text-muted)] sm:ml-auto">{new Date(report.created_at).toLocaleString("pt-BR")}</time>
          </div>
          {failedId === report.id && <div className="mt-4"><FormError>Não deu certo. Recarregue a página e tente de novo.</FormError></div>}
        </li>
      ))}
    </ul>
  );
}
