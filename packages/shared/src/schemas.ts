import { z } from "zod";
import { FEWEST, MOST_CHOICES, MOST_ITEMS, QUIZ_TYPES, REVEALS, type QuizType } from "./quiz-types.js";

// Enums
export const QuizTypeSchema = z.enum(QUIZ_TYPES);
export const QuizStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const QuizLanguageSchema = z.enum(["pt", "en", "es"]);

// Quiz content (JSONB)
export const QuizQuestionSchema = z.object({
  id: z.string(),
  text: z.string(),
  image_url: z.string().url().nullable().optional(),
  options: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      image_url: z.string().url().nullable().optional(),
      is_correct: z.boolean().optional(), // for TRIVIA and GUESS
      outcome_key: z.string().optional(), // for PERSONALITY
      borrowed: z.boolean().optional(), // for GUESS: a wrong answer that is the right one of another picture
      points: z.number().int().optional(),
    })
  ).min(2),
});

export const QuizOutcomeSchema = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string(),
  image_url: z.string().url().nullable().optional(),
  min_score: z.number().int().optional(),
  max_score: z.number().int().optional(),
});

/** Something to put in a row of a tier list. */
export const QuizItemSchema = z.object({
  id: z.string(),
  text: z.string().max(80),
  image_url: z.string().url().nullable().optional(),
});

export const QuizContentSchema = z.object({
  // Every type but TIER. In a DUEL a question with two options may have no text: they say it by themselves.
  questions: z.array(QuizQuestionSchema),
  outcomes: z.array(QuizOutcomeSchema).optional(), // for PERSONALITY
  items: z.array(QuizItemSchema).max(MOST_ITEMS).optional(), // for TIER
  reveal: z.enum(REVEALS).optional(), // for GUESS
});

export const QuizSettingsSchema = z.object({
  show_correct_answers: z.boolean().default(true),
  randomize_questions: z.boolean().default(false),
  time_limit_seconds: z.number().int().nullable().optional(),
  theme: z.object({ scene: z.string().max(40).nullable(), hue: z.number().min(0).max(360).nullable() }).nullable().optional(),
});

// Original editorial context shown on the quiz's indexable landing page
// (apps/web/src/pages/quiz/[slug].astro), separate from the short
// `description`. Encouraged but not required, so existing quizzes aren't
// blocked from updates while authors haven't backfilled it yet.
export const QuizIntroContentSchema = z.object({
  context: z.string().max(2000).optional(),
  what_youll_learn: z.string().max(1000).optional(),
  how_scoring_works: z.string().max(1000).optional(),
});

// Quiz
export const QuizSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1).max(200),
  title: z.string().trim().min(1, "Dê um título ao quiz.").max(200),
  description: z.string().max(1000).nullable(),
  cover_url: z.string().url().nullable(),
  type: QuizTypeSchema,
  status: QuizStatusSchema,
  content: QuizContentSchema,
  intro_content: QuizIntroContentSchema.nullable().optional(),
  settings: QuizSettingsSchema.default({}),
  author_id: z.string().uuid(),
  language: QuizLanguageSchema.default("pt"),
  tags: z.array(z.string()).default([]),
  likes_count: z.number().int().default(0),
  attempts_count: z.number().int().default(0),
  completions_count: z.number().int().default(0),
  created_at: z.string().datetime(),
  updated_at: z.string().datetime(),
});

// Quizzes imported before this schema keep other names for the same fields. QuizPlay reads both, so a rule
// about what plays right has to read both too.
type StoredOption = {
  id?: string;
  image_url?: string | null;
  imageUrl?: string | null;
  text?: string | null;
  label?: string | null;
  is_correct?: boolean | null;
  isCorrect?: boolean | null;
  outcome_key?: string | null;
  outcomeWeights?: Record<string, number> | null;
};
type StoredQuestion = {
  id?: string;
  image_url?: string | null;
  imageUrl?: string | null;
  text?: string | null;
  title?: string | null;
  options?: StoredOption[] | null;
  answers?: StoredOption[] | null;
};
type StoredOutcome = {
  key?: string | null;
  title?: string | null;
  description?: string | null;
  image_url?: string | null;
  imageUrl?: string | null;
};

