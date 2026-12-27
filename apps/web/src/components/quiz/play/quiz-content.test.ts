import { expect, test } from "vitest";
import { inShort, resultOf, toKeep, type QuizPayload } from "./quiz-content";

const quiz: QuizPayload = {
  id: "1", slug: "que-cafe", title: "Que café é você?", type: "PERSONALITY",
  content: {
    questions: [{ id: "q1", title: "Pressa?", answers: [{ id: "a", label: "Sim", outcomeWeights: { expresso: 3 } }, { id: "b", label: "Não", outcomeWeights: { coado: 3 } }] }],
    outcomes: [{ key: "expresso", title: "Expresso", description: "Curto.", image_url: "https://x/e.png" }, { key: "coado", title: "Coado", description: "Sem pressa." }],
  },
};

test("what is kept of a play says the result, unless the quiz keeps none", () => {
  const result = resultOf(quiz, { q1: "a" });
  expect(toKeep(quiz, result)).toEqual(result);
  expect(inShort(result)).toEqual({ title: "Expresso", imageUrl: "https://x/e.png" });

  const kept = toKeep({ ...quiz, settings: { private_result: true } }, result);
  expect([kept.value, inShort(kept)]).toEqual(["", { title: "Que café é você?", imageUrl: undefined }]);
});
