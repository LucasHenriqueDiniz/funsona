import type { FriendsQuestion } from "@funsona/shared";

/** Questions to start from: who makes the quiz only taps the answers. */
const READY: [string, string[]][] = [
  ["Minha comida favorita é…", ["Pizza", "Sushi", "Churrasco", "Lasanha"]],
  ["O que mais me dá medo é…", ["Barata", "Altura", "Escuro", "Falar em público"]],
  ["Num sábado livre, eu…", ["Durmo até tarde", "Saio com os amigos", "Maratono uma série", "Jogo até de madrugada"]],
  ["Com R$ 1.000 na mão, eu…", ["Guardo", "Viajo", "Compro roupa", "Gasto em comida"]],
  ["Quando fico com raiva, eu…", ["Fico em silêncio", "Falo na hora", "Choro", "Como alguma coisa"]],
  ["O que mais me irrita é…", ["Atraso", "Barulho de mastigar", "Mensagem sem resposta", "Fila"]],
  ["Meu lugar dos sonhos é…", ["Japão", "Nova York", "Fernando de Noronha", "Islândia"]],
  ["Se eu fosse um bicho, seria…", ["Gato", "Cachorro", "Preguiça", "Coruja"]],
  ["Meu tipo de filme é…", ["Terror", "Comédia", "Romance", "Ação"]],
  ["Eu funciono melhor…", ["De manhã cedo", "De tarde", "De noite", "Só depois do café"]],
];

export const DEFAULT_TITLE = "Quanto você me conhece?";

export const readyQuestions = (): FriendsQuestion[] =>
  READY.map(([text, options], n) => ({ id: `pronta-${n}`, text, options: options.map((option, i) => ({ id: `o${i}`, text: option })), right: "" }));