type StoredItem = { id?: string; text?: string | null; image_url?: string | null };

export type StoredQuizContent = {
  questions?: StoredQuestion[] | null;
  outcomes?: StoredOutcome[] | null;
  items?: StoredItem[] | null;
  reveal?: string | null;
};

/** What is missing, in the words the author reads, and the field it is missing from. */
export type QuizProblem = { path: (string | number)[]; message: string };

/** What keeps a quiz from playing right once it is published. A draft or an archived quiz may be incomplete.
 *  The editor shows these and the API refuses the quiz with them. */
export function publishProblems(quiz: {
  status: string;
  type: QuizType;
  content: StoredQuizContent;
}): QuizProblem[] {
  if (quiz.status !== "PUBLISHED") return [];
  if (quiz.type === "DUEL") return pollProblems(quiz.content);
  if (quiz.type === "GUESS") return guessProblems(quiz.content);
  if (quiz.type === "TIER") return tierProblems(quiz.content);

  const problems: QuizProblem[] = [];
  const questions = quiz.content.questions ?? [];
  const outcomes = quiz.content.outcomes ?? [];

  if (quiz.type === "PERSONALITY") {
    if (outcomes.length < 2) {
      problems.push({ path: ["content", "outcomes"], message: "Crie pelo menos 2 resultados." });
    }
    outcomes.forEach((outcome, i) => {
      for (const [field, name] of [["title", "o título"], ["description", "a descrição"]] as const) {
        if (isBlank(outcome[field])) {
          problems.push({ path: ["content", "outcomes", i, field], message: `Resultado ${i + 1}: escreva ${name}.` });
        }
      }
    });
  }

  if (questions.length === 0) {
    problems.push({ path: ["content", "questions"], message: "Crie pelo menos uma pergunta." });
  }
  questions.forEach((question, i) => {
    const path = ["content", "questions", i];
    const add = (message: string, ...field: (string | number)[]) =>
      problems.push({ path: [...path, ...field], message: `Pergunta ${i + 1}: ${message}` });

    if (isBlank(question.title || question.text)) add("escreva a pergunta.", "text");

    const options = question.options ?? question.answers ?? [];
    if (options.length < 2) add("crie pelo menos 2 opções.", "options");
    const blank = indexesOf(options, (option) => isBlank(option.label || option.text));
    if (blank.length > 0) add(`escreva ${optionList("a", blank)}.`, "options", blank[0], "text");

    if (quiz.type === "TRIVIA") {
      // The game gives the point for any option marked right, so one is enough and two still play right.
      if (!options.some((option) => option.is_correct ?? option.isCorrect)) {
        add("marque a resposta certa.", "options", 0, "is_correct");
      }
    } else if (outcomes.length > 0) {
      const loose = indexesOf(options, (option) => !leadsToOutcome(option, outcomes));
      if (loose.length > 0) {
        add(`escolha o resultado ${optionList("da", loose)}.`, "options", loose[0], "outcome_key");
      }
    }
  });

  return problems;
}

function pollProblems({ questions }: StoredQuizContent): QuizProblem[] {
  const asked = questions ?? [];
  const problems: QuizProblem[] = [];
  if (asked.length < FEWEST.DUEL) problems.push({ path: ["content", "questions"], message: "Crie pelo menos uma pergunta." });
  asked.forEach(({ text, options }, i) => {
    const choices = options ?? [];
    const add = (message: string, ...field: (string | number)[]) => problems.push({ path: ["content", "questions", i, ...field], message: `Pergunta ${i + 1}: ${message}` });
    if (choices.length > 2 && isBlank(text)) add("escreva a pergunta.", "text");
    if (choices.length < 2) add("crie pelo menos 2 opções.", "options");
    if (choices.length > MOST_CHOICES) add(`deixe no máximo ${MOST_CHOICES} opções.`, "options");
    const blank = indexesOf(choices, (option) => isBlank(option.text));
    if (blank.length > 0) add(`escreva ${optionList("a", blank)}.`, "options", blank[0], "text");
  });
  return problems;
}

