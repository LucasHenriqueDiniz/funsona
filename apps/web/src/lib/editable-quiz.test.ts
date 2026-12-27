import { expect, test } from "vitest";
import { asType, draftOf, emptyDraft, quizToSave, type SavedQuiz } from "./editable-quiz";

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

test("questions go along to a poll and back, and never over what is there", () => {
  const trivia = { ...emptyDraft("TRIVIA"), questions: [{ id: "q1", text: "Praia ou serra?", image_url: "foto", options: [{ id: "a", text: "Praia", is_correct: true }, { id: "b", text: "Serra" }] }] };
  const poll = asType(trivia, "DUEL");
  expect(poll.duels).toEqual([{ id: "q1", text: "Praia ou serra?", options: [{ id: "a", text: "Praia" }, { id: "b", text: "Serra" }] }]);
  expect(quizToSave(poll).content.questions[0]).toMatchObject({ id: "q1", options: [{ id: "a" }, { id: "b" }] });
  // The quiz still has what it had, right answer included.
  expect(asType({ ...poll, duels: [] }, "TRIVIA").questions).toEqual(trivia.questions);
  expect(asType({ ...emptyDraft("DUEL"), duels: poll.duels }, "PERSONALITY").questions[0].text).toBe("Praia ou serra?");
  expect(asType({ ...emptyDraft("DUEL"), duels: poll.duels }, "TIER").questions[0].text).toBe("");
});

test("a quiz is saved in its own language: the one of the page for a new one, and the one it has for an edit", () => {
  expect(quizToSave(emptyDraft("TRIVIA")).language).toBe("pt");
  const { draft } = draftOf({ ...quiz, language: "en" });
  expect(quizToSave(draft, quiz).language).toBe("en");
  expect(quizToSave({ ...draft, language: "pt" }, quiz).language).toBe("pt");
});
