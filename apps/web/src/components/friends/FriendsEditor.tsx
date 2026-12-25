import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FRIENDS, type FriendsQuestion } from "@funsona/shared";
import { Field, FormError } from "@/components/ui/Form";
import Icon from "@/components/ui/Icon";
import { apiFetch } from "@/lib/auth-fetch";
import { friendsDraft, keepFriendsDraft, type FriendsDraft } from "@/lib/friends";
import { DEFAULT_TITLE, readyQuestions } from "@/lib/friends-ready";
import "@/styles/friends.css";

const KEEP_MS = 700;
const LETTERS = "ABCDEF";
const newId = () => crypto.randomUUID();
const newQuestion = (): FriendsQuestion => ({ id: newId(), text: "", options: [{ id: newId(), text: "" }, { id: newId(), text: "" }], right: "" });

/** What is missing in a question that somebody answered or began to write. Null for one that can be used, or that stays out. */
function problemOf({ text, options, right }: FriendsQuestion): string | null {
  const written = options.filter((option) => option.text.trim());
  if (!text.trim()) return written.length > 0 || right ? "Escreva a pergunta." : null;
  if (written.length < 2) return "Escreva pelo menos 2 opções.";
  if (right && !written.some(({ id }) => id === right)) return "A resposta marcada está sem texto.";
  return null;
}
/** What goes to the site: only what the author answered, without the options left blank. */
const answered = (questions: FriendsQuestion[]) =>
  questions.filter(({ right }) => right).map((question) => ({ ...question, text: question.text.trim(), options: question.options.filter(({ text }) => text.trim()).map(({ id, text }) => ({ id, text: text.trim() })) }));

interface FriendsEditorProps {
  /** The quiz to change, and how many people played it. Without it, this makes a new one. */
  quiz?: FriendsDraft & { code: string; plays: number };
  /** Where a new one starts from: an older quiz of the author. */
  from?: FriendsDraft | null;
}

