import { AsyncLocalStorage } from "node:async_hooks";
import { listenTo, type Language, type Words } from "./say";
import { ISLANDS } from "./words/en/islands";
import { PAGES } from "./words/en/pages";

// Which language each request is answered in. One Worker answers many at the same time, so it cannot be a variable of the module.

const WORDS: Record<Language, Words> = { pt: {}, en: { ...PAGES, ...ISLANDS } };
const requests = new AsyncLocalStorage<{ language: Language }>();

listenTo(() => {
  const language = requests.getStore()?.language ?? "pt";
  return { language, words: WORDS[language] };
});

/** Everything that `answer` writes is in `language`. */
export const speakingIn = <T>(language: Language, answer: () => T): T => requests.run({ language }, answer);

/** The page of a quiz speaks the language of the quiz, and that is known only after reading it. */
export function speak(language: Language) {
  const request = requests.getStore();
  if (request) request.language = language;
}

// ── For the browser ──

export const SCRIPT = `var WORDS=${JSON.stringify(ISLANDS)}`;
let hash = 2166136261;
for (let i = 0; i < SCRIPT.length; i++) hash = Math.imul(hash ^ SCRIPT.charCodeAt(i), 16777619);
/** Where the islands of an English page get their words. The address changes with them, so a browser keeps them for good. */
export const SCRIPT_PATH = `/words/en.js?v=${(hash >>> 0).toString(36)}`;
