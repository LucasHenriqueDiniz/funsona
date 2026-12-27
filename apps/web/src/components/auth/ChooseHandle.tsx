import { useState } from "react";
import { HANDLE } from "@funsona/shared";
import { Field, FormError, SubmitButton, type FormSubmitEvent } from "@/components/ui/Form";
import { handleInput, saveHandle } from "@/lib/handle";
import { say, translate } from "@/lib/say";

/** The first time somebody comes from Google, who could not choose at the sign-up. */
export default function ChooseHandle({ next }: { next: string }) {
  const [handle, setHandle] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const problem = await saveHandle(handle);
    if (!problem) {
      window.location.assign(next);
      return;
    }
    setError(problem);
    setSaving(false);
  }

  return (
    <form onSubmit={save} className="auth-form">
      <Field id="welcome-handle" label={say("Nome de usuário")} hint={translate(HANDLE.rules)} value={handle} onChange={(e) => setHandle(e.target.value)} placeholder={say("ex: maria_quiz")} {...handleInput()} />
      <FormError>{error}</FormError>
      <SubmitButton busy={saving} busyLabel={say("Salvando...")}>{say("Salvar e continuar")}</SubmitButton>
      <a href={next} className="btn btn-quiet">{say("Agora não")}</a>
    </form>
  );
}
