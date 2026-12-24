import { useEffect, useRef, useState } from "react";
import type { FormSubmitEvent } from "@/components/ui/Form";
import { MAX_COMMENT } from "./use-comments";

/** Where an answer is written, under the comment it answers. */
export default function ReplyBox({ to, submitting, onSend, onCancel }: { to: string; submitting: boolean; onSend: (content: string) => Promise<boolean>; onCancel: () => void }) {
  const [content, setContent] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => field.current?.focus(), []);

  async function submit(event: FormSubmitEvent) {
    event.preventDefault();
    if (content.trim()) await onSend(content);
  }

  return (
    <form onSubmit={submit} className="reply" onKeyDown={(event) => event.key === "Escape" && onCancel()}>
      <textarea ref={field} className="input" rows={2} maxLength={MAX_COMMENT} aria-label={`Resposta para ${to}`} placeholder={`Responder a ${to}…`} value={content} onChange={(event) => setContent(event.target.value)} />
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="act" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="btn btn-play min-h-11" disabled={submitting || !content.trim()}>{submitting ? "Enviando…" : "Responder"}</button>
      </div>
    </form>
  );
}
