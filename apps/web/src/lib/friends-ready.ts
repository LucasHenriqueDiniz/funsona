import type { FriendsQuestion } from "@funsona/shared";
import { say, text, type Unsaid } from "@/lib/say";

/** Questions to start from: who makes the quiz only taps the answers. */
const READY: [Unsaid, Unsaid[]][] = [
  [text("Minha comida favorita é…"), [text("Pizza"), text("Sushi"), text("Churrasco"), text("Lasanha")]],
  [text("O que mais me dá medo é…"), [text("Barata"), text("Altura"), text("Escuro"), text("Falar em público")]],
  [text("Num sábado livre, eu…"), [text("Durmo até tarde"), text("Saio com os amigos"), text("Maratono uma série"), text("Jogo até de madrugada")]],
  [text("Com R$ 1.000 na mão, eu…"), [text("Guardo"), text("Viajo"), text("Compro roupa"), text("Gasto em comida")]],
  [text("Quando fico com raiva, eu…"), [text("Fico em silêncio"), text("Falo na hora"), text("Choro"), text("Como alguma coisa")]],
  [text("O que mais me irrita é…"), [text("Atraso"), text("Barulho de mastigar"), text("Mensagem sem resposta"), text("Fila")]],
  [text("Meu lugar dos sonhos é…"), [text("Japão"), text("Nova York"), text("Fernando de Noronha"), text("Islândia")]],
  [text("Se eu fosse um bicho, seria…"), [text("Gato"), text("Cachorro"), text("Preguiça"), text("Coruja")]],
  [text("Meu tipo de filme é…"), [text("Terror"), text("Comédia"), text("Romance"), text("Ação")]],
  [text("Eu funciono melhor…"), [text("De manhã cedo"), text("De tarde"), text("De noite"), text("Só depois do café")]],
];

export const DEFAULT_TITLE = text("Quanto você me conhece?");

export const readyQuestions = (): FriendsQuestion[] =>
  READY.map(([ask, options], n) => ({ id: `pronta-${n}`, text: say(ask), options: options.map((option, i) => ({ id: `o${i}`, text: say(option) })), right: "" }));