function guessProblems({ questions }: StoredQuizContent): QuizProblem[] {
  const pictures = questions ?? [];
  const problems: QuizProblem[] = [];
  if (pictures.length < FEWEST.GUESS) problems.push({ path: ["content", "questions"], message: `Adicione pelo menos ${FEWEST.GUESS} imagens.` });
  pictures.forEach((picture, i) => {
    const add = (message: string, field: string) => problems.push({ path: ["content", "questions", i, field], message: `Imagem ${i + 1}: ${message}` });
    const options = picture.options ?? [];
    const right = options.find((option) => option.is_correct);
    if (isBlank(picture.image_url)) add("escolha o arquivo.", "image_url");
    if (isBlank(right?.text)) add("escreva o que é.", "answer");
    else if (!options.some((option) => option !== right && !isBlank(option.text))) add("escreva pelo menos uma resposta errada.", "wrong");
  });
  return problems;
}

function tierProblems({ items }: StoredQuizContent): QuizProblem[] {
  const list = items ?? [];
  const problems: QuizProblem[] = [];
  if (list.length < FEWEST.TIER) problems.push({ path: ["content", "items"], message: `Crie pelo menos ${FEWEST.TIER} itens.` });
  list.forEach((item, i) => {
    if (isBlank(item.text)) problems.push({ path: ["content", "items", i, "text"], message: `Item ${i + 1}: escreva o nome.` });
  });
  return problems;
}

/** The oldest personality quizzes: an option gives points to several results. The editor cannot show that, so it leaves
 *  their questions and results alone. */
export function hasPointOptions(type: QuizType, { questions }: StoredQuizContent) {
  return type === "PERSONALITY" && (questions ?? []).some((question) => (question.options ?? question.answers ?? []).some((option) => option.outcomeWeights));
}

function isBlank(text: string | null | undefined) {
  return !text?.trim();
}

function leadsToOutcome(option: StoredOption, outcomes: StoredOutcome[]) {
  const keys = [...(option.outcome_key ? [option.outcome_key] : []), ...Object.keys(option.outcomeWeights ?? {})];
  return keys.length > 0 && keys.every((key) => outcomes.some((outcome) => outcome.key === key || outcome.title === key));
}

function indexesOf<T>(items: T[], matches: (item: T) => boolean) {
  return items.flatMap((item, i) => (matches(item) ? [i] : []));
}

/** "a opção 2", or "as opções 1, 2 e 4". */
function optionList(article: "a" | "da", indexes: number[]) {
  const numbers = indexes.map((i) => String(i + 1));
  const last = numbers.pop();
  return numbers.length === 0 ? `${article} opção ${last}` : `${article}s opções ${numbers.join(", ")} e ${last}`;
}

const QuizInputSchema = QuizSchema.omit({
  id: true,
  slug: true,
  author_id: true,
  likes_count: true,
  attempts_count: true,
  completions_count: true,
  created_at: true,
  updated_at: true,
}).extend({
  // Accepted permissively here and normalized in the create route — see
  // normalizeRequestedSlug() in apps/api/src/routes/quizzes.ts.
  slug: z.string().min(1).max(200).optional(),
  /** Whether it is about a work or a brand that is not the author's. The editor asks it. Without an answer, the safe side
   *  holds (listing.ts), so a page that was open since before the question still publishes. */
  others_work: z.boolean().optional(),
});

export const CreateQuizSchema = QuizInputSchema.superRefine((quiz, ctx) => {
  for (const problem of publishProblems(quiz)) ctx.addIssue({ code: z.ZodIssueCode.custom, ...problem });
});

// No slug: it is the quiz's public URL, and it is fixed once the quiz exists.
// A partial quiz cannot be checked on its own: whoever saves it runs publishProblems() on the quiz as it will be.
export const UpdateQuizSchema = QuizInputSchema.omit({ slug: true }).partial();

