import { newQuestion } from "@/lib/editable-quiz";
import PictureRights from "@/components/ui/PictureRights";
import PictureField from "./PictureField";
import { AddButton, changed, changedById, fieldId, MoveButtons, Part, RemoveButton, swapped, without, type TabProps } from "./parts";

/** The pairs of "this or that". */
export default function DuelsTab({ draft, change, onUploading }: TabProps) {
  const { duels } = draft;
  return (
    <div className="mt-7">
      <h2 className="title text-[2.6rem]">Duelos</h2>
      <p className="mt-1 text-lg text-[var(--color-text-secondary)]">Dois lados por duelo. Com imagem nos dois, fica bem melhor.</p>
      <PictureRights />

      <ol className="mt-9 space-y-10">
        {duels.map((duel, i) => (
          <Part key={duel.id} name={`Duelo ${i + 1}`}>
            <div className="flex items-start gap-2">
              <input
                type="text"
                aria-label={`Pergunta do duelo ${i + 1} (opcional)`}
                value={duel.text}
                onChange={(e) => change({ duels: changed(duels, i, { text: e.target.value }) })}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-[var(--color-text-muted)]"
                placeholder="Pergunta (opcional). Ex.: Nas férias"
                maxLength={120}
              />
              {duels.length > 1 && <RemoveButton label={`Remover duelo ${i + 1}`} onClick={() => change({ duels: without(duels, i) })} />}
            </div>
            <div className="duel-fields">
              {duel.options.slice(0, 2).map((side, s) => {
                const set = (part: Partial<typeof side>) => change({ duels: changed(duels, i, { options: changed(duel.options, s, part) }) });
                return (
                  <div key={side.id}>
                    <PictureField className="picture-side" label={`imagem do ${s === 0 ? "primeiro" : "segundo"} lado`} url={side.image_url} onUploading={onUploading} onChange={(image_url) => change((now) => ({ duels: now.duels.map((one) => (one.id === duel.id ? { ...one, options: changedById(one.options, side.id, { image_url }) } : one)) }))}>Imagem</PictureField>
                    <input
                      id={fieldId("content", "questions", i, "options", s, "text")}
                      type="text"
                      required
                      maxLength={60}
                      aria-label={`Duelo ${i + 1}, ${s === 0 ? "primeiro" : "segundo"} lado`}
                      value={side.text}
                      onChange={(e) => set({ text: e.target.value })}
                      className="input-title title !text-[clamp(1.6rem,5vw,2.3rem)]"
                      placeholder={s === 0 ? "Isso" : "Aquilo"}
                    />
                  </div>
                );
              })}
              <span className="duel-fields-or title" aria-hidden="true">ou</span>
            </div>
            <div className="-mx-3 mt-1 flex justify-end">
              <MoveButtons what={`o duelo ${i + 1}`} at={i} count={duels.length} onMove={(by) => change({ duels: swapped(duels, i, by) })} />
            </div>
          </Part>
        ))}
      </ol>

      <AddButton id={fieldId("content", "questions")} onClick={() => change({ duels: [...duels, newQuestion()] })}>Adicionar duelo</AddButton>
    </div>
  );
}