/** The author answers about themselves: one tap in each ready question, or questions of their own. */
export default function FriendsEditor({ quiz, from }: FriendsEditorProps) {
  const [title, setTitle] = useState((quiz ?? from)?.title ?? DEFAULT_TITLE);
  const [questions, setQuestions] = useState<FriendsQuestion[]>(() => quiz?.questions ?? [...(from?.questions ?? []), ...(from && from.questions.length >= FRIENDS.fewest ? [] : readyQuestions())]);
  /** The question that is open to be rewritten. */
  const [open, setOpen] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const clearing = useRef<HTMLDialogElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const published = useRef(false);

  // ── The draft in this browser ──
  const keeps = !quiz && !from;
  useEffect(() => {
    const kept = keeps ? friendsDraft() : null;
    if (!kept) return;
    setTitle(kept.title);
    setQuestions(kept.questions);
  }, [keeps]);
  const touched = useRef(false);
  useEffect(() => {
    if (!keeps || !touched.current) return;
    const timer = setTimeout(() => !published.current && keepFriendsDraft({ title, questions }), KEEP_MS);
    return () => clearTimeout(timer);
  }, [keeps, title, questions]);

  const change = (id: string, part: Partial<FriendsQuestion>) => {
    touched.current = true;
    setQuestions((now) => now.map((question) => (question.id === id ? { ...question, ...part } : question)));
  };
  const ready = answered(questions);
  const broken = questions.find((question) => problemOf(question));
  const missing = !title.trim()
    ? "Escreva um título."
    : broken
      ? `Pergunta ${questions.indexOf(broken) + 1}: ${problemOf(broken)!.toLowerCase()}`
      : ready.length < FRIENDS.fewest
        ? `Responda pelo menos ${FRIENDS.fewest} perguntas.`
        : ready.length > FRIENDS.most
          ? `São no máximo ${FRIENDS.most} perguntas.`
          : "";

  function edit(id: string) {
    flushSync(() => setOpen(id));
    document.getElementById(`pergunta-${id}`)?.focus();
  }
  function add() {
    touched.current = true;
    const question = newQuestion();
    flushSync(() => setQuestions((now) => [...now, question]));
    edit(question.id);
  }
  function remove(id: string) {
    touched.current = true;
    const at = questions.findIndex((question) => question.id === id);
    const next = questions[at + 1] ?? questions[at - 1];
    flushSync(() => {
      setQuestions((now) => now.filter((question) => question.id !== id));
      setOpen(null);
    });
    document.getElementById(next ? `mudar-${next.id}` : "nova-pergunta")?.focus();
  }

  async function publish(clear = false) {
    setError("");
    if (missing) {
      flushSync(() => {
        setTried(true);
        if (broken) setOpen(broken.id);
      });
      if (broken) return document.getElementById(`pergunta-${broken.id}`)?.focus();
      if (!title.trim()) return document.getElementById("titulo")?.focus();
      return;
    }
    setSending(true);
    const body = JSON.stringify({ title: title.trim(), questions: ready, ...(clear ? { clear } : {}) });
    const res = await apiFetch<{ code: string }>(quiz ? `/friends/${quiz.code}` : "/friends", { method: quiz ? "PATCH" : "POST", auth: "required", body });
    if (res.data) {
      published.current = true;
      if (keeps) keepFriendsDraft(null);
      window.location.href = `/amigos/${res.data.code}${quiz ? "" : "?novo"}`;
      return;
    }
    setSending(false);
    if (res.status === 409) return clearing.current?.showModal();
    flushSync(() => setError(res.unauthenticated ? "Sua sessão terminou. Entre de novo em outra aba e volte aqui para salvar." : res.status === 429 ? res.error! : "Não deu para salvar agora. Tente de novo."));
    top.current?.scrollIntoView({ block: "center" });
  }

  return (
    <form
      className="friends-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void publish();
      }}
      onKeyDown={(event) => {
        // Enter in a field would publish a quiz that is still being written.
        if (event.key === "Enter" && (event.target as HTMLElement).matches("input, textarea")) event.preventDefault();
      }}
    >
      <div ref={top}><FormError>{error}</FormError></div>
      <p className="text-lg leading-snug text-[var(--color-text-secondary)]">Toque na resposta verdadeira. Seus amigos vão tentar adivinhar. Pergunta sem resposta fica de fora.</p>
      <div className="mt-6"><Field id="titulo" label="Título" type="text" required maxLength={FRIENDS.title} value={title} onChange={(event) => { touched.current = true; setTitle(event.target.value); }} /></div>

      <ol className="friends-questions">
        {questions.map((question, n) => (open === question.id
          ? <OpenQuestion key={question.id} question={question} n={n} problem={tried ? problemOf(question) : null} onChange={(part) => change(question.id, part)} onRemove={() => remove(question.id)} onDone={() => { flushSync(() => setOpen(null)); document.getElementById(`mudar-${question.id}`)?.focus(); }} />
          : (
            <li key={question.id} className="friends-card">
              <div className="friends-card-head">
                <h2 id={`titulo-${question.id}`} className="title text-[1.9rem]">{question.text.trim() || "Pergunta sem texto"}</h2>
                <button id={`mudar-${question.id}`} type="button" onClick={() => edit(question.id)} className="act" aria-label={`Mudar a pergunta ${n + 1}`} title="Mudar a pergunta"><Icon name="edit" /></button>
              </div>
              <div className="friends-picks" role="group" aria-labelledby={`titulo-${question.id}`}>
                {question.options.filter(({ text }) => text.trim()).map((option) => (
                  <button key={option.id} type="button" aria-pressed={question.right === option.id} onClick={() => change(question.id, { right: question.right === option.id ? "" : option.id })} className="friends-pick">
                    <span>{option.text}</span><Icon name="check" />
                  </button>
                ))}
              </div>
            </li>
          )))}
      </ol>
      {questions.length < FRIENDS.most && <button id="nova-pergunta" type="button" onClick={add} className="btn btn-quiet mt-4 w-full"><Icon name="plus" />Escrever a minha pergunta</button>}
      <p className="note mt-5"><Icon name="lock" className="mt-0.5 h-5 w-5 flex-none" /><span>Não pergunte endereço, escola, telefone nem senha: quem tiver o link lê as perguntas.</span></p>

      <div className="friends-bar">
        <div>
          <p role="status">{(tried && missing) || (ready.length < FRIENDS.fewest ? `${ready.length} de ${FRIENDS.fewest} no mínimo` : `${ready.length} respondidas`)}</p>
          <button type="submit" disabled={sending} className="btn btn-play h-14 px-7 text-xl">{sending ? <><span className="spin" aria-hidden="true" />Salvando…</> : quiz ? "Salvar" : "Pegar o link"}</button>
        </div>
      </div>

      <dialog ref={clearing} className="sheet" aria-labelledby="mudar-tudo">
        <div className="p-6 sm:p-8">
          <h2 id="mudar-tudo" className="title text-[2.6rem]">Apagar as respostas?</h2>
          <p className="mb-6 mt-3 text-lg leading-snug text-[var(--color-text-secondary)]">
            {quiz?.plays === 1 ? "1 amigo já respondeu" : `${quiz?.plays ?? 0} amigos já responderam`} às perguntas de antes. Para mudar as perguntas, os nomes e as respostas são apagados. Não dá para desfazer.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" autoFocus onClick={() => clearing.current?.close()} className="btn btn-quiet">Voltar</button>
            <button type="button" onClick={() => { clearing.current?.close(); void publish(true); }} className="btn btn-bad">Mudar e apagar</button>
          </div>
        </div>
      </dialog>
    </form>
  );
}

