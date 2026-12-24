import { expect, test } from "vitest";
import { draftOf, quizToSave, type SavedQuiz } from "./editable-quiz";

const theme = { scene: "ship", hue: 200 };
const quiz: SavedQuiz = {
  id: "q1",
  slug: "cafe-ou-cha",
  title: "Café ou chá?",
  description: null,
  cover_url: null,
  type: "DUEL",
  intro_content: null,
  tags: [],
  content: { questions: [{ id: "d1", text: "Qual?", options: [{ id: "a", text: "Café" }, { id: "b", text: "Chá" }] }] },
  settings: { theme },
};

test("taking the look off a published quiz is said to the API, and leaving it alone keeps it", () => {
  const { draft } = draftOf(quiz);
  expect(quizToSave(draft, quiz).settings).toMatchObject({ theme });
  expect(quizToSave({ ...draft, theme: null }, quiz).settings).toHaveProperty("theme", null);
});

test("the answer about somebody else's work goes to the API once there is one", () => {
  const { draft } = draftOf(quiz);
  expect(quizToSave(draft, quiz).others_work).toBeUndefined();
  expect(quizToSave({ ...draft, othersWork: false }, quiz).others_work).toBe(false);
  expect(draftOf({ ...quiz, others_work: true }).draft.othersWork).toBe(true);
});
