import { cleanNickname, FRIENDS, nicknameProblem } from "@funsona/shared";

// The nicknames of the friends mode show on a board that anybody with the link reads. This refuses the words that are only there to
// offend. What gets past it, the author deletes or somebody reports.

/** Refused wherever they are in the nickname: no ordinary name has them inside. */
const INSIDE = ["caralh", "buceta", "bucet", "xoxota", "piroca", "punhet", "boquet", "arrombad", "vagabund", "viadinh", "viadao", "putaria", "putinha", "foder", "fodase", "fodid", "cuzao", "cuzinh", "estupr", "pedofil", "nazis", "hitler", "macaquinh", "fuck", "nigger", "nigga", "faggot", "whore", "bitch", "pornhub", "xvideos", "onlyfans", "suicid"];
/** Refused only as a whole word, or as the whole nickname: "Marcus" has "cu". What friends call each other with affection, such as
 *  "Gordo", and surnames, such as "Pinto", are not here. */
const WHOLE = ["cu", "cus", "puta", "putas", "puto", "putos", "porra", "merda", "bosta", "viado", "viados", "bicha", "sapatao", "traveco", "piranha", "corno", "corna", "otario", "otaria", "idiota", "imbecil", "retardado", "retardada", "burro", "burra", "macaco", "macaca", "nojento", "nojenta", "fdp", "pqp", "vsf", "vtnc", "tnc", "krl", "penis", "vagina", "sexo", "porno", "tarado", "tarada", "maconha", "cocaina", "shit", "dick", "cock", "pussy", "cunt", "slut", "rape", "nazi"];

const LETTERS: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };
/** The letters under the accents and the numbers: "C4r4lh0" reads "caralho". */
const plain = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[013457@$!]/g, (sign) => LETTERS[sign]);

export function isOffensive(name: string): boolean {
  const words = plain(name).split(/[^a-z]+/).filter(Boolean);
  // The same letter many times, and one word cut in pieces: "puuuta", "p u t a".
  const once = (text: string) => text.replace(/(.)\1+/g, "$1");
  const joined = words.join("");
  return (
    [joined, once(joined)].some((text) => INSIDE.some((word) => text.includes(word) || text.includes(once(word)))) ||
    [...words, joined].some((word) => WHOLE.includes(word) || (/(.)\1{2,}/.test(word) && WHOLE.some((bad) => once(bad) === once(word))))
  );
}

/** What is wrong with a nickname, in words for who typed it. Null when it can be used. */
export const nicknameRefusal = (raw: string): string | null => nicknameProblem(raw) ?? (isOffensive(cleanNickname(raw)) ? "Esse apelido não pode. Escolha outro." : null);

/** The nickname, or the first free one after it: "Bia", "Bia 2". */
export function freeNickname(raw: string, taken: string[]): string {
  const name = cleanNickname(raw);
  const used = new Set(taken.map((other) => other.toLocaleLowerCase("pt-BR")));
  let free = name;
  for (let n = 2; used.has(free.toLocaleLowerCase("pt-BR")); n++) free = `${[...name].slice(0, FRIENDS.nickname - ` ${n}`.length).join("").trimEnd()} ${n}`;
  return free;
}
