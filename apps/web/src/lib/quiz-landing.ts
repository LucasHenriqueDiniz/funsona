import type { QuizType } from "@funsona/shared";
import type { QuizPayload } from "@/components/quiz/play/quiz-content";
import { say } from "@/lib/say";

// What the quiz landing page reads from GET /quizzes/:slug. The API returns more than this; it is
// the page's contract, not the API's. What the game reads is in components/quiz/play/quiz-content.ts.

export interface LandingAuthor {
  handle?: string;
  display_name?: string;
  avatar_url?: string | null;
}

/** The account of the site has a name in Portuguese, and it signs the quizzes in English too. */
const TEAM = "Equipe FunSona";
export function authorName(author: LandingAuthor | null | undefined): string | undefined {
  const name = author?.display_name || author?.handle;
  return name === TEAM ? say("Equipe FunSona") : name;
}

export interface LandingIntro {
  context?: string;
  what_youll_learn?: string;
  how_scoring_works?: string;
}

interface RawOutcome {
  title?: string;
  description?: string;
  image_url?: string;
  imageUrl?: string;
}

export interface LandingContent {
  outcomes?: RawOutcome[];
}

export interface LandingQuiz {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  cover_url?: string | null;
  type: QuizType;
  language?: string | null;
  tags?: string[];
  likes_count?: number;
  attempts_count?: number;
  created_at: string;
  ads_eligible?: boolean;
  others_work?: boolean | null;
  author_id?: string;
  author?: LandingAuthor | null;
  intro_content?: LandingIntro | null;
  content?: (LandingContent & QuizPayload["content"]) | null;
  settings?: QuizPayload["settings"];
}

export interface LandingOutcome {
  title: string;
  description: string;
  imageUrl?: string;
}

export function landingOutcomes(content: LandingContent | null | undefined): LandingOutcome[] {
  const raw = Array.isArray(content?.outcomes) ? content.outcomes : [];
  return raw
    .map((outcome) => ({
      title: (outcome?.title ?? "").trim(),
      description: (outcome?.description ?? "").trim(),
      imageUrl: outcome?.imageUrl || outcome?.image_url,
    }))
    .filter((outcome) => outcome.title.length > 0);
}

/** The address of the same quiz in the other language of the site: another quiz, with the same pictures. */
export function versionOf({ language, settings }: Pick<LandingQuiz, "language" | "settings">): string | null {
  const slug = settings?.versions?.[language === "en" ? "pt" : "en"];
  return slug ? `/quiz/${slug}` : null;
}
