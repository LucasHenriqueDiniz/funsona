// What a person can wear: on their profile, in the comments and in the ranking. How each one looks is in
// apps/web/src/styles/cosmetics.css, under the same id.
//
// None of it changes XP or position. An item opens by itself, by a level, by an achievement or with Premium.

export const COSMETIC_SLOTS = ["banner", "frame", "name", "comment"] as const;
export type CosmeticSlot = (typeof COSMETIC_SLOTS)[number];

export type Unlock = { by: "start" } | { by: "level"; level: number } | { by: "achievement"; slug: string } | { by: "premium" };

export interface Cosmetic {
  id: string;
  slot: CosmeticSlot;
  name: string;
  unlock: Unlock;
}

const start: Unlock = { by: "start" };
const premium: Unlock = { by: "premium" };
const level = (level: number): Unlock => ({ by: "level", level });
const achievement = (slug: string): Unlock => ({ by: "achievement", slug });

export const COSMETICS: readonly Cosmetic[] = [
  { slot: "banner", id: "cena", name: "Vila", unlock: start },
  { slot: "banner", id: "noite", name: "Noite", unlock: start },
  { slot: "banner", id: "poente", name: "Pôr do sol", unlock: level(2) },
  { slot: "banner", id: "mata", name: "Mata", unlock: level(3) },
  { slot: "banner", id: "mar", name: "Maré", unlock: level(5) },
  { slot: "banner", id: "gibi", name: "Gibi", unlock: achievement("quizzes_10") },
  { slot: "banner", id: "brasa", name: "Brasa", unlock: achievement("streak_7") },
  { slot: "banner", id: "aurora", name: "Aurora", unlock: premium },
  { slot: "banner", id: "constelacao", name: "Constelação", unlock: premium },
  { slot: "banner", id: "neon", name: "Estrada neon", unlock: premium },
  { slot: "banner", id: "petalas", name: "Pétalas", unlock: premium },
  { slot: "banner", id: "lava", name: "Lava", unlock: premium },
  { slot: "banner", id: "holo", name: "Holográfico", unlock: premium },

  { slot: "frame", id: "nenhuma", name: "Sem moldura", unlock: start },
  { slot: "frame", id: "fio", name: "Fio duplo", unlock: level(2) },
  { slot: "frame", id: "costura", name: "Costura", unlock: level(4) },
  { slot: "frame", id: "louro", name: "Louros", unlock: achievement("quizzes_50") },
  { slot: "frame", id: "orbita", name: "Órbita", unlock: premium },
  { slot: "frame", id: "prisma", name: "Prisma", unlock: premium },
  { slot: "frame", id: "coroa", name: "Coroa", unlock: premium },
  { slot: "frame", id: "pulso", name: "Pulso", unlock: premium },
  { slot: "frame", id: "pixel", name: "Pixel", unlock: premium },

  { slot: "name", id: "padrao", name: "Padrão", unlock: start },
  { slot: "name", id: "menta", name: "Menta", unlock: level(2) },
  { slot: "name", id: "coral", name: "Coral", unlock: level(3) },
  { slot: "name", id: "ceu", name: "Céu", unlock: level(5) },
  { slot: "name", id: "ouro", name: "Ouro", unlock: premium },
  { slot: "name", id: "arcoiris", name: "Arco-íris", unlock: premium },
  { slot: "name", id: "fogo", name: "Fogo", unlock: premium },

  { slot: "comment", id: "padrao", name: "Padrão", unlock: start },
  { slot: "comment", id: "bilhete", name: "Bilhete", unlock: level(2) },
  { slot: "comment", id: "costurado", name: "Costurado", unlock: level(4) },
  { slot: "comment", id: "quadrinho", name: "Quadrinho", unlock: premium },
  { slot: "comment", id: "letreiro", name: "Letreiro", unlock: premium },
  { slot: "comment", id: "vidro", name: "Vitral", unlock: premium },
];

/** What a person wears: the id of one item for each slot. */
export type Outfit = Record<CosmeticSlot, string>;

export const DEFAULT_OUTFIT: Outfit = { banner: "cena", frame: "nenhuma", name: "padrao", comment: "padrao" };

export const cosmetic = (slot: CosmeticSlot, id: string) => COSMETICS.find((item) => item.slot === slot && item.id === id);

export interface Wearer {
  level: number;
  is_premium: boolean;
  /** Slugs of the achievements already earned. */
  achievements: readonly string[];
}

export function canWear({ unlock }: Cosmetic, who: Wearer): boolean {
  switch (unlock.by) {
    case "start":
      return true;
    case "level":
      return who.level >= unlock.level;
    case "achievement":
      return who.achievements.includes(unlock.slug);
    case "premium":
      return who.is_premium;
  }
}

/** The outfit without what the person may no longer wear, such as a Premium item after the subscription ended. */
export function wearable(outfit: Partial<Outfit> | null | undefined, who: Wearer): Outfit {
  const worn = { ...DEFAULT_OUTFIT };
  for (const slot of COSMETIC_SLOTS) {
    const item = outfit?.[slot] ? cosmetic(slot, outfit[slot]) : undefined;
    if (item && canWear(item, who)) worn[slot] = item.id;
  }
  return worn;
}