// Quiz Result
export const QuizResultSchema = z.object({
  id: z.string().uuid(),
  quiz_id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  quiz_type: QuizTypeSchema,
  result_type: z.enum(["TRIVIA_SUM", "PERSONALITY_TALLY"]),
  result_value: z.string().nullable(),
  xp_gained: z.number().int().default(0),
  created_at: z.string().datetime(),
});

export const CreateQuizResultSchema = QuizResultSchema.omit({
  id: true,
  quiz_id: true,
  quiz_type: true,
  user_id: true,
  xp_gained: true, // worked out by the API, see apps/api/src/domain/quiz-xp.ts
  created_at: true,
}).extend({
  /** What was chosen, by question or item, for the types that show what everybody chose. */
  answers: z.record(z.string().max(100), z.string().max(100)).optional(),
  /** The question where this play had been counted as stopped, when the person left the page and came back. */
  left_at: z.number().int().min(0).nullish(),
  /** The streak of who has no account, as the API signed it after the play before this one. */
  days: z.string().max(600).nullish(),
  /** The code of this play. Sent again, it is the same play. */
  play_id: z.string().uuid().nullish(),
  /** What the API signed when the play started. */
  start: z.string().max(300).nullish(),
  /** How long the finished play waited in the browser, with no connection, in milliseconds. */
  waited_ms: z.number().int().min(0).nullish(),
});

export type QuizStatus = z.infer<typeof QuizStatusSchema>;
export type Quiz = z.infer<typeof QuizSchema>;
export type QuizIntroContent = z.infer<typeof QuizIntroContentSchema>;
export type CreateQuiz = z.infer<typeof CreateQuizSchema>;
export type UpdateQuiz = z.infer<typeof UpdateQuizSchema>;
export type QuizResult = z.infer<typeof QuizResultSchema>;
export type CreateQuizResult = z.infer<typeof CreateQuizResultSchema>;

// ─── Reports and messages ───────────────────────────────────────────────────
/** Why somebody reports a quiz or a comment. The id is what is stored. */
export const REPORT_REASONS = [
  { id: "offense", label: "Ofensa ou preconceito" },
  { id: "adult", label: "Conteúdo sexual ou violento" },
  { id: "false", label: "Informação errada ou enganosa" },
  { id: "copy", label: "Cópia de conteúdo de outra pessoa" },
  { id: "spam", label: "Spam ou propaganda" },
  { id: "other", label: "Outro motivo" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["id"];
/** The reason of a report that came from /rights. Nobody picks it in the report window. */
export const RIGHTS_REASON = "rights";

/** What the forms send besides the text: a field that people do not see, and how long it took. A robot gives itself away in them. */
const formSigns = { website: z.string().max(200).optional(), took_ms: z.number().nonnegative().optional() };

export const ReportSchema = z.object({
  reason: z.enum(REPORT_REASONS.map(({ id }) => id) as [ReportReason, ...ReportReason[]]).optional(),
  details: z.string().trim().max(500).optional(),
  ...formSigns,
});

export const ContactSchema = z.object({
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(10).max(2000),
  ...formSigns,
});

/** The owner of a work, a brand or a picture asks for a quiz to be taken down. */
export const RightsRequestSchema = z.object({
  /** The page of the quiz, or the address of one of its pictures. */
  link: z.string().trim().min(1).max(500),
  who: z.string().trim().min(2).max(200),
  /** Only for who wants an answer. */
  email: z.union([z.literal(""), z.string().trim().email().max(254)]).optional(),
  why: z.string().trim().min(10).max(1000),
  ...formSigns,
});

/** A decision about reported content, from the moderation screen or from an agent. */
export const ModerationSchema = z
  .object({
    action: z.enum(["hide", "restore", "dismiss"]),
    target_type: z.enum(["comment", "quiz"]),
    target_id: z.string().min(1).max(100),
    /** The reports that were read. Needed to dismiss. */
    report_ids: z.array(z.string()).max(200).default([]),
    /** Why, for whoever reads the log. */
    note: z.string().trim().max(500).optional(),
  })
  .refine(({ action, report_ids }) => action !== "dismiss" || report_ids.length > 0, { message: "report_ids is required to dismiss", path: ["report_ids"] });
