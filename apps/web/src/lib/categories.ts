import { text, type Unsaid } from "@/lib/say";
// The marks of a category: its names in a quiz's tags, its icon and its colour. Apart from the texts of the category
// pages (lib/explore-categories.ts), because the cards that React draws take this one to the browser.
//
// A new category is a line here and its texts there. Without an icon or a colour it gets the ones at the end.

export interface CategoryMark {
  slug: string;
  name: Unsaid;
  /** Tags that put a quiz in the category. */
  aliases: readonly string[];
  /** Drawn on a 24 px grid with a line of 2, as in components/ui/Icon.tsx. */
  icon?: string;
  /** An OKLCH hue. */
  hue?: number;
}

const list = [
  {
    slug: "personality",
    name: text("Personalidade"),
    aliases: ["personality", "personalidade", "personality-quiz", "persona"],
    icon: "M5 5c2.4.9 4.6 1.3 7 1.3S16.6 5.9 19 5v6.5c0 4.6-3 7.7-7 9-4-1.3-7-4.4-7-9ZM9 10.8v.1M15 10.8v.1M8.8 14.3c1.9 1.7 4.5 1.7 6.4 0",
    hue: 300,
  },
  {
    slug: "trivia",
    name: text("Trivia"),
    aliases: ["trivia", "curiosidades", "conhecimento", "knowledge-trivia"],
    icon: "M9.3 9.3a2.8 2.8 0 1 1 4.3 2.4c-1 .7-1.6 1.2-1.6 2.3M12 17v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
    hue: 85,
  },
  {
    slug: "love",
    name: text("Amor"),
    aliases: ["love", "amor", "romance", "crush", "relationship", "relacionamento"],
    icon: "M12 20s-7.8-4.6-7.8-10.3A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 7.8 2.7C19.8 15.4 12 20 12 20Z",
    hue: 5,
  },
  {
    slug: "games",
    name: text("Games"),
    aliases: ["games", "game", "gaming", "jogos", "videojuegos", "juego"],
    icon: "M7.5 7h9a4.8 4.8 0 0 1 4.8 4.3l.5 4.2a2.5 2.5 0 0 1-4.5 1.8L15.5 15h-7l-1.8 2.3a2.5 2.5 0 0 1-4.5-1.8l.5-4.2A4.8 4.8 0 0 1 7.5 7ZM8 9.5v3M6.5 11h3M15 10v.1M17.3 12v.1",
    hue: 150,
  },
  {
    slug: "movies",
    name: text("Filmes"),
    aliases: ["movies", "movie", "filmes", "filme", "cinema", "peliculas"],
    icon: "M4 10.5h16v9H4ZM4 10.5l-.9-3.4L18.6 3l.9 3.4ZM8.3 5.7l2.3 3M13.3 4.4l2.3 3",
    hue: 50,
  },
  {
    slug: "music",
    name: text("Música"),
    aliases: ["music", "musica", "songs", "song", "musica-pop"],
    icon: "M9 17.5V6.3L19 4v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
    hue: 335,
  },
  {
    slug: "tv",
    name: text("TV"),
    aliases: ["tv", "series", "serie", "television", "televisao"],
    icon: "M3.5 8h17v11.5h-17ZM8 3.5L12 8l4-4.5M17 11.5v.1M17 15v.1",
    hue: 235,
  },
  {
    slug: "knowledge",
    name: text("Conhecimentos"),
    aliases: ["knowledge", "conhecimentos", "conocimiento", "general-knowledge", "cultura-geral"],
    icon: "M12 6.5C10 5 7 4.5 3.5 4.7v13.6c3.5-.2 6.5.3 8.5 1.8 2-1.5 5-2 8.5-1.8V4.7C17 4.5 14 5 12 6.5ZM12 6.5v13.6",
    hue: 190,
  },
] as const satisfies readonly CategoryMark[];

export type CategorySlug = (typeof list)[number]["slug"];
export const categoryMarks: readonly (CategoryMark & { slug: CategorySlug })[] = list;

/** Every quiz, whatever its category. */
export const EVERY_CATEGORY_ICON = "M4.5 4.5h6v6h-6ZM13.5 4.5h6v6h-6ZM4.5 13.5h6v6h-6ZM13.5 13.5h6v6h-6Z";
const TAG_ICON = "M4 4.5h7.8l8.2 8.2-7.3 7.3L4 11.5ZM8 8.5v.1";

export const categoryIcon = (mark: CategoryMark) => mark.icon ?? TAG_ICON;
/** Without a colour of its own a category takes one from its name, always the same. */
export const categoryHue = (mark: CategoryMark) => mark.hue ?? [...mark.slug].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7);

export const normalizeTag = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** "Trivia" and "Conhecimentos" are for what has a right answer: a personality test with the tag "Curiosidades" is neither. */
const NO_RIGHT_ANSWER = ["PERSONALITY", "DUEL", "TIER"];
export const fitsCategory = (quiz: { type?: string }, slug: string) => !["trivia", "knowledge"].includes(slug) || !NO_RIGHT_ANSWER.includes(quiz.type ?? "");

/** The one category a card shows. Every personality quiz is in "Personalidade", so a more specific one wins. */
export function categoryOf(quiz: { type?: string; tags?: string[] | null }): CategoryMark {
  for (const tag of quiz.tags ?? []) {
    const mark = categoryMarks.find(({ slug, aliases }) => slug !== "personality" && fitsCategory(quiz, slug) && aliases.includes(normalizeTag(tag)));
    if (mark) return mark;
  }
  return categoryMarks.find(({ slug }) => slug === (quiz.type === "TRIVIA" ? "trivia" : "personality"))!;
}
