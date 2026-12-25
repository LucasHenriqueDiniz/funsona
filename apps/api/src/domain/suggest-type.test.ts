import { pollFrom, suggestedType, typeByTitle } from "@funsona/shared";
import { describe, expect, test } from "vitest";

describe("the type that a title asks for", () => {
  test.each(["Enquete da sala", "Votação do mascote", "O que vocês preferem?", "Praia ou serra?", "Café da manhã ou jantar?", "Pizza ou hambúrguer??", "As músicas mais votadas"])("a poll: %s", (title) => {
    expect(typeByTitle(title)).toBe("DUEL");
  });
  test.each([
    "Quem você seria em Game of Thrones?",
    "Verdadeiro ou falso?",
    "Você é herói ou vilão?",
    "Qual combina mais com você: praia ou serra?",
    "Mito ou verdade?",
    "Quanto você sabe de capitais?",
    "Sol ou lua",
    "Quem me conhece melhor?",
  ])("not a poll: %s", (title) => {
    expect(typeByTitle(title)).toBeNull();
  });
});

describe("a quiz that should have been a poll", () => {
  const options = (n: number, right = -1) => Array.from({ length: n }, (_, i) => ({ id: `o${i}`, text: `Opção ${i}`, is_correct: i === right }));
  const of = (type: "TRIVIA" | "PERSONALITY" | "TIER", content: object, title = "Natal") => suggestedType({ type, title, content });

  test("has nothing marked as right, or says it in the title", () => {
    const question = { id: "q1", text: "O que não pode faltar?" };
    expect(of("TRIVIA", { questions: [{ ...question, options: options(4) }] })).toBe("DUEL");
    expect(of("PERSONALITY", { questions: [{ ...question, options: options(3) }] })).toBe("DUEL");
    expect(of("TRIVIA", { questions: [{ ...question, options: options(4, 1) }] })).toBeNull();
    expect(of("TRIVIA", { questions: [{ ...question, options: options(2, 1) }] }, "Peru ou chester?")).toBe("DUEL");
    expect(of("TIER", { questions: [], items: [] }, "Enquete da sala")).toBeNull();
  });

  test("is left alone when the change would lose something", () => {
    const question = { id: "q1", text: "O que não pode faltar?", options: options(3) };
    expect(pollFrom({ questions: [question] })).toEqual({ questions: [{ id: "q1", text: question.text, image_url: null, options: options(3).map(({ id, text }) => ({ id, text, image_url: null })) }] });
    expect(pollFrom({ questions: [question], outcomes: [{ key: "a", title: "Peru" }] })).toBeNull();
    expect(pollFrom({ questions: [{ ...question, image_url: "https://api.funsona.com/media/a.webp" }] })).toBeNull();
    expect(pollFrom({ questions: [{ ...question, options: options(7) }] })).toBeNull();
    expect(pollFrom({ questions: [{ ...question, text: "" }] })).toBeNull();
    expect(pollFrom({ questions: [] })).toBeNull();
  });
});
