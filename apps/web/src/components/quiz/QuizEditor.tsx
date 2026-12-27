import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CreateQuizSchema, typeByTitle, type CreateQuiz, type QuizProblem, type QuizType } from "@funsona/shared";
import { FormError, type FormSubmitEvent } from "@/components/ui/Form";
import { apiFetch } from "@/lib/auth-fetch";
import { asType, draftOf, emptyDraft, isWritten, keepQuizDraft, quizToSave, readQuizDrafts, type Draft, type KeptDraft, type SavedQuiz } from "@/lib/editable-quiz";
import { goToFriends } from "@/lib/friends";
import { SCENES } from "@/lib/scenes";
import BasicTab from "./editor/BasicTab";
import ItemsTab from "./editor/ItemsTab";
import LookTab from "./editor/LookTab";
import PicturesTab from "./editor/PicturesTab";
import QuestionsTab from "./editor/QuestionsTab";
import Rehearsal from "./editor/Rehearsal";
import ResultsTab from "./editor/ResultsTab";
import TypePicker from "./editor/TypePicker";
import { fieldId } from "./editor/parts";
import type { QuizPayload } from "./play/quiz-content";
import "@/styles/editor.css";
import { say, translate } from "@/lib/say";

/** How many missing things the page lists at once. */
const PROBLEMS_SHOWN = 5;
/** How long after the last key the draft is kept. */
const KEEP_MS = 700;

type Tab = "basic" | "results" | "content" | "look";

interface QuizEditorProps {
  /** The quiz to edit. Without it, the editor creates one. */
  quiz?: SavedQuiz;
  /** Saving takes the quiz out of the listings until an admin reads it again. */
  leavesListings?: boolean;
  /** The type of the new quiz, when the address already says it. Without it, the editor asks. */
  start?: QuizType | null;
  /** Whether the author may publish with a look of their own, and whether anybody can buy it today. */
  premium: { has: boolean; onSale: boolean };
  /** Whether the quizzes for friends are open. An edit does not offer them: such a quiz has another address. */
  friends?: boolean;
}

