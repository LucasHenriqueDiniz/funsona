import { useEffect, useRef, useState } from "react";
import type { FormSubmitEvent } from "@/components/ui/Form";
import { MAX_COMMENT } from "./use-comments";
import { say } from "@/lib/say";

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
      <textarea ref={field} className="input" rows={2} maxLength={MAX_COMMENT} aria-label={say("Resposta para {0}", to)} placeholder={say("Responder a {0}…", to)} value={content} onChange={(event) => setContent(event.target.value)} />
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="act" onClick={onCancel}>{say("Cancelar")}</button>
        <button type="submit" className="btn btn-play min-h-11" disabled={submitting || !content.trim()}>{submitting ? say("Enviando…") : say("Responder")}</button>
      </div>
    </form>
  );
}