interface OpenQuestionProps {
  question: FriendsQuestion;
  n: number;
  problem: string | null;
  onChange: (part: Partial<FriendsQuestion>) => void;
  onRemove: () => void;
  onDone: () => void;
}

function OpenQuestion({ question, n, problem, onChange, onRemove, onDone }: OpenQuestionProps) {
  const { id, text, options, right } = question;
  return (
    <li className="friends-card">
      <Field id={`pergunta-${id}`} label={`Pergunta ${n + 1}`} type="text" maxLength={FRIENDS.question} value={text} onChange={(event) => onChange({ text: event.target.value })} placeholder="Minha cor favorita é…" />
      <ul className="mt-3 grid gap-2">
        {options.map((option, i) => (
          <li key={option.id} className="slot" data-correct={right === option.id ? "" : undefined}>
            <button type="button" onClick={() => onChange({ right: right === option.id ? "" : option.id })} aria-pressed={right === option.id} aria-label={`Marcar a opção ${LETTERS[i]} como a verdadeira`} title="Marcar como a verdadeira" className="slot-letter title">
              {right === option.id ? <Icon name="check" className="h-6 w-6" /> : LETTERS[i]}
            </button>
            <input type="text" maxLength={FRIENDS.option} value={option.text} onChange={(event) => onChange({ options: options.map((one) => (one.id === option.id ? { ...one, text: event.target.value } : one)) })} placeholder={`Opção ${LETTERS[i]}`} aria-label={`Opção ${LETTERS[i]}`} />
            {options.length > 2 ? <button type="button" onClick={() => onChange({ options: options.filter((one) => one.id !== option.id), right: right === option.id ? "" : right })} aria-label={`Remover a opção ${LETTERS[i]}`} className="act !px-3"><Icon name="close" /></button> : <span />}
          </li>
        ))}
      </ul>
      <p role="status" className="field-hint">{problem ? <strong className="text-[var(--bad-text)]">{problem}</strong> : "Toque na letra da resposta verdadeira."}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onDone} className="btn btn-play">Pronto</button>
        {options.length < FRIENDS.options && <button type="button" onClick={() => onChange({ options: [...options, { id: newId(), text: "" }] })} className="act"><Icon name="plus" />Opção</button>}
        <button type="button" onClick={onRemove} className="act ml-auto"><Icon name="trash" />Remover</button>
      </div>
    </li>
  );
}
