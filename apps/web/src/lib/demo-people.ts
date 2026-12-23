// The invented people of the demonstration. Their pictures are drawn here, from a few shapes: no real person is in them.
import type { Outfit, PlayerLook } from "@funsona/shared";

interface Drawing { bg: string; skin: string; hair: string; shirt: string; cut: 0 | 1 | 2 | 3 | 4 | 5; glasses?: boolean; beard?: boolean; smile?: boolean }

const HAIR = [
  // Short, parted.
  `<path d="M27 47c-2-20 9-29 24-29 14 0 24 8 23 28-3-7-8-11-13-13-10 3-24 1-28 2-3 3-5 7-6 12Z"/>`,
  // Long.
  `<path d="M25 78c-3-13 0-25 1-35 1-17 11-26 24-26s24 9 25 26c1 10 4 22 1 35l-11 2V44c-9-1-19-5-24-10-3 6-8 10-14 12v34Z"/>`,
  // Curls.
  `<g><circle cx="32" cy="34" r="10"/><circle cx="43" cy="25" r="11"/><circle cx="57" cy="24" r="11"/><circle cx="68" cy="33" r="10"/><circle cx="73" cy="45" r="7"/><circle cx="27" cy="45" r="7"/><path d="M30 40c10-8 30-8 40 0v-8H30Z"/></g>`,
  // A bun.
  `<path d="M27 48c-2-21 9-30 23-30s25 9 23 30c-4-9-10-14-23-14s-19 5-23 14Z"/><circle cx="50" cy="13" r="9"/>`,
  // Shaved.
  `<path d="M29 42c0-15 9-23 21-23s21 8 21 23c-5-8-10-11-21-11s-16 3-21 11Z" opacity=".75"/>`,
  // Fringe to the shoulders.
  `<path d="M24 66c-1-9 0-17 1-24 2-17 12-25 25-25s23 8 25 25c1 7 2 15 1 24l-9 1V45H33v22Z"/><path d="M31 46c0-10 6-15 19-15s19 5 19 15Z"/>`,
];

