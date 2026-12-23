import type { QuizTally } from "@funsona/shared";

// Made-up quizzes for the demonstration, one of each new kind. The pictures are the middle of result pictures of the
// site's own catalogue.

const picture = (name: string) => new URL(`/demo/${name}.webp`, import.meta.env.DEV ? "http://localhost:4324" : "https://visual-b-logado.funsona-web.pages.dev").href;
const cover = (slug: string, id: string) => `https://api.funsona.com/media/quiz-images/editorial/${slug}/cover-${id}.webp`;

const duel = (id: string, text: string, a: [string, string?], b: [string, string?], votes: [number, number]) => ({
  question: { id, text, image_url: null, options: [a, b].map(([label, image], i) => ({ id: "ab"[i], text: label, image_url: image ? picture(image) : null })) },
  tally: { a: votes[0], b: votes[1] },
});
const DUELS = [
  duel("d1", "Nas férias", ["Praia", "praia"], ["Serra", "serra"], [812, 421]),
  duel("d2", "Para passear", ["Centro da cidade", "centro"], ["Cachoeira", "cachoeira"], [365, 861]),
  duel("d3", "No jantar", ["Sushi", "sushi"], ["Lámen", "lamen"], [640, 583]),
  duel("d4", "Na batata frita", ["Ketchup", "ketchup"], ["Maionese", "maionese"], [702, 517]),
  duel("d5", "Para responder um amigo", ["Áudio de dois minutos"], ["Texto com três palavras"], [148, 1066]),
  duel("d6", "Com uma semana livre", ["Parque de diversões", "parque"], ["Cruzeiro", "cruzeiro"], [771, 440]),
];

const CITIES: [string, string, [string, string, string]][] = [
  ["Lisboa", "cidade-lisboa", ["Porto", "Barcelona", "Salvador"]],
  ["Osaka", "cidade-osaka", ["Tóquio", "Seul", "Xangai"]],
  ["Nova York", "cidade-nova-york", ["Chicago", "São Paulo", "Toronto"]],
  ["Cidade do Cabo", "cidade-do-cabo", ["Rio de Janeiro", "Sydney", "Honolulu"]],
  ["Viena", "cidade-viena", ["Paris", "Praga", "Budapeste"]],
  ["Florianópolis", "cidade-floripa", ["São Francisco", "Vitória", "Lisboa"]],
];

const FLAVOURS: [string, string | null, number[]][] = [
  ["Tradicional", "tradicional", [402, 310, 120, 30, 9]],
  ["Creme e cebola", "cebola", [288, 351, 160, 60, 22]],
  ["Churrasco", "churrasco", [240, 330, 210, 70, 25]],
  ["Sal e vinagre", "sal", [96, 120, 190, 240, 226]],
  ["Queijo e cebola", "queijo", [310, 322, 170, 52, 18]],
  ["Jalapeño", "jalapeno", [120, 201, 262, 190, 101]],
  ["Trufa com parmesão", "trufa", [201, 260, 230, 121, 60]],
  ["Pimenta com limão", "limao", [142, 230, 281, 150, 70]],
  ["Presunto", null, [60, 140, 290, 250, 131]],
  ["Feijoada", null, [44, 80, 160, 260, 328]],
];

const GAMES: Record<string, object> = {
  "isso-ou-aquilo-de-exemplo": {
    type: "DUEL",
    title: "Isso ou aquilo: fim de semana",
    description: "Seis escolhas rápidas para descobrir se você pensa como todo mundo.",
    cover_url: cover("teste-de-personalidade-divertido-e-revelador-3", "3c3b8a8117"),
    content: { questions: DUELS.map(({ question }) => question) },
  },
  "adivinhe-a-imagem-de-exemplo": {
    type: "GUESS",
    title: "Que cidade aparece aqui?",
    description: "A imagem aparece aos poucos. Quanto antes você acertar, mais pontos leva.",
    cover_url: cover("qual-personagem-do-peter-pan-da-disney-voce-e", "47cf4314d8"),
    content: {
      reveal: "tiles",
      questions: CITIES.map(([name, image, wrong], i) => ({
        id: `cidade-${i}`,
        text: "Que cidade é essa?",
        image_url: picture(image),
        options: [{ id: "certa", text: name, is_correct: true }, ...wrong.map((text, n) => ({ id: `errada-${n}`, text, is_correct: false }))],
      })),
    },
  },
  "tier-list-de-exemplo": {
    type: "TIER",
    title: "O melhor sabor de batata frita",
    description: "Arrume os sabores de S a D e mande para quem vai discordar.",
    cover_url: cover("que-arma-voce-tem-descubra-sua-arma-interior", "b93299dbce"),
    content: { questions: [], items: FLAVOURS.map(([text, image], i) => ({ id: `sabor-${i}`, text, image_url: image && picture(image) })) },
  },
};

const TALLIES: Record<string, QuizTally> = {
  "isso-ou-aquilo-de-exemplo": Object.fromEntries(DUELS.map(({ question, tally }) => [question.id, tally])),
  "tier-list-de-exemplo": Object.fromEntries(FLAVOURS.map(([, , votes], i) => [`sabor-${i}`, Object.fromEntries([..."SABCD"].map((tier, t) => [tier, votes[t]]))])),
};

export const gameQuiz = (slug: string, author: { id: string }) =>
  GAMES[slug] && {
    id: slug,
    slug,
    author_id: author.id,
    author,
    ads_eligible: false,
    status: "PUBLISHED",
    language: "pt",
    tags: ["personality"],
    intro_content: { context: "Um quiz inventado, só para mostrar este tipo." },
    likes_count: 3,
    attempts_count: 12,
    created_at: "2026-12-10T12:00:00.000Z",
    updated_at: "2026-12-10T12:00:00.000Z",
    ...GAMES[slug],
  };
export const gameTally = (slug: string) => TALLIES[slug];
