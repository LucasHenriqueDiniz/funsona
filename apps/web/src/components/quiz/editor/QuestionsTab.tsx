import { MOST_CHOICES } from "@funsona/shared";
import Icon from "@/components/ui/Icon";
import { newOption, newQuestion, type Draft, type Option, type Question } from "@/lib/editable-quiz";
import PictureRights from "@/components/ui/PictureRights";
import PictureField from "./PictureField";
import { AddButton, changed, changedById, fieldId, MoveButtons, Part, RemoveButton, swapped, without, type TabProps } from "./parts";

/** The questions of a trivia, of a personality quiz or of a poll. */
export default function QuestionsTab({ draft, change, onUploading, toResults }: TabProps & { toResults: () => void }) {
  const { outcomes } = draft;
  const trivia = draft.type === "TRIVIA";
  const poll = draft.type === "DUEL";
  const list = poll ? "duels" : "questions";
  const questions = draft[list];
  const set = (next: Question[]): Partial<Draft> => ({ [list]: next });
  const setQuestion = (at: number, part: Partial<Question>) => change(set(changed(questions, at, part)));
  const setOption = (at: number, option: number, part: Partial<Option>) => setQuestion(at, { options: changed(questions[at].options, option, part) });

  return (
    <div className="mt-7">
      <h2 className="title text-[2.6rem]">Perguntas</h2>
      {trivia && <p className="mt-1 text-lg text-[var(--color-text-secondary)]">Toque na letra da resposta certa.</p>}
      {poll && <p className="mt-1 text-lg text-[var(--color-text-secondary)]">De 2 a {MOST_CHOICES} opções, sem certo nem errado. Com 2, elas dividem a tela.</p>}
      <PictureRights />

      {draft.type === "PERSONALITY" && outcomes.length === 0 && (
        <div className="note mt-4 flex-wrap items-center justify-between">
          <p>Comece pelos resultados. Depois, escolha aqui a qual deles cada opção leva.</p>
          <button type="button" onClick={toResults} className="link min-h-11">Criar resultados</button>
        </div>
      )}

      <ol className="mt-9 space-y-10">
        {questions.map((question, q) => (
          <Part key={question.id} name={`Pergunta ${q + 1}`}>
            <div className="flex items-start gap-3">
              {!poll && <PictureField className="picture-small mt-1" label={`imagem da pergunta ${q + 1}`} url={question.image_url} onUploading={onUploading} onChange={(image_url) => change((now) => set(changedById(now[list], question.id, { image_url })))} />}
              <textarea
                id={fieldId("content", "questions", q, "text")}
                data-line
                required={!poll || question.options.length > 2}
                rows={1}
                maxLength={poll ? 120 : undefined}
                aria-label={`Pergunta ${q + 1}`}
                value={question.text}
                onChange={(e) => setQuestion(q, { text: e.target.value.replace(/\n/g, " ") })}
                className="input-title title"
                placeholder={poll && question.options.length === 2 ? "Pergunta (opcional)" : "Digite a pergunta..."}
              />
              {questions.length > 1 && <RemoveButton label={`Remover pergunta ${q + 1}`} onClick={() => change(set(without(questions, q)))} />}
            </div>

            <p className="mb-2 mt-4 text-[var(--color-text-muted)]">Opções de resposta</p>
            <ul className="space-y-2.5">
              {question.options.map((option, o) => {
                const letter = String.fromCharCode(65 + o);
                return (
                  <li key={option.id} className="slot" data-correct={trivia && option.is_correct ? "" : undefined}>
                    {trivia ? (
                      <button
                        id={fieldId("content", "questions", q, "options", o, "is_correct")}
                        type="button"
                        onClick={() => setQuestion(q, { options: question.options.map((one, i) => ({ ...one, is_correct: i === o })) })}
                        aria-pressed={Boolean(option.is_correct)}
                        aria-label={`Marcar a opção ${o + 1} como correta`}
                        title="Marcar como correta"
                        className="slot-letter title"
                      >
                        {option.is_correct ? <Icon name="check" className="h-6 w-6" /> : letter}
                      </button>
                    ) : (
                      <span aria-hidden="true" className="slot-letter title">{letter}</span>
                    )}
                    <input
                      id={fieldId("content", "questions", q, "options", o, "text")}
                      type="text"
                      required
                      maxLength={poll ? 60 : undefined}
                      aria-label={`Pergunta ${q + 1}, opção ${o + 1}`}
                      value={option.text}
                      onChange={(e) => setOption(q, o, { text: e.target.value })}
                      placeholder={`Opção ${o + 1}`}
                    />
                    <span className="flex items-center">
                      <PictureField className="picture-tiny" label={`imagem da opção ${o + 1}`} url={option.image_url} onUploading={onUploading} onChange={(image_url) => change((now) => set(now[list].map((one) => (one.id === question.id ? { ...one, options: changedById(one.options, option.id, { image_url }) } : one))))} />
                      {question.options.length > 2 && (
                        <button type="button" onClick={() => setQuestion(q, { options: without(question.options, o) })} aria-label={`Remover opção ${o + 1}`} className="act !px-3"><Icon name="close" /></button>
                      )}
                    </span>
                    {draft.type === "PERSONALITY" && outcomes.length > 0 && (
                      <label className="slot-leads">
                        <span>Leva ao resultado</span>
                        <select
                          id={fieldId("content", "questions", q, "options", o, "outcome_key")}
                          aria-label={`Opção ${o + 1} leva ao resultado`}
                          value={option.outcome_key ?? ""}
                          // An option holds the key of its result, not the title, so renaming a result keeps the link.
                          onChange={(e) => setOption(q, o, { outcome_key: e.target.value || undefined })}
                          className="input"
                        >
                          <option value="">Escolha…</option>
                          {outcomes.map((outcome, index) => (
                            <option key={outcome.key} value={outcome.key}>{outcome.title.trim() || `Resultado ${index + 1} (sem título)`}</option>
                          ))}
                        </select>
                      </label>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="-mx-3 mt-2 flex justify-between">
              {!poll || question.options.length < MOST_CHOICES
                ? <button type="button" onClick={() => setQuestion(q, { options: [...question.options, newOption()] })} className="act"><Icon name="plus" />Adicionar opção{poll && <span className="font-medium text-[var(--color-text-secondary)]">{question.options.length} de {MOST_CHOICES}</span>}</button>
                : <span className="flex min-h-11 items-center px-3 text-[var(--color-text-secondary)]">{question.options.length} de {MOST_CHOICES} opções</span>}
              <MoveButtons what={`a pergunta ${q + 1}`} at={q} count={questions.length} onMove={(by) => change(set(swapped(questions, q, by)))} />
            </div>
          </Part>
        ))}
      </ol>

      <AddButton id={fieldId("content", "questions")} onClick={() => change(set([...questions, newQuestion()]))}>Adicionar pergunta</AddButton>
    </div>
  );
}
