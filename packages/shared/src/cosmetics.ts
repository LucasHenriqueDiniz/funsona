// What a person can wear: on their profile, in the comments and in the ranking. How each one looks is in
// apps/web/src/styles/cosmetics.css, under the same id.
//
// None of it changes XP or position. An item is everybody's from the start, opens by playing or is Premium.

export const COSMETIC_SLOTS = ["banner", "frame", "name", "comment"] as const;
export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

/** What the API counts about a person. The achievements ask for the same things, by these names. */
export type Counted = "quiz_count" | "xp" | "streak" | "quiz_created" | "likes_received";
export type Counts = Record<Counted, number>;

export type Unlock = { by: "start" } | { by: "goal"; of: Counted; need: number } | { by: "premium" };

export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  unlock: Unlock;
}

const start: Unlock = { by: "start" };
const premium: Unlock = { by: "premium" };
const goal = (of: Counted, need: number): Unlock => ({ by: "goal", of, need });
const plays = (need: number) => goal("quiz_count", need);

// A new account has one piece in each slot. The quizzes played open the others one at a time, close together at first and
// further apart later, and the other goals come in between.
export const COSMETICS: readonly Cosmetic[] = [
  { slot: "banner", id: "cena", name: "Vila", unlock: start },
  { slot: "banner", id: "noite", name: "Noite", unlock: plays(5) },
  { slot: "banner", id: "cor", name: "Sua cor", unlock: plays(30) },
  { slot: "banner", id: "poente", name: "Pôr do sol", unlock: plays(2) },
  { slot: "banner", id: "mata", name: "Mata", unlock: goal("xp", 250) },
  { slot: "banner", id: "mar", name: "Maré", unlock: plays(10) },
  { slot: "banner", id: "gibi", name: "Gibi", unlock: goal("xp", 500) },
  { slot: "banner", id: "brasa", name: "Brasa", unlock: goal("streak", 7) },
  { slot: "banner", id: "aurora", name: "Aurora", unlock: premium },
  { slot: "banner", id: "constelacao", name: "Constelação", unlock: premium },
  { slot: "banner", id: "neon", name: "Estrada neon", unlock: premium },
  { slot: "banner", id: "petalas", name: "Pétalas", unlock: premium },
  { slot: "banner", id: "lava", name: "Lava", unlock: premium },
  { slot: "banner", id: "holo", name: "Holográfico", unlock: premium },

  { slot: "frame", id: "nenhuma", name: "Sem moldura", unlock: start },
  { slot: "frame", id: "aro", name: "Aro da sua cor", unlock: plays(1) },
  { slot: "frame", id: "fio", name: "Fio duplo", unlock: goal("streak", 3) },
  { slot: "frame", id: "costura", name: "Costura", unlock: plays(7) },
  { slot: "frame", id: "louro", name: "Louros", unlock: plays(50) },
  { slot: "frame", id: "orbita", name: "Órbita", unlock: premium },
  { slot: "frame", id: "prisma", name: "Prisma", unlock: premium },
  { slot: "frame", id: "coroa", name: "Coroa", unlock: premium },
  { slot: "frame", id: "pulso", name: "Pulso", unlock: premium },
  { slot: "frame", id: "pixel", name: "Pixel", unlock: premium },

  { slot: "name", id: "padrao", name: "Padrão", unlock: start },
  { slot: "name", id: "cor", name: "Sua cor", unlock: plays(3) },
  { slot: "name", id: "menta", name: "Menta", unlock: plays(15) },
  { slot: "name", id: "coral", name: "Coral", unlock: goal("xp", 1000) },
  { slot: "name", id: "ceu", name: "Céu", unlock: goal("likes_received", 5) },
  { slot: "name", id: "ouro", name: "Ouro", unlock: premium },
  { slot: "name", id: "arcoiris", name: "Arco-íris", unlock: premium },
  { slot: "name", id: "fogo", name: "Fogo", unlock: premium },

  { slot: "comment", id: "padrao", name: "Padrão", unlock: start },
  { slot: "comment", id: "cor", name: "Sua cor", unlock: plays(4) },
  { slot: "comment", id: "bilhete", name: "Bilhete", unlock: plays(20) },
  { slot: "comment", id: "costurado", name: "Costurado", unlock: goal("quiz_created", 1) },
  { slot: "comment", id: "quadrinho", name: "Quadrinho", unlock: premium },
  { slot: "comment", id: "letreiro", name: "Letreiro", unlock: premium },
  { slot: "comment", id: "vidro", name: "Vitral", unlock: premium },
];

