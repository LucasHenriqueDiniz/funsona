import { useState } from "react";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { reportByContact } from "@/lib/report-by-contact";

interface QuizReportButtonProps {
  quizId: string;
  slug: string;
  title: string;
  currentUserId?: string | null;
}

const label = <><Icon name="flag" className="h-6 w-6" />Denunciar</>;

/** A report needs an account, so a visitor goes to the contact form with the quiz already written in it. */
export default function QuizReportButton({ quizId, slug, title, currentUserId }: QuizReportButtonProps) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  if (!currentUserId) {
    return <a href={reportByContact({ slug, title })} rel="nofollow" title="Denunciar este quiz" className="act">{label}</a>;
  }

  async function handleReport() {
    setState("sending");
    const res = await apiFetch(`/quizzes/${quizId}/report`, { method: "POST", auth: "required", body: JSON.stringify({}) });
    setState(res.error ? "failed" : "sent");
  }

  return (
    <button type="button" onClick={handleReport} disabled={state === "sending" || state === "sent"} title="Denunciar este quiz" className="act">
      {state === "idle" || state === "sending" ? label : <><Icon name="flag" className="h-6 w-6" />{state === "sent" ? "Denunciado" : "Tentar de novo"}</>}
    </button>
  );
}
