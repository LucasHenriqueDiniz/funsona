// The places the site's own pages happen in. They are covers of the editorial catalogue, so each one has its smaller
// copies and its hue (lib/picture.ts).
const cover = (slug: string, id: string) => `https://api.funsona.com/media/quiz-images/editorial/${slug}/cover-${id}.webp`;

export const SCENES = {
  /** Islands floating among waterfalls and light. */
  islands: cover("qual-personagem-de-genshin-impact-e-voce-teste-divertido-e-rapido", "8cd6cc43dd"),
  /** A room with cushions on the floor and a string of lamps. */
  room: cover("teste-de-personalidade-divertido-e-revelador-3", "3c3b8a8117"),
  /** A ship over the clouds, at night. */
  ship: cover("qual-personagem-do-peter-pan-da-disney-voce-e", "47cf4314d8"),
  /** A tower at dawn, seen from a cliff where somebody left a backpack. */
  tower: cover("qual-personagem-e-mais-parecido-com-voce", "c8591b82b9"),
  /** A village with lit lanterns. */
  village: cover("qual-personagem-de-naruto-e-a-sua-alma-gemea", "fad6f3a95f"),
  /** An empty street in the fog. */
  street: cover("qual-personagem-de-resident-evil-4-voce-e-teste-de-personalidade", "9fbfda02db"),
  /** Shelves up to the ceiling and an open book. */
  library: cover("qual-personagem-de-harry-potter-e-sua-alma-gemea-descubra-aqui", "266c1db044"),
  /** Fireworks over a castle. */
  castle: cover("qual-personagem-disney-e-sua-alma-gemea", "50822dd567"),
  /** A stadium at night. */
  stadium: cover("qual-time-da-nfl-voce-e-descubra-seu-time-ideal-da-nfl", "a12e822e88"),
  /** A map, a sword and candles on a table. */
  table: cover("que-arma-voce-tem-descubra-sua-arma-interior", "b93299dbce"),
} as const;

/** Where the quizzes for friends happen. */
export const FRIENDS_PLACE = SCENES.village;

const GUIDE_SCENES: Record<string, string> = {
  "como-funciona-a-pontuacao-dos-quizzes": SCENES.table,
  "as-contas-por-tras-de-um-resultado": SCENES.castle,
  "como-criar-um-bom-quiz-de-personalidade": SCENES.tower,
  "categorias-de-quiz-mais-populares-explicadas": SCENES.islands,
  "personagem-rival-ou-par": SCENES.village,
  "testes-de-relacionamento-o-que-medem": SCENES.room,
  "how-quiz-scoring-works": SCENES.table,
  "how-to-create-a-good-personality-quiz": SCENES.tower,
};

export const guideScene = (slug: string) => GUIDE_SCENES[slug] ?? SCENES.library;
