// The site speaks the language of the page. A text is written in Portuguese where it is used, and what it is in another language is in
// words/<language>.ts, by the Portuguese text. A quiz is never translated: it has one language, and another quiz has another.
//
//   say("Jogar agora")                    the text, in the language of the page
//   say("Faltam {0} dias", days)          with values in it. The other language puts {0} where it needs
//   text("Personalidade")                 a text of a list that is made only once: say() it where it is shown
//   translate(error)                      a text that comes ready from the API or from packages/shared
//   to("/explore")                        the address of a page in the language of the page: /explore, or /en/explore

export const LANGUAGES = ["pt", "en"] as const;
export type Language = (typeof LANGUAGES)[number];
/** Each one in its own words, for who does not read the page. */
export const LANGUAGE_NAMES: Record<Language, string> = { pt: "Português", en: "English" };
export type Words = Readonly<Record<string, string>>;

export const isLanguage = (value: unknown): value is Language => LANGUAGES.includes(value as Language);

declare global {
  /** The words of the page for its islands, from /words/<language>.js. A Portuguese page has none. */
  var WORDS: Words | undefined;
}

type Speaker = { language: Language; words: Words };

/** In the browser the page says which language it is in. On the server lib/speaking.ts knows, for each request. */
let speaker = (): Speaker => {
  const said = typeof document === "undefined" ? "pt" : document.documentElement.lang;
  return { language: isLanguage(said) ? said : "pt", words: globalThis.WORDS ?? {} };
};
export const listenTo = (next: () => Speaker) => {
  speaker = next;
};

export const language = (): Language => speaker().language;

export function say(portuguese: string | Unsaid, ...values: (string | number | null | undefined)[]): string {
  const said = speaker().words[portuguese as string] ?? (portuguese as string);
  return values.length ? said.replace(/\{(\d)\}/g, (_, at) => String(values[Number(at)] ?? "")) : said;
}

declare const UNSAID: unique symbol;
/** A text that nobody said yet. No page takes it as it is, so the types find the place that forgot to say() it. */
export type Unsaid = { readonly [UNSAID]: true };
export const text = (portuguese: string) => portuguese as unknown as Unsaid;

/** The key of a text that comes with its numbers in it. "Pergunta 3: escreva as opções 1, 2 e 4." is "Pergunta {0}: escreva as opções {1}.". */
export function keyOf(message: string): { key: string; numbers: string[] } {
  const numbers: string[] = [];
  const key = message.replace(/\d+(?:(?:, \d+)* e \d+)?/g, (found) => `{${numbers.push(found) - 1}}`);
  return { key, numbers };
}

/** What the API or packages/shared wrote, whole or sentence by sentence. What nobody translated stays as it came. */
export function translate(message: string): string {
  const { words } = speaker();
  const one = (text: string) => {
    const { key, numbers } = keyOf(text);
    return key in words ? say(key, ...numbers.map((found) => found.replace(" e ", ` ${say("e")} `))) : null;
  };
  const whole = one(message);
  if (whole) return whole;
  const sentences = (message.match(/[^.!?]+[.!?]+/g) ?? []).map((sentence) => one(sentence.trim()));
  return sentences.length && sentences.every(Boolean) ? sentences.join(" ") : message;
}

/** The two pages of a quiz have one address, whatever the language of the page that links to them: a quiz speaks its own. */
const OF_A_QUIZ = /^\/quiz\/(?!new\b)[^/?#]+(\/play)?\/?(?=[?#]|$)/;

/** The address of a page in a language. */
export const pathIn = (language: Language, path: string) => (language === "pt" || OF_A_QUIZ.test(path) ? path : path === "/" ? `/${language}` : `/${language}${path}`);
export const to = (path: string) => pathIn(language(), path);

/** The other way: /en/explore is /explore, in English. */
export function pageAt(pathname: string): { language: Language; path: string } {
  const [, prefix, path = "/"] = pathname.match(/^\/([a-z]{2})(\/.*)?$/) ?? [];
  return isLanguage(prefix) && prefix !== "pt" ? { language: prefix, path } : { language: "pt", path: pathname };
}

/** For numbers and dates. */
export const locale = () => ({ pt: "pt-BR", en: "en-US" })[language()];
export const number = (n: number) => n.toLocaleString(locale());

/** "4º", or "4th". */
export function ordinal(n: number): string {
  if (language() === "pt") return `${n}º`;
  const teen = Math.floor(n / 10) % 10 === 1;
  return n + ((!teen && { 1: "st", 2: "nd", 3: "rd" }[n % 10]) || "th");
}
