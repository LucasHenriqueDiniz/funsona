import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CreateQuizSchema, type QuizType, type CreateQuiz } from "@funsona/shared";
import { Field, FormError, TextField, type FormSubmitEvent } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import ImageUpload from "@/components/ui/ImageUpload";
import { apiFetch } from "@/lib/auth-fetch";
import { editableContent, type Outcome, type Question, type SavedQuiz } from "@/lib/editable-quiz";
import { SCENES } from "@/lib/scenes";
import type { QuizPayload } from "./play/quiz-content";
import Poster from "./Poster";

/** How many missing things the page lists at once. */
const PROBLEMS_SHOWN = 5;

const TYPES: { value: QuizType; name: string; text: string }[] = [
  { value: "TRIVIA", name: "Trivia", text: "respostas certas/erradas" },
  { value: "PERSONALITY", name: "Personalidade", text: "resultados por perfil" },
];

/** The id of the field that a schema path points to, such as content.questions.0.text. */
const fieldId = (...path: (string | number)[]) => path.join("-");

interface QuizEditorProps {
  /** The quiz to edit. Without it, the editor creates one. */
  quiz?: SavedQuiz;
  /** Saving takes the quiz out of the listings until an admin reads it again. */
  leavesListings?: boolean;
}

export default function QuizEditor({ quiz, leavesListings = false }: QuizEditorProps) {
  const [saved] = useState(() => (quiz ? editableContent(quiz.type, quiz.content) : null));
  const contentLocked = quiz !== undefined && saved === null;
  const [title, setTitle] = useState(quiz?.title ?? "");
  const [description, setDescription] = useState(quiz?.description ?? "");
  const [introContext, setIntroContext] = useState(quiz?.intro_content?.context ?? "");
  const [coverUrl, setCoverUrl] = useState(quiz?.cover_url ?? "");
  const [uploading, setUploading] = useState(false);
  const [quizType, setQuizType] = useState<QuizType>(quiz?.type ?? "TRIVIA");
  const [questions, setQuestions] = useState<Question[]>(saved?.questions ?? [
    { id: crypto.randomUUID(), text: "", options: [{ id: crypto.randomUUID(), text: "" }, { id: crypto.randomUUID(), text: "" }] },
  ]);
  const [outcomes, setOutcomes] = useState<Outcome[]>(saved?.outcomes ?? []);
  const [tags, setTags] = useState(quiz?.tags.join(", ") ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"basic" | "questions" | "results">("basic");
  // From the first press of "Publicar" on, the page lists what is missing and the list shrinks as it is filled in.
  const [triedToPublish, setTriedToPublish] = useState(false);
  const problemsRef = useRef<HTMLDivElement>(null);

  function addQuestion() {
    setQuestions((prev) => [...prev, { id: crypto.randomUUID(), text: "", options: [{ id: crypto.randomUUID(), text: "" }, { id: crypto.randomUUID(), text: "" }] }]);
  }

  function updateQuestion(index: number, text: string) {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, text } : q)));
  }

  function addOption(qIndex: number) {
    setQuestions((prev) => prev.map((q, i) => i === qIndex ? { ...q, options: [...q.options, { id: crypto.randomUUID(), text: "" }] } : q));
  }

  function updateOption(qIndex: number, oIndex: number, text: string) {
    setQuestions((prev) => prev.map((q, qi) => qi === qIndex ? { ...q, options: q.options.map((o, oi) => oi === oIndex ? { ...o, text } : o) } : q));
  }

  function setCorrectOption(qIndex: number, oIndex: number) {
    if (quizType !== "TRIVIA") return;
    setQuestions((prev) => prev.map((q, qi) => qi === qIndex ? { ...q, options: q.options.map((o, oi) => ({ ...o, is_correct: oi === oIndex })) } : q));
  }

  function removeQuestion(index: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== index));
  }

  function removeOption(qIndex: number, oIndex: number) {
    setQuestions((prev) => prev.map((q, qi) => qi === qIndex ? { ...q, options: q.options.filter((_, oi) => oi !== oIndex) } : q));
  }

  function addOutcome() {
    setOutcomes((prev) => [...prev, { key: crypto.randomUUID(), title: "", description: "" }]);
  }

  function updateOutcome(index: number, field: keyof Outcome, value: string) {
    setOutcomes((prev) => prev.map((o, i) => (i === index ? { ...o, [field]: value } : o)));
  }

  function removeOutcome(index: number) {
    const { key } = outcomes[index];
    setOutcomes((prev) => prev.filter((_, i) => i !== index));
    // The options that led to it ask for a result again.
    setQuestions((prev) => prev.map((q) => ({ ...q, options: q.options.map((o) => o.outcome_key === key ? { ...o, outcome_key: undefined } : o) })));
  }

  // An option holds the key of its result, not the title, so renaming a result keeps the link.
  function setOptionOutcome(qIndex: number, oIndex: number, key: string) {
    setQuestions((prev) => prev.map((q, qi) => qi === qIndex ? { ...q, options: q.options.map((o, oi) => oi === oIndex ? { ...o, outcome_key: key || undefined } : o) } : q));
  }

  const intro = { ...quiz?.intro_content, context: introContext.trim() || undefined };
  const quizData: CreateQuiz = {
    title,
    description: description || null,
    intro_content: Object.values(intro).some(Boolean) ? intro : null,
    cover_url: coverUrl || null,
    type: quizType,
    status: "PUBLISHED",
    content: {
      questions: questions.map((q) => ({
        ...q,
        image_url: q.image_url || null,
        options: q.options.map((o) => ({
          ...o,
          image_url: o.image_url || null,
          is_correct: quizType === "TRIVIA" ? o.is_correct || false : undefined,
          outcome_key: quizType === "PERSONALITY" ? o.outcome_key : undefined,
          points: quizType === "TRIVIA" ? (o.is_correct ? 1 : 0) : undefined,
        })),
      })),
      outcomes: quizType === "PERSONALITY" ? outcomes : undefined,
    },
    settings: { show_correct_answers: true, randomize_questions: false },
    language: "pt",
    tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
  };

  // An edit sends only what changed, so a quiz from before a rule or a field keeps what this page does not show.
  const [original] = useState(quizData);
  const changes = Object.fromEntries(
    Object.entries(quizData).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(original[field as keyof CreateQuiz]))
  );
  const invalid = CreateQuizSchema.safeParse(quizData).error?.issues ?? [];
  const missing = invalid.filter(({ path }) => !quiz || path[0] in changes);
  // A quiz from before these rules opens with what to fix in it. That does not stop who only changes the rest.
  const [openedBroken] = useState(quiz !== undefined && !contentLocked && invalid.some(({ path }) => path[0] === "content"));
  const problems = invalid.filter(
    (problem) => (openedBroken && problem.path[0] === "content") || (triedToPublish && missing.includes(problem))
  );

  function goToField(path: (string | number)[]) {
    const tab = path[1] === "outcomes" ? "results" : path[1] === "questions" ? "questions" : "basic";
    flushSync(() => setActiveTab(tab));
    const field = document.getElementById(fieldId(...path));
    field?.scrollIntoView({ block: "center", behavior: "instant" });
    field?.focus({ preventScroll: true });
  }

  async function handleSubmit(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    if (missing.length > 0) {
      flushSync(() => setTriedToPublish(true));
      window.scrollTo({ top: 0 });
      problemsRef.current?.focus({ preventScroll: true });
      return;
    }
    if (quiz && Object.keys(changes).length === 0) {
      window.location.href = `/quiz/${quiz.slug}`;
      return;
    }
    setLoading(true);

    const res = await apiFetch<{ slug: string }>(quiz ? `/quizzes/${quiz.id}` : "/quizzes", {
      method: quiz ? "PATCH" : "POST",
      auth: "required",
      body: JSON.stringify(quiz ? changes : quizData),
    });
    if (!res.data) {
      setError(res.unauthenticated ? "Sua sessão expirou. Entre novamente." : res.error || (quiz ? "Erro ao salvar o quiz" : "Erro ao criar quiz"));
      setLoading(false);
      // The button is fixed at the bottom of the screen and the message is at the top of the form.
      window.scrollTo({ top: 0 });
      return;
    }
    window.location.href = `/quiz/${res.data.slug}`;
  }

  const tabs = [
    { id: "basic" as const, label: "Básico", count: null },
    // Before the questions, because each option leads to one of them.
    { id: "results" as const, label: "Resultados", count: outcomes.length },
    { id: "questions" as const, label: "Perguntas", count: questions.length },
  ].filter((tab) => tab.id === "basic" || (!contentLocked && (tab.id !== "results" || quizType === "PERSONALITY")));

  return (
    // noValidate: the browser only checks the fields of the open tab. The list below covers all of them.
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        // Enter in a text field would publish a quiz that is still being written.
        if (e.key === "Enter" && (e.target instanceof HTMLInputElement || (e.target as HTMLElement).hasAttribute("data-line"))) e.preventDefault();
      }}
      noValidate
      className="pb-28"
    >
      <div className="space-y-4 pb-6 empty:hidden">
        <FormError>{error}</FormError>

        {problems.length > 0 && (
          <div ref={problemsRef} tabIndex={-1} role="group" aria-labelledby="quiz-problems-title" className="note note-warn !block outline-none">
            <p id="quiz-problems-title" className="font-bold">
              {missing.length === 0 ? "Este quiz precisa de correção:" : quiz ? "Antes de salvar:" : "Antes de publicar:"}
            </p>
            <ul>
              {problems.slice(0, PROBLEMS_SHOWN).map((problem) => (
                <li key={problem.message}>
                  <button type="button" onClick={() => goToField(problem.path)} className="min-h-11 text-left underline underline-offset-4">{problem.message}</button>
                </li>
              ))}
            </ul>
            {problems.length > PROBLEMS_SHOWN && <p>E mais {problems.length - PROBLEMS_SHOWN} depois destes.</p>}
          </div>
        )}

        {leavesListings && (
          <p className="note note-warn">
            Este quiz aparece nas listas do site. Quando você salvar uma mudança, ele sai das listas até a gente ler de novo. O link continua
            funcionando.
          </p>
        )}
        {contentLocked && (
          <p className="note">
            As perguntas e os resultados deste quiz são de um formato antigo, que esta página ainda não sabe mudar. O resto você pode editar.
          </p>
        )}
      </div>

      <div className="tabs no-bar sticky top-20 z-20 shadow-[0_0.5rem_1.5rem_var(--page)]">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} aria-current={activeTab === tab.id ? "true" : undefined}>
            {tab.label}
            {tab.count !== null && <span className="opacity-75">{tab.count}</span>}
          </button>
        ))}
      </div>

      {activeTab === "basic" && (
        <div className="mt-7 grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="space-y-6">
            <h2 className="title text-[2.6rem]">Informações do Quiz</h2>

            <Field id={fieldId("title")} label="Título *" type="text" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Quem você seria em Game of Thrones?" />

            <fieldset disabled={contentLocked}>
              <legend className="mb-1.5 font-bold">Tipo de Quiz</legend>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {TYPES.map((type) => (
                  <label key={type.value} className="pick">
                    <input type="radio" name="quiz-type" value={type.value} checked={quizType === type.value} onChange={() => setQuizType(type.value)} className="sr-only" />
                    <span className="title text-[1.9rem]">{type.name}</span>
                    <span>{type.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <TextField label="Descrição" maxLength={1000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descreva seu quiz em poucas palavras..." />

            <TextField
              label="Contexto do quiz"
              aside="(recomendado)"
              hint={`${introContext.trim() ? introContext.trim().split(/\s+/).length : 0} palavras. Quizzes com mais contexto original tendem a ser descobertos com mais facilidade.`}
              maxLength={2000}
              rows={5}
              value={introContext}
              onChange={(e) => setIntroContext(e.target.value)}
              placeholder="Conte o que inspirou este quiz, o que ele revela, ou por que vale a pena jogar. Esse texto aparece na página do quiz e ajuda as pessoas a entenderem do que se trata antes de jogar."
            />

            <ImageUpload label="Imagem de capa" onUpload={setCoverUrl} onUploading={setUploading} disabled={uploading} currentUrl={coverUrl} />

            <Field label="Tags" type="text" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="tv, series, got (separadas por vírgula)" />

            <p className="text-[var(--color-text-muted)]">
              Se seu quiz mencionar marcas, produtos ou pessoas reais, lembre-se: o FunSona não tem afiliação com essas marcas. Evite alegar endosso ou parceria oficial.
            </p>
          </div>

          {/* The poster people will see in the lists, as it is being written. */}
          <div className="hidden lg:block" aria-hidden="true" inert>
            <div className="sticky top-40">
              <Poster
                quiz={{ id: "", slug: "", title: title.trim() || "Seu quiz", description, cover_url: coverUrl || SCENES.table, type: quizType, content: (contentLocked ? quiz.content : quizData.content) as QuizPayload["content"] }}
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === "questions" && (
        <div className="mt-7">
          <h2 className="title text-[2.6rem]">Perguntas</h2>
          {quizType === "TRIVIA" && <p className="mt-1 text-lg text-[var(--color-text-secondary)]">Toque na letra da resposta certa.</p>}

          {quizType === "PERSONALITY" && outcomes.length === 0 && (
            <div className="note mt-4 flex-wrap items-center justify-between">
              <p>Comece pelos resultados. Depois, escolha aqui a qual deles cada opção leva.</p>
              <button type="button" onClick={() => setActiveTab("results")} className="link min-h-11">Criar resultados</button>
            </div>
          )}

          <ol className="mt-9 space-y-10">
            {questions.map((question, qIndex) => (
              <li key={question.id} className="speech px-4 pb-4 pt-7 sm:px-7 sm:pb-6">
                <span className="speech-name">Pergunta {qIndex + 1}</span>
                <div className="flex items-start gap-2">
                  <textarea
                    id={fieldId("content", "questions", qIndex, "text")}
                    data-line
                    required
                    rows={1}
                    aria-label={`Pergunta ${qIndex + 1}`}
                    value={question.text}
                    onChange={(e) => updateQuestion(qIndex, e.target.value.replace(/\n/g, " "))}
                    className="input-title title"
                    placeholder="Digite a pergunta..."
                  />
                  {questions.length > 1 && (
                    <button type="button" onClick={() => removeQuestion(qIndex)} aria-label={`Remover pergunta ${qIndex + 1}`} title="Remover" className="act shrink-0 !px-3"><Icon name="trash" /></button>
                  )}
                </div>

                <p className="mb-2 mt-4 text-[var(--color-text-muted)]">Opções de resposta</p>
                <ul className="space-y-2.5">
                  {question.options.map((option, oIndex) => {
                    const letter = String.fromCharCode(65 + oIndex);
                    return (
                      <li key={option.id} className="slot" data-correct={quizType === "TRIVIA" && option.is_correct ? "" : undefined}>
                        {quizType === "TRIVIA" ? (
                          <button
                            id={fieldId("content", "questions", qIndex, "options", oIndex, "is_correct")}
                            type="button"
                            onClick={() => setCorrectOption(qIndex, oIndex)}
                            aria-pressed={Boolean(option.is_correct)}
                            aria-label={`Marcar a opção ${oIndex + 1} como correta`}
                            title="Marcar como correta"
                            className="slot-letter title"
                          >
                            {option.is_correct ? <Icon name="check" className="h-6 w-6" /> : letter}
                          </button>
                        ) : (
                          <span aria-hidden="true" className="slot-letter title">{letter}</span>
                        )}
                        <input
                          id={fieldId("content", "questions", qIndex, "options", oIndex, "text")}
                          type="text"
                          required
                          aria-label={`Pergunta ${qIndex + 1}, opção ${oIndex + 1}`}
                          value={option.text}
                          onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                          placeholder={`Opção ${oIndex + 1}`}
                        />
                        {question.options.length > 2 && (
                          <button type="button" onClick={() => removeOption(qIndex, oIndex)} aria-label={`Remover opção ${oIndex + 1}`} className="act !px-3"><Icon name="close" /></button>
                        )}
                        {quizType === "PERSONALITY" && outcomes.length > 0 && (
                          <label className="slot-leads">
                            <span>Leva ao resultado</span>
                            <select
                              id={fieldId("content", "questions", qIndex, "options", oIndex, "outcome_key")}
                              aria-label={`Opção ${oIndex + 1} leva ao resultado`}
                              value={option.outcome_key ?? ""}
                              onChange={(e) => setOptionOutcome(qIndex, oIndex, e.target.value)}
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
                <button type="button" onClick={() => addOption(qIndex)} className="act -ml-3 mt-2"><Icon name="plus" />Adicionar opção</button>
              </li>
            ))}
          </ol>

          <button type="button" onClick={addQuestion} className="btn btn-quiet mt-6 w-full"><Icon name="plus" />Adicionar pergunta</button>
        </div>
      )}

      {activeTab === "results" && quizType === "PERSONALITY" && (
        <div className="mt-7">
          <h2 className="title text-[2.6rem]">Resultados</h2>
          {outcomes.length === 0 && (
            <div className="mt-2 text-lg text-[var(--color-text-secondary)]">
              <p>Nenhum resultado ainda</p>
              <p>Crie pelo menos 2. Depois você escolhe a qual deles cada opção leva.</p>
            </div>
          )}

          <ol className="mt-9 space-y-10 empty:hidden">
            {outcomes.map((outcome, index) => (
              <li key={outcome.key} className="speech px-4 pb-5 pt-7 sm:px-7 sm:pb-7">
                <span className="speech-name">Resultado {index + 1}</span>
                <div className="flex items-start gap-2">
                  <input
                    id={fieldId("content", "outcomes", index, "title")}
                    type="text"
                    required
                    aria-label={`Título do resultado ${index + 1}`}
                    value={outcome.title}
                    onChange={(e) => updateOutcome(index, "title", e.target.value)}
                    className="input-title title"
                    placeholder="Título do resultado"
                  />
                  <button type="button" onClick={() => removeOutcome(index)} aria-label={`Remover resultado ${index + 1}`} title="Remover" className="act shrink-0 !px-3"><Icon name="trash" /></button>
                </div>
                <textarea
                  id={fieldId("content", "outcomes", index, "description")}
                  required
                  rows={4}
                  aria-label={`Descrição do resultado ${index + 1}`}
                  value={outcome.description}
                  onChange={(e) => updateOutcome(index, "description", e.target.value)}
                  className="input mt-3"
                  placeholder="Descrição do resultado..."
                />
              </li>
            ))}
          </ol>

          <button id={fieldId("content", "outcomes")} type="button" onClick={addOutcome} className="btn btn-quiet mt-6 w-full"><Icon name="plus" />Adicionar resultado</button>
        </div>
      )}

      <div className="editor-bar">
        <button type="submit" disabled={loading || uploading} className="btn btn-play h-14 px-8 text-xl max-sm:w-full">
          {loading ? (
            <><span className="spin" aria-hidden="true" />{quiz ? "Salvando..." : "Publicando..."}</>
          ) : uploading ? (
            "Enviando a imagem..."
          ) : quiz ? (
            "Salvar mudanças"
          ) : (
            "Publicar Quiz"
          )}
        </button>
      </div>
    </form>
  );
}
