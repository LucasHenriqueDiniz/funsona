// Everything that is said in the demonstration. All of it is made up.

export const CONVERSATION: { id: string; who: string; hours: number; likes: number; content: string; parent?: string }[] = [
  { id: "c1", who: "marinaprado", hours: 0.4, likes: 14, content: "Deu Mercy, e eu só jogo de Mercy. Me senti observada." },
  { id: "c1a", who: "caiodz", hours: 0.3, likes: 5, content: "Eu tirei Reaper e jogo de Lúcio, então alguém aqui respondeu mentindo.", parent: "c1" },
  { id: "c1b", who: "marinaprado", hours: 0.2, likes: 2, content: "Foi você 😂", parent: "c1" },
  { id: "c2", who: "igor_", hours: 3, likes: 0, content: "certeiro demais" },
  { id: "c3", who: "leonardo.m", hours: 9, likes: 8, content: "Fiz com o meu irmão do lado e a gente discutiu cada pergunta. Ele jurava que eu ia tirar Reinhardt porque eu entro na frente em tudo, e eu achava que ia dar Zenyatta porque no jogo eu fico quieto atrás e só curo.\n\nDeu Winston. Ele riu cinco minutos.\n\nRelendo o resultado, faz sentido: a parte de explicar tudo para o grupo antes de agir sou eu inteiro. A pergunta 6 é a melhor, porque nenhuma resposta parece certa e você acaba marcando a verdadeira. Só acho que podia ter mais uma opção para quem prefere não escolher lado nenhum." },
  { id: "c3a", who: "site", hours: 8, likes: 11, content: "Valeu, Leonardo! Vou pensar nessa opção para a pergunta 6.", parent: "c3" },
  { id: "c4", who: "duda.reis", hours: 26, likes: 6, content: "Mandei no grupo da faculdade e ninguém tirou o mesmo que eu. Somos sete." },
  { id: "c5", who: "entrou", hours: 30, likes: 1, content: "Refiz mudando duas respostas e virei outra pessoa. Faz sentido." },
  { id: "c6", who: "sofiaaa", hours: 75, likes: 3, content: "Queria muito tirar D.Va, mas fui honesta." },
  { id: "c7", who: "pedrohq", hours: 200, likes: 0, content: "Bom." },
];

export const REPORTS = [
  { id: "d1", target_type: "comment", target_id: "c2", reporter_id: "p-juju", reason: "offense", details: null, hours: 26 },
  { id: "d2", target_type: "comment", target_id: "c2", reporter_id: null, reason: "spam", details: "Já postou a mesma coisa em outros três quizzes.", hours: 25 },
  { id: "d3", target_type: "quiz", target_id: "quiz-premium-de-exemplo", reporter_id: "p-nando", reason: "copy", details: "O texto é igual ao de outro site.", hours: 72 },
];

export const MESSAGE = { id: "m1", email: "exemplo@exemplo.com", message: "Oi! No quiz de Overwatch, a pergunta 4 repete uma resposta. Dá para arrumar?" };

const options = (texts: [string, string][]) => texts.map(([text, outcome_key], i) => ({ id: `o${i}`, text, outcome_key }));
/** In the format that the editor opens whole. The catalogue's own are older, and there it edits only the texts. */
export const EXAMPLE_CONTENT = {
  questions: [
    { id: "q1", text: "O despertador tocou. E agora?", options: options([["Já estava de pé", "manha"], ["Mais cinco minutos", "tarde"], ["Que despertador?", "noite"]]) },
    { id: "q2", text: "Onde você rende mais?", options: options([["Na rua, com sol", "manha"], ["Numa mesa com café", "tarde"], ["No quarto, em silêncio", "noite"]]) },
    { id: "q3", text: "Qual convite você aceita na hora?", options: options([["Café na padaria", "manha"], ["Cinema às quatro", "tarde"], ["Show que começa tarde", "noite"]]) },
  ],
  outcomes: [
    { key: "manha", title: "Manhã", description: "Você resolve o dia antes do almoço e ainda sobra tempo." },
    { key: "tarde", title: "Tarde", description: "Você engrena devagar e, quando engrena, ninguém para." },
    { key: "noite", title: "Noite", description: "Suas melhores ideias chegam quando a casa já dormiu." },
  ],
};
