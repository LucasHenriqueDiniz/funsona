import { expect, test } from "vitest";
import { percentages, pollResult, ranked, votedOnAll } from "./poll";
import type { Question } from "./quiz-content";

const question = (id: string, ...labels: string[]): Question => ({ id, title: `Pergunta ${id}`, options: labels.map((label) => ({ id: label.toLowerCase(), label })) });
const trip = question("viagem", "Praia", "Serra", "Cidade");
const food = question("comida", "Pizza", "Sushi");

test.each([
  [[1, 1, 1], [33, 33, 33]],
  [[1, 1, 1, 1, 1, 1], [17, 17, 17, 17, 17, 17]],
  [[2, 1], [67, 33]],
  [[1, 7], [13, 87]],
  [[199, 1], [99, 1]],
  [[1, 299, 0], [1, 99, 0]],
  [[5, 0], [100, 0]],
  [[0, 0], [0, 0]],
])("the shares of %j", (votes, shares) => {
  expect(percentages(votes)).toEqual(shares);
});

test("a vote is added once: not when the totals already have it", () => {
  const tally = { viagem: { praia: 2, serra: 3 } };
  const [fresh] = votedOnAll([trip], tally, { viagem: "praia" });
  expect(fresh.count).toMatchObject({ total: 6, votes: { praia: 3, serra: 3, cidade: 0 } });
  const [counted] = votedOnAll([trip], tally, { viagem: "praia" }, { viagem: "praia" });
  expect(counted.count?.total).toBe(5);
  expect(ranked(counted).map(({ label }) => label)).toEqual(["Serra", "Praia", "Cidade"]);
});

test("the end says how the person voted, and never compares them with themselves", () => {
  const end = (tally: Parameters<typeof votedOnAll>[1], answers: Record<string, string>, questions = [trip]) => pollResult("As férias", votedOnAll(questions, tally, answers));
  expect(end({}, { viagem: "praia" })).toMatchObject({ value: "0/0", name: "1 pessoa votou", lead: "Você é a primeira pessoa a votar aqui." });
  expect(end({ viagem: { praia: 1, serra: 2 } }, { viagem: "praia" })).toMatchObject({ value: "1/1", name: "4 pessoas votaram", lead: "Você escolheu Praia, como 50% das pessoas." });
  expect(end({ viagem: { praia: 3 } }, { viagem: "praia" }).lead).toBe("Você escolheu Praia, como todo mundo até agora.");
  expect(end({ viagem: { praia: 3 }, comida: { pizza: 4 } }, { viagem: "serra", comida: "pizza" }, [trip, food])).toMatchObject({ value: "1/2", name: "5 pessoas votaram", lead: "Você foi com a maioria em 1 de 2." });
  // The votes did not arrive: nothing is claimed.
  expect(end(null, { viagem: "praia" })).toMatchObject({ value: "0/0", name: "Seu voto", lead: "" });
});