export default function QuizEditor({ quiz, leavesListings = false, start = null, premium, friends = false }: QuizEditorProps) {
  const [opened] = useState(() => (quiz ? draftOf(quiz) : { draft: emptyDraft(start ?? "PERSONALITY"), contentLocked: false }));
  const { contentLocked } = opened;
  const [draft, setDraft] = useState<Draft>(opened.draft);
  const [picking, setPicking] = useState<"first" | "change" | null>(quiz || start ? null : "first");
  const [uploads, setUploads] = useState(0);
  const uploading = uploads > 0;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("basic");
  const [testing, setTesting] = useState(false);
  // The author said that it is not what the title makes it look like.
  const [keepsType, setKeepsType] = useState(false);
  // From the first press of "Publicar" on, the page lists what is missing and the list shrinks as it is filled in.
  const [triedToPublish, setTriedToPublish] = useState(false);
  const problemsRef = useRef<HTMLDivElement>(null);

  const change = (part: Partial<Draft> | ((now: Draft) => Partial<Draft>)) => setDraft((now) => ({ ...now, ...(typeof part === "function" ? part(now) : part) }));
  const onUploading = (busy: boolean) => setUploads((n) => n + (busy ? 1 : -1));

  // ── The drafts in this browser ──
  const [kept, setKept] = useState<KeptDraft[]>([]);
  const draftId = useRef(crypto.randomUUID() as string);
  const [keeping, setKeeping] = useState<"no" | "yes">("no");
  const published = useRef(false);
  useEffect(() => {
    if (quiz) return;
    const drafts = readQuizDrafts();
    // A page that was loaded again goes on from where it was.
    const last = drafts.find(({ draft }) => draft.type === start);
    if (last) {
      draftId.current = last.id;
      setDraft(last.draft);
    } else setKept(drafts);
  }, [quiz, start]);
  useEffect(() => {
    if (quiz || picking === "first" || !isWritten(draft)) return;
    const timer = setTimeout(() => {
      if (!published.current && keepQuizDraft(draftId.current, draft)) setKeeping("yes");
    }, KEEP_MS);
    return () => clearTimeout(timer);
  }, [draft, quiz, picking]);

  function write(next: Draft) {
    setDraft(next);
    if (!quiz) window.history.replaceState(null, "", `?tipo=${next.type.toLowerCase()}`);
  }
  function open(next: Draft, id: string = draftId.current) {
    draftId.current = id;
    write(next);
    setPicking(null);
    setActiveTab("basic");
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // ── What goes to the API ──
  const quizData = quizToSave(draft, quiz);
  // An edit sends only what changed, so a quiz from before a rule or a field keeps what this page does not show.
  const [original] = useState(quizData);
  const changes = Object.fromEntries(
    Object.entries(quizData).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(original[field as keyof CreateQuiz]))
  );
  const issues: QuizProblem[] = CreateQuizSchema.safeParse(quizData).error?.issues ?? [];
  const ofContent = ({ path }: QuizProblem) => path[0] === "content";
  const invalid: QuizProblem[] = [
    ...issues.filter((issue) => !ofContent(issue)),
    ...(!quiz && draft.othersWork === null ? [{ path: ["others_work"], message: say("Responda se o quiz é sobre uma obra ou marca que não é sua.") }] : []),
    ...issues.filter(ofContent),
    ...(draft.theme && !premium.has ? [{ path: ["settings", "theme"], message: say("Este visual é do Premium. Volte ao padrão ou assine.") }] : []),
  ];
  const missing = invalid.filter(({ path }) => !quiz || path[0] in changes);
  // A quiz from before these rules opens with what to fix in it. That does not stop who only changes the rest.
  const [openedBroken] = useState(quiz !== undefined && !contentLocked && invalid.some(({ path }) => path[0] === "content"));
  // Trying the quiz needs its questions, and not its title.
  const [triedToTest, setTriedToTest] = useState(false);
  const unplayable = invalid.filter(({ path }) => path[0] === "content");
  const problems = invalid.filter(
    (problem) => ((openedBroken || triedToTest) && problem.path[0] === "content") || (triedToPublish && missing.includes(problem))
  );

  function goToField(path: (string | number)[]) {
    const tab: Tab = path[0] === "settings" ? "look" : path[1] === "outcomes" ? "results" : path[0] === "content" ? "content" : "basic";
    flushSync(() => setActiveTab(tab));
    const field = document.getElementById(fieldId(...path));
    field?.scrollIntoView({ block: "center", behavior: "instant" });
    field?.focus({ preventScroll: true });
  }

  function showProblems(tell: () => void) {
    flushSync(tell);
    window.scrollTo({ top: 0 });
    problemsRef.current?.focus({ preventScroll: true });
  }

  function test() {
    if (unplayable.length > 0 && !contentLocked) return showProblems(() => setTriedToTest(true));
    setTesting(true);
  }

  async function handleSubmit(e: FormSubmitEvent) {
    e.preventDefault();
    setError("");
    if (missing.length > 0) return showProblems(() => setTriedToPublish(true));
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
      setError(res.unauthenticated ? say("Sua sessão expirou. Entre novamente.") : res.error || (quiz ? say("Erro ao salvar o quiz") : say("Erro ao criar quiz")));
      setLoading(false);
      // The button is fixed at the bottom of the screen and the message is at the top of the form.
      window.scrollTo({ top: 0 });
      return;
    }
    if (!quiz) {
      published.current = true;
      keepQuizDraft(draftId.current, null);
    }
    window.location.href = `/quiz/${res.data.slug}`;
  }

  const toFriends = () => goToFriends({ title: draft.title, content: quizData.content });

  if (picking) {
    return (
      <TypePicker
        current={picking === "change" ? draft.type : undefined}
        kept={picking === "first" ? kept : []}
        onFriends={friends ? toFriends : undefined}
        onPick={(type) => open(picking === "change" ? asType(draft, type) : emptyDraft(type))}
        onResume={({ id, draft }) => open(draft, id)}
        onDiscard={({ id }) => {
          keepQuizDraft(id, null);
          setKept(kept.filter((one) => one.id !== id));
        }}
        onBack={picking === "change" ? () => setPicking(null) : undefined}
      />
    );
  }

  const { type } = draft;
  const content = (contentLocked ? quiz!.content : quizData.content) as QuizPayload["content"];
  const count = { TRIVIA: draft.questions.length, PERSONALITY: draft.questions.length, DUEL: draft.duels.length, GUESS: draft.pictures.length, TIER: draft.items.length }[type];
  const tabs: { id: Tab; label: string; count: number | null }[] = [
    { id: "basic" as const, label: say("Básico"), count: null },
    // Before the questions, because each option leads to one of them.
    ...(type === "PERSONALITY" && !contentLocked ? [{ id: "results" as const, label: say("Resultados"), count: draft.outcomes.length }] : []),
    ...(contentLocked ? [] : [{ id: "content" as const, label: { TRIVIA: say("Perguntas"), PERSONALITY: say("Perguntas"), DUEL: say("Perguntas"), GUESS: say("Imagens"), TIER: say("Itens") }[type], count }]),
    ...(premium.has || premium.onSale || draft.theme ? [{ id: "look" as const, label: say("Visual"), count: null }] : []),
  ];
  const tab = { draft, change, onUploading };
  const better = contentLocked || keepsType || (type !== "TRIVIA" && type !== "PERSONALITY") ? null : typeByTitle(draft.title, friends);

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
          <div ref={problemsRef} tabIndex={-1} role="group" aria-labelledby="quiz-problems-title" className="note note-warn !block">
            <p id="quiz-problems-title" className="font-bold">
              {triedToTest && !triedToPublish ? say("Antes de testar:") : missing.length === 0 ? say("Este quiz precisa de correção:") : quiz ? say("Antes de salvar:") : say("Antes de publicar:")}
            </p>
            <ul>
              {problems.slice(0, PROBLEMS_SHOWN).map((problem) => (
                <li key={problem.message}>
                  <button type="button" onClick={() => goToField(problem.path)} className="min-h-11 text-left underline underline-offset-4">{translate(problem.message)}</button>
                </li>
              ))}
            </ul>
            {problems.length > PROBLEMS_SHOWN && <p>{say("E mais {0} depois destes.", problems.length - PROBLEMS_SHOWN)}</p>}
          </div>
        )}

        {leavesListings && (
          <p className="note note-warn">
            {say("Este quiz aparece nas listas do site. Quando você salvar uma mudança, ele sai das listas até a gente ler de novo. O link continua funcionando.")}
          </p>
        )}
        {contentLocked && (
          <p className="note">
            {say("As perguntas e os resultados deste quiz são de um formato antigo, que esta página ainda não sabe mudar. O resto você pode editar.")}
          </p>
        )}
      </div>

      <div className="tabs no-bar sticky top-20 z-20 shadow-[0_0.5rem_1.5rem_var(--page)]">
        {tabs.map(({ id, label, count }) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)} aria-current={activeTab === id ? "true" : undefined}>
            {label}
            {count !== null && <span className="opacity-75">{count}</span>}
          </button>
        ))}
      </div>

      {activeTab === "basic" && <BasicTab {...tab} published={quiz !== undefined} uploading={uploading} content={content} onChangeType={contentLocked ? null : () => setPicking("change")} suggestion={better && { type: better, accept: () => (better === "FRIENDS" ? toFriends() : write(asType(draft, better))), ignore: () => setKeepsType(true) }} />}
      {activeTab === "results" && type === "PERSONALITY" && <ResultsTab {...tab} />}
      {activeTab === "content" && (
        type === "GUESS" ? <PicturesTab {...tab} />
          : type === "TIER" ? <ItemsTab {...tab} />
            : <QuestionsTab {...tab} toResults={() => setActiveTab("results")} />
      )}
      {activeTab === "look" && <LookTab {...tab} premium={premium.has} />}

      <div className="editor-bar">
        {keeping === "yes" && !quiz && <p role="status" className="editor-kept">{say("Rascunho guardado neste aparelho")}</p>}
        <button type="button" onClick={test} disabled={uploading} className="btn btn-quiet h-14 px-6 text-xl">{say("Testar")}</button>
        <button type="submit" disabled={loading || uploading} className="btn btn-play h-14 px-8 text-xl max-sm:flex-1">
          {loading ? (
            <><span className="spin" aria-hidden="true" />{quiz ? say("Salvando...") : say("Publicando...")}</>
          ) : uploading ? (
            say("Enviando a imagem...")
          ) : quiz ? (
            say("Salvar mudanças")
          ) : (
            say("Publicar Quiz")
          )}
        </button>
      </div>

      {testing && (
        <Rehearsal
          onLeave={() => setTesting(false)}
          quiz={{ id: "", slug: quiz?.slug ?? "", title: draft.title.trim() || say("Seu quiz"), description: draft.description, cover_url: draft.coverUrl || SCENES.table, type, content, settings: { theme: draft.theme } }}
        />
      )}
    </form>
  );
}
