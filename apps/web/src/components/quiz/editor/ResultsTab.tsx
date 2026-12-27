import { newOutcome } from "@/lib/editable-quiz";
import PictureRights from "@/components/ui/PictureRights";
import PictureField from "./PictureField";
import { AddButton, changed, fieldId, Part, RemoveButton, without, type TabProps } from "./parts";

/** Who people can turn out to be, in a personality quiz. */
export default function ResultsTab({ draft, change, onUploading }: TabProps) {
  const { outcomes, questions } = draft;
  const links = questions.flatMap(({ options }) => options.map(({ outcome_key }) => outcome_key)).filter(Boolean);
  const leads = (key: string) => links.filter((link) => link === key).length;

  function remove(at: number) {
    const { key } = outcomes[at];
    change({
      outcomes: without(outcomes, at),
      // The options that led to it ask for a result again.
      questions: questions.map((question) => ({ ...question, options: question.options.map((option) => (option.outcome_key === key ? { ...option, outcome_key: undefined } : option)) })),
    });
  }

  return (
    <div className="mt-7">
      <h2 className="title text-[2.6rem]">Resultados</h2>
      {outcomes.length === 0 && (
        <div className="mt-2 text-lg text-[var(--color-text-secondary)]">
          <p>Nenhum resultado ainda</p>
          <p>Crie pelo menos 2. Depois você escolhe a qual deles cada opção leva.</p>
        </div>
      )}

      {outcomes.length > 0 && <PictureRights />}

      <ol className="mt-9 space-y-10 empty:hidden">
        {outcomes.map((outcome, i) => (
          <Part key={outcome.key} name={`Resultado ${i + 1}`}>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
              <PictureField className="picture-round" label={`imagem do resultado ${i + 1}`} url={outcome.image_url} onUploading={onUploading} onChange={(image_url) => change((now) => ({ outcomes: now.outcomes.map((one) => (one.key === outcome.key ? { ...one, image_url } : one)) }))}>Imagem</PictureField>
              <div className="min-w-0">
                <div className="flex items-start gap-2">
                  <input
                    id={fieldId("content", "outcomes", i, "title")}
                    type="text"
                    required
                    aria-label={`Título do resultado ${i + 1}`}
                    value={outcome.title}
                    onChange={(e) => change({ outcomes: changed(outcomes, i, { title: e.target.value }) })}
                    className="input-title title"
                    placeholder="Título do resultado"
                  />
                  <RemoveButton label={`Remover resultado ${i + 1}`} onClick={() => remove(i)} />
                </div>
                <textarea
                  id={fieldId("content", "outcomes", i, "description")}
                  required
                  rows={4}
                  aria-label={`Descrição do resultado ${i + 1}`}
                  value={outcome.description}
                  onChange={(e) => change({ outcomes: changed(outcomes, i, { description: e.target.value }) })}
                  className="input mt-3"
                  placeholder="Descrição do resultado..."
                />
                {/* A result that no answer leads to would never come out, and nothing else says so. */}
                {links.length > 0 && (leads(outcome.key) > 0
                  ? <p className="mt-2 text-[var(--color-text-muted)]">{leads(outcome.key)} {leads(outcome.key) === 1 ? "opção leva" : "opções levam"} a este resultado.</p>
                  : <p className="mt-2 font-semibold text-[var(--color-earned)]">Nenhuma opção leva a este resultado, então ele nunca vai sair.</p>)}
              </div>
            </div>
          </Part>
        ))}
      </ol>

      <AddButton id={fieldId("content", "outcomes")} onClick={() => change({ outcomes: [...outcomes, newOutcome()] })}>Adicionar resultado</AddButton>
    </div>
  );
}
