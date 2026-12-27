// What people look for in each part of the year, by the tag of the quizzes about it. The home opens with them. The days are MM-DD,
// both included. Carnival moves: in 2027 it ends on February 9.
const SEASONS = [
  { tag: "Ano Novo", from: "12-20", to: "01-02" },
  { tag: "Carnaval", from: "01-15", to: "02-10" },
];

/** The tag of the season it is in Brazil, or nothing. */
export function seasonTag(now = new Date()): string | undefined {
  // Sweden writes a date as 2026-12-27.
  const day = now.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(5);
  return SEASONS.find(({ from, to }) => (from <= to ? from <= day && day <= to : from <= day || day <= to))?.tag;
}
