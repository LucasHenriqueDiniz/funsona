/** Lowercase, without accents, and with one space around and between the words. */
const words = (text: string) =>
  ` ${text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/**
 * Whether `texts` have every word of `search` between them, in any order: "voce naruto" finds
 * "Naruto: quem é você?". A word matches from its start ("hero" finds "heróis"), except a word of one or
 * two letters, which must be whole: "C++" would otherwise find every text with a word in "c".
 */
export function matchesSearch(search: string, texts: (string | null | undefined)[]): boolean {
  const text = texts.filter(Boolean).join(" ");
  const wanted = words(search).trim();
  // Only symbols, such as an emoji: compare them as typed.
  if (!wanted) return text.includes(search.trim());
  const found = words(text);
  return wanted.split(" ").every((word) => found.includes(word.length > 2 ? ` ${word}` : ` ${word} `));
}
