import { PUBLIC_API_ORIGIN } from "@/lib/public-env";
import { say } from "@/lib/say";

/** A result ready to send: the words, the link and, when the browser could draw it, the picture. */
export interface SharedResult {
  text: string;
  url: string;
  image: File | null;
}

export function resultMessage(quiz: { title: string; slug: string }, resultTitle: string): Pick<SharedResult, "text" | "url"> {
  return {
    text: say("Joguei \"{0}\" no FunSona e meu resultado foi: {1}", quiz.title, resultTitle),
    url: `${window.location.origin}/quiz/${quiz.slug}`,
  };
}

/** A picture the canvas may read back. Null when it cannot be loaded, and the card is drawn without it. */
export async function loadForCanvas(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return null;
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url.replace(/^https:\/\/api\.funsona\.com(?=\/media\/)/, PUBLIC_API_ORIGIN);
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/** Splits a text into lines that fit the width, in the font the canvas has set. */
export function wrapText(canvas: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && canvas.measureText(longer).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return line ? [...lines, line] : lines;
}

/** The same number of lines, as even as they can be: no word alone on the last one. */
export function balanceText(canvas: CanvasRenderingContext2D, text: string, width: number): string[] {
  let lines = wrapText(canvas, text, width);
  for (let narrower = width - 20; narrower > width / 2; narrower -= 20) {
    const next = wrapText(canvas, text, narrower);
    if (next.length > lines.length || next.some((line) => canvas.measureText(line).width > narrower)) break;
    lines = next;
  }
  return lines;
}

/** 1080 x 1350, the tallest picture Instagram and WhatsApp show whole in a chat or a feed. */
export async function drawShareImage(
  draw: (canvas: CanvasRenderingContext2D, width: number, height: number) => Promise<void>,
): Promise<File | null> {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const context = canvas.getContext("2d");
  if (!context) return null;
  try {
    await document.fonts.ready;
    await draw(context, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    return blob && new File([blob], say("meu-resultado-funsona.jpg"), { type: "image/jpeg" });
  } catch {
    return null;
  }
}

/** Whether the device has its own share sheet. A computer that has one still gets the buttons, which say more. */
export const hasShareSheet = () => typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;

/** Opens the device's share sheet, with the picture when it takes files. A closed sheet is not an error. */
export async function openShareSheet({ text, url, image }: SharedResult): Promise<void> {
  const files = image ? [image] : [];
  const withPicture = files.length > 0 && navigator.canShare?.({ files });
  try {
    // With a file, some apps drop `url`: the link goes in the text.
    await navigator.share(withPicture ? { text: `${text}\n${url}`, files } : { text, url });
  } catch (error) {
    if ((error as Error).name !== "AbortError") throw error;
  }
}

export const whatsappLink = ({ text, url }: Pick<SharedResult, "text" | "url">) =>
  `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;
