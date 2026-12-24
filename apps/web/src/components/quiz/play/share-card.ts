import { coverPicture, medalPicture } from "@/lib/picture";
import { balanceText, loadForCanvas } from "@/lib/share-result";
import { hueOf, placeOf } from "@/lib/quiz-look";
import type { QuizPayload, QuizResult } from "./quiz-content";

const MARGIN = 72;

/** Draws a picture so that it covers a box, cut in the middle. */
export function drawCover(canvas: CanvasRenderingContext2D, picture: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
  const [w, h] = [width / scale, height / scale];
  canvas.drawImage(picture, (picture.naturalWidth - w) / 2, (picture.naturalHeight - h) / 2, w, h, x, y, width, height);
}

/** The place of the quiz behind everything. */
export async function drawPlace(canvas: CanvasRenderingContext2D, quiz: QuizPayload, width: number, height: number) {
  canvas.fillStyle = `oklch(0.155 0.035 ${hueOf(quiz)})`;
  canvas.fillRect(0, 0, width, height);
  const cover = placeOf(quiz);
  const place = await loadForCanvas(cover && coverPicture(cover, 1280));
  if (place) drawCover(canvas, place, 0, 0, width, height);
}

/** The logo and the address, at the bottom left. */
export async function drawAddress(canvas: CanvasRenderingContext2D, hue: number, height: number) {
  const logo = await loadForCanvas("/android-chrome-192x192.png");
  canvas.textBaseline = "alphabetic";
  if (logo) canvas.drawImage(logo, MARGIN, height - 120, 60, 60);
  canvas.font = '700 42px "Sofia Sans"';
  canvas.fillStyle = `oklch(0.82 0.13 ${hue})`;
  canvas.fillText("funsona.com", MARGIN + 78, height - 76);
}

/** The picture a friend gets: a film poster with the result in the title role. */
export function shareCard(quiz: QuizPayload, result: QuizResult) {
  return async (canvas: CanvasRenderingContext2D, width: number, height: number) => {
    const hue = hueOf(quiz);
    const margin = MARGIN;
    await drawPlace(canvas, quiz, width, height);
    const shade = canvas.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, `oklch(0.155 0.035 ${hue} / 0.35)`);
    shade.addColorStop(0.5, `oklch(0.155 0.035 ${hue} / 0.55)`);
    shade.addColorStop(0.82, `oklch(0.155 0.035 ${hue} / 0.97)`);
    canvas.fillStyle = shade;
    canvas.fillRect(0, 0, width, height);

    const emblem = await loadForCanvas(result.type === "outcome" && result.imageUrl ? medalPicture(result.imageUrl, 640) : null);
    if (emblem) {
      const radius = 300;
      const [x, y] = [width / 2, margin + radius];
      canvas.save();
      canvas.beginPath();
      canvas.arc(x, y, radius, 0, Math.PI * 2);
      canvas.clip();
      canvas.drawImage(emblem, x - radius, y - radius, radius * 2, radius * 2);
      canvas.restore();
    }

    // From the bottom up: the address, the result, the question.
    await drawAddress(canvas, hue, height);

    const answer = (result.type === "score" ? `${result.value} ${result.title}` : result.title).toLocaleUpperCase("pt-BR");
    const score = result.type === "game" ? result.score : undefined;
    let size = 380;
    let lines: string[];
    do {
      size -= 10;
      canvas.font = `900 ${size}px "Sofia Sans Extra Condensed"`;
      lines = balanceText(canvas, answer, width - margin * 2);
    } while ((lines.length * size > 370 || lines.some((line) => canvas.measureText(line).width > width - margin * 2)) && size > 60);
    canvas.fillStyle = "#ffffff";
    let baseline = height - 175 - (lines.length - 1) * size * 0.88;
    let top = baseline - size * 0.78;
    for (const line of lines) {
      canvas.fillText(line, margin, baseline);
      baseline += size * 0.88;
    }

    // A number means nothing without what it counts: "2/6 com a maioria".
    if (score) {
      canvas.font = '900 130px "Sofia Sans Extra Condensed"';
      canvas.fillText(score.value, margin, top - 26);
      const after = margin + canvas.measureText(score.value).width + 22;
      canvas.font = '700 50px "Sofia Sans"';
      canvas.fillText(score.label, after, top - 26);
      top -= 130;
    }

    canvas.font = '700 44px "Sofia Sans"';
    canvas.fillStyle = `oklch(0.88 0.12 ${hue})`;
    const asked = balanceText(canvas, quiz.title, width - margin * 2).slice(0, 2);
    asked.forEach((line, i) => canvas.fillText(line, margin, top - 34 - (asked.length - 1 - i) * 52));
  };
}
