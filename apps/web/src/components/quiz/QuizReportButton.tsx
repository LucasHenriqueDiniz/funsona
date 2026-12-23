import { useState } from "react";
import { apiFetch } from "@/lib/auth-fetch";
import Icon from "@/components/ui/Icon";

interface QuizReportButtonProps {
  quizId: string;
  currentUserId?: string | null;
}

export default function QuizReportButton({ quizId, currentUserId }: QuizReportButtonProps) {
  const [reported, setReported] = useState(false);

  if (!currentUserId) return null;

  async function handleReport() {
    if (reported) return;
    // Silent on failure — reporting isn't critical-path.
    const res = await apiFetch(`/quizzes/${quizId}/report`, {
      method: "POST",
      auth: "required",
      body: JSON.stringify({}),
    });
    if (!res.error) setReported(true);
  }

  return (
    <button type="button" onClick={handleReport} disabled={reported} aria-label="Denunciar quiz" title="Denunciar este quiz" className="act">
      <Icon name="flag" className="h-6 w-6" />
      {reported ? "Denunciado" : "Denunciar"}
    </button>
  );
}
