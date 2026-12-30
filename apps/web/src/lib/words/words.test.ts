import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { COLOURS, COSMETICS, HANDLE, howWellKnown, nicknameProblem, PLANS, publishProblems, RANKING_NAMES, REPORT_REASONS, type QuizType, type StoredQuizContent, UpdateQuizSchema } from "@funsona/shared";
import { expect, test } from "vitest";
import { keyOf } from "@/lib/say";
import { ISLANDS } from "./en/islands";
import { PAGES } from "./en/pages";

// A text without its English shows Portuguese in the middle of an English page, and nothing else would notice.

const root = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const filesOf = (folder: string) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map((name) => name.replaceAll("\\", "/")).filter((name) => /\.(astro|tsx?)$/.test(name) && !name.includes(".test."));
const literals = (code: string, before: string) => [...code.matchAll(new RegExp(`${before}"((?:[^"\\\\]|\\\\.)*)"`, "g"))].map(([, text]) => JSON.parse(`"${text}"`) as string);

const [pages, islands] = [new Set<string>(), new Set<string>()];
const web = root("../../");
/** The long texts of the categories: no island may import that file. */
const onlyOnTheServer = (name: string) => name.endsWith(".astro") || name === "lib/explore-categories.ts";
for (const name of filesOf(web)) for (const text of literals(readFileSync(web + name, "utf8"), "\\b(?:say|text)\\(\\s*")) (onlyOnTheServer(name) ? pages : islands).add(text);

/** What comes written from packages/shared and from the API. */
function written(): string[] {
  const problems = (type: QuizType, content: StoredQuizContent) => publishProblems({ status: "PUBLISHED", type, content }).map(({ message }) => message);
  const options = (...texts: string[]) => texts.map((text, i) => ({ id: `${i}`, text }));
  const api = root("../../../../api/src/");
  const messages = filesOf(api).flatMap((name) => literals(readFileSync(api + name, "utf8"), "\\b(?:error|message): "));
  return [
    ...[...COSMETICS, ...Object.values(COLOURS)].map(({ name }) => name),
    ...Object.values(RANKING_NAMES),
    ...REPORT_REASONS.map(({ label }) => label),
    ...Object.values(PLANS).map(({ every }) => every),
    HANDLE.rules,
    HANDLE.taken,
    ...[1, 0.7, 0.5, 0.2, 0].map((part) => howWellKnown(part * 10, 10)),
    ...["", "a".repeat(99), "!!", "a.com"].map((name) => nicknameProblem(name)!),
    ...problems("PERSONALITY", {}),
    ...problems("PERSONALITY", { outcomes: [{ key: "a" }], questions: [{}, { text: "?", options: options("", "") }, { text: "?", options: options("a", "") }] }),
    ...problems("TRIVIA", { questions: [{ text: "?", options: options("a", "b") }] }),
    ...problems("DUEL", {}),
    ...problems("DUEL", { questions: [{ options: options("a", "b", "c", "d", "e", "f", "g", "h", "i", "j") }, { options: options("a") }] }),
    ...problems("GUESS", { questions: [{}, { image_url: "x", options: [{ id: "a", text: "a", is_correct: true }] }] }),
    ...problems("TIER", { items: [{}] }),
    ...UpdateQuizSchema.safeParse({ title: "" }).error!.issues.map(({ message }) => message),
    // What breaks is said in English to whoever reads the log, and what the person did is said to them, in Portuguese.
    ...messages.filter((text) => /[à-ÿ]|\b(de|do|da|hoje|quiz já)\b/i.test(text)),
    // apps/api/src/lib/nickname.ts and write-limit.ts
    "Esse apelido não pode. Escolha outro.",
    ...["1 segundo", "2 segundos", "1 minuto", "2 minutos", "1 hora", "2 horas"].map((wait) => `Tente de novo em ${wait}.`),
  ].flatMap((text) => {
    const { key } = keyOf(text);
    return key in ISLANDS ? [key] : (text.match(/[^.!?]+[.!?]+/g) ?? [text]).map((sentence) => keyOf(sentence.trim()).key);
  });
}
for (const text of written()) islands.add(text);

test("every text of the site is in English too", () => {
  expect([...islands].filter((text) => !(text in ISLANDS))).toEqual([]);
  expect([...pages].filter((text) => !(text in PAGES) && !(text in ISLANDS))).toEqual([]);
});

test("the dictionary has nothing that the site does not say, and the browser gets only what it needs", () => {
  expect(Object.keys(PAGES).filter((text) => !pages.has(text) || islands.has(text))).toEqual([]);
  expect(Object.keys(ISLANDS).filter((text) => !islands.has(text))).toEqual([]);
});

test("a text keeps its values and the spaces around it, or it would not fit where it goes", () => {
  const shape = (text: string) => [text.match(/^\s*/)![0], text.match(/\s*$/)![0], (text.match(/\{\d\}/g) ?? []).sort()];
  for (const [portuguese, english] of Object.entries({ ...PAGES, ...ISLANDS })) expect([portuguese, shape(english)]).toEqual([portuguese, shape(portuguese)]);
});
