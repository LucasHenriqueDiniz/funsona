import { useState } from "react";
import ReportDialog, { type ReportTarget } from "@/components/moderation/ReportDialog";
import Icon from "@/components/ui/Icon";

export default function QuizReportButton({ quizId, title }: { quizId: string; title: string }) {
  const [target, setTarget] = useState<ReportTarget | null>(null);
  return (
    <>
      <button type="button" title="Denunciar este quiz" className="act" aria-haspopup="dialog" onClick={() => setTarget({ kind: "quiz", path: `/quizzes/${quizId}/report`, name: title })}>
        <Icon name="flag" className="h-6 w-6" />Denunciar
      </button>
      <ReportDialog target={target} onClose={() => setTarget(null)} />
    </>
  );
}