/** The colours a person can have as their own, with the OKLCH hue of each. They are everybody's, from the start. */
export const COLOURS = {
  violeta: { name: "Violeta", hue: 285 },
  azul: { name: "Azul", hue: 245 },
  agua: { name: "Água", hue: 190 },
  verde: { name: "Verde", hue: 145 },
  dourado: { name: "Dourado", hue: 85 },
  laranja: { name: "Laranja", hue: 50 },
  vermelho: { name: "Vermelho", hue: 20 },
  rosa: { name: "Rosa", hue: 345 },
} as const;
export type ColourId = keyof typeof COLOURS;
export const COLOUR_IDS = Object.keys(COLOURS) as ColourId[];

/** The person's colour. Who has not chosen one gets it from the handle, so a list is not all of the same colour and
 *  nobody changes colour from one page to the next. */
export function colourOf({ handle, outfit }: { handle: string; outfit?: Partial<Outfit> | null }): ColourId {
  if (outfit?.colour && outfit.colour in COLOURS) return outfit.colour;
  const sum = [...handle].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) >>> 0, 7);
  return COLOUR_IDS[sum % COLOUR_IDS.length];
}

/** What a person wears: the id of one item for each slot, and their colour. */
export type Outfit = Record<CosmeticSlot, string> & { colour?: ColourId };

export const DEFAULT_OUTFIT: Outfit = { banner: "cena", frame: "nenhuma", name: "padrao", comment: "padrao" };

export const cosmetic = (slot: CosmeticSlot, id: string) => COSMETICS.find((item) => item.slot === slot && item.id === id);

/** How a piece is kept in the database, and named in what the API answers. */
export const pieceKey = ({ slot, id }: Cosmetic) => `${slot}:${id}`;
export const pieceOf = (key: string) => COSMETICS.find((item) => pieceKey(item) === key);

export interface Wearer {
  is_premium: boolean;
  /** The pieces already opened, by pieceKey(). */
  opened: readonly string[];
}

export function canWear(item: Cosmetic, who: Wearer): boolean {
  switch (item.unlock.by) {
    case "start":
      return true;
    case "goal":
      return who.opened.includes(pieceKey(item));
    case "premium":
      return who.is_premium;
  }
}

/** The pieces that these counts open. */
export const piecesFor = (counts: Counts) => COSMETICS.filter(({ unlock }) => unlock.by === "goal" && counts[unlock.of] >= unlock.need);

/** The next piece that playing opens, by pieceKey(), and how far the person is. */
export interface NextPiece {
  piece: string;
  have: number;
  need: number;
}

/** Null when there is none left. */
export function nextPiece(counts: Counts, opened: readonly string[]): NextPiece | null {
  const have = counts.quiz_count;
  const ahead = COSMETICS.flatMap((item) => (item.unlock.by === "goal" && item.unlock.of === "quiz_count" && item.unlock.need > have && !opened.includes(pieceKey(item)) ? [{ piece: pieceKey(item), have, need: item.unlock.need }] : []));
  return ahead.sort((a, b) => a.need - b.need)[0] ?? null;
}

/** What a person opened, answered by the API. */
export interface OpenedPieces {
  opened: string[];
  /** The ones that opened just now, which nobody told them about yet. */
  fresh: string[];
  counts: Counts;
}

/** What the others see of a kept outfit: a Premium item shows only while the person is Premium. The other pieces were checked
 *  when it was kept, and nobody loses one. */
export function shownOutfit(outfit: Partial<Outfit>, isPremium: boolean): Partial<Outfit> {
  const locked = COSMETIC_SLOTS.filter((slot) => outfit[slot] && !isPremium && cosmetic(slot, outfit[slot])?.unlock.by === "premium");
  return Object.fromEntries(Object.entries(outfit).filter(([slot]) => !locked.includes(slot as CosmeticSlot)));
}

/** The outfit without what the person may no longer wear, such as a Premium item after the subscription ended. */
export function wearable(outfit: Partial<Outfit> | null | undefined, who: Wearer): Outfit {
  const worn: Outfit = { ...DEFAULT_OUTFIT };
  if (outfit?.colour && outfit.colour in COLOURS) worn.colour = outfit.colour;
  for (const slot of COSMETIC_SLOTS) {
    const item = outfit?.[slot] ? cosmetic(slot, outfit[slot]) : undefined;
    if (item && canWear(item, who)) worn[slot] = item.id;
  }
  return worn;
}