function draw({ bg, skin, hair, shirt, cut, glasses, beard, smile }: Drawing) {
  const back = cut === 1 || cut === 5 ? `<g fill="${hair}">${HAIR[cut]}</g>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="${bg}"/>${back}<path d="M14 100c2-19 16-26 36-26s34 7 36 26Z" fill="${shirt}"/><path d="M42 66h16v12c-4 5-12 5-16 0Z" fill="${skin}"/><path d="M42 69c5 4 11 4 16 0v4c-5 4-11 4-16 0Z" fill="#000" opacity=".12"/><ellipse cx="50" cy="49" rx="19.5" ry="23" fill="${skin}"/>${beard ? `<path d="M31 52c1 14 8 22 19 22s18-8 19-22c-4 6-8 8-19 8s-15-2-19-8Z" fill="${hair}"/>` : ""}<g fill="#20182b"><circle cx="42.5" cy="49" r="2.3"/><circle cx="57.5" cy="49" r="2.3"/></g>${glasses ? `<g fill="none" stroke="#20182b" stroke-width="1.8"><circle cx="42.5" cy="49" r="6.5"/><circle cx="57.5" cy="49" r="6.5"/><path d="M49 48h2"/></g>` : ""}<path d="${smile ? "M43 59c3 5 11 5 14 0Z" : "M44 60c3 2.5 9 2.5 12 0"}" fill="${smile ? "#fff" : "none"}" stroke="#20182b" stroke-width="${smile ? 1.2 : 1.8}" stroke-linecap="round" stroke-linejoin="round"/><g fill="${hair}">${cut === 1 ? `<path d="M29 46c1-14 8-22 21-22 14 0 20 8 21 22-9-1-18-4-23-9-4 5-11 8-19 9Z"/>` : cut === 5 ? `<path d="M30 45c0-13 7-20 20-20s20 7 20 20c-12-3-28-3-40 0Z"/>` : HAIR[cut]}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const P = (handle: string, display_name: string, level: number, drawing: Drawing | null, is_premium = false, outfit: Partial<Outfit> | null = null): PlayerLook => ({
  handle, display_name, level, is_premium, outfit, avatar_url: drawing && draw(drawing),
});

export const CROWD: PlayerLook[] = [
  P("bia.lima", "Beatriz Lima", 11, { bg: "#ffb38a", skin: "#8d5a3c", hair: "#2a1a14", shirt: "#2f6f7e", cut: 2, smile: true }, true, { banner: "aurora", frame: "prisma", name: "arcoiris", comment: "vidro" }),
  P("rafa_ss", "Rafael Sousa", 10, { bg: "#a9d6e5", skin: "#f0c7a2", hair: "#5b3a1e", shirt: "#c2453b", cut: 0, beard: true }, false, { banner: "mar", frame: "louro" }),
  P("juju", "Júlia Nakamura", 9, { bg: "#e9c7f0", skin: "#f3d2b3", hair: "#1c1a24", shirt: "#f2b632", cut: 5, glasses: true }),
  P("caiodz", "Caio", 9, { bg: "#cfe8b5", skin: "#6b4226", hair: "#17110e", shirt: "#6a48f5", cut: 4, smile: true }, true, { banner: "neon", frame: "orbita", name: "ouro", comment: "letreiro" }),
  P("marinaprado", "Marina Prado", 8, { bg: "#ffd98a", skin: "#e8b48c", hair: "#a5431f", shirt: "#28594a", cut: 1, smile: true }, false, { name: "coral", frame: "fio" }),
  P("tio_beto", "Beto", 7, null),
  P("duda.reis", "Duda Reis", 7, { bg: "#ffc2cf", skin: "#c98a5e", hair: "#3b2318", shirt: "#ffffff", cut: 3 }, true, { banner: "petalas", frame: "pulso", name: "ouro", comment: "vidro" }),
  P("leonardo.m", "Leonardo Magalhães de Albuquerque", 6, { bg: "#b9c4ff", skin: "#f3cfae", hair: "#c9a24a", shirt: "#22304f", cut: 0, glasses: true }),
  P("sofiaaa", "Sofia", 6, { bg: "#bff0de", skin: "#f5d5bd", hair: "#d8693a", shirt: "#7a2f5a", cut: 1 }, false, { banner: "gibi", frame: "costura", comment: "bilhete" }),
  P("igor_", "Igor", 5, null, true, { banner: "lava", frame: "coroa", name: "fogo", comment: "quadrinho" }),
  P("thaiscosta", "Thaís Costa", 5, { bg: "#ffe3b0", skin: "#7a4a2e", hair: "#20130e", shirt: "#e2574c", cut: 3, smile: true, glasses: true }),
  P("nando", "Fernando", 4, { bg: "#d6dbe6", skin: "#dba67c", hair: "#2b2b31", shirt: "#3f8f5b", cut: 4, beard: true }, false, { banner: "mata" }),
  P("lari.x", "Larissa", 4, { bg: "#f7b7d8", skin: "#f1c9a5", hair: "#5a2a82", shirt: "#1f2440", cut: 5, smile: true }),
  P("pedrohq", "Pedro Henrique", 4, null),
  P("ana_clara", "Ana Clara", 3, { bg: "#c9f0ff", skin: "#a86b45", hair: "#1f1511", shirt: "#ff9f43", cut: 2, glasses: true }),
];
export const person = (handle: string) => CROWD.find((one) => one.handle === handle)!;

/** The same people, all of them Premium: ten in a row, to see whether the list still reads. */
const SETS: Partial<Outfit>[] = [
  { banner: "aurora", frame: "prisma", name: "arcoiris" }, { banner: "neon", frame: "orbita", name: "ouro" }, { banner: "holo", frame: "pixel", name: "arcoiris" },
  { banner: "lava", frame: "coroa", name: "fogo" }, { banner: "constelacao", frame: "orbita", name: "ouro" }, { banner: "petalas", frame: "pulso", name: "padrao" },
];
export const ALL_PREMIUM = CROWD.map((one, i) => ({ ...one, is_premium: true, outfit: SETS[i % SETS.length] }));
