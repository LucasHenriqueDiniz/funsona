import { coverHue, coverPicture, medalPicture } from "@/lib/picture";
import { balanceText, loadForCanvas } from "@/lib/share-result";
import type { QuizPayload, QuizResult } from "./quiz-content";

/** The picture a friend gets: a film poster with the result in the title role. */
export function shareCard(quiz: QuizPayload, result: QuizResult) {
  return async (canvas: CanvasRenderingContext2D, width: number, height: number) => {
    const hue = coverHue(quiz.cover_url);
    const margin = 72;
    canvas.fillStyle = `oklch(0.155 0.035 ${hue})`;
    canvas.fillRect(0, 0, width, height);

    const place = await loadForCanvas(quiz.cover_url && coverPicture(quiz.cover_url, 1280));
    if (place) {
      const scale = Math.max(width / place.naturalWidth, height / place.naturalHeight);
      const [w, h] = [place.naturalWidth * scale, place.naturalHeight * scale];
      canvas.drawImage(place, (width - w) / 2, (height - h) / 2, w, h);
    }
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
    const logo = await loadForCanvas("/android-chrome-192x192.png");
    canvas.textBaseline = "alphabetic";
    if (logo) canvas.drawImage(logo, margin, height - 120, 60, 60);
    canvas.font = '700 42px "Sofia Sans"';
    canvas.fillStyle = `oklch(0.82 0.13 ${hue})`;
    canvas.fillText("funsona.com", margin + 78, height - 76);

    const answer = (result.type === "score" ? `${result.value} ${result.title}` : result.title).toLocaleUpperCase("pt-BR");
    let size = 380;
    let lines: string[];
    do {
      size -= 10;
      canvas.font = `900 ${size}px "Sofia Sans Extra Condensed"`;
      lines = balanceText(canvas, answer, width - margin * 2);
    } while ((lines.length * size > 370 || lines.some((line) => canvas.measureText(line).width > width - margin * 2)) && size > 60);
    canvas.fillStyle = "#ffffff";
    let baseline = height - 175 - (lines.length - 1) * size * 0.88;
    const top = baseline - size * 0.78;
    for (const line of lines) {
      canvas.fillText(line, margin, baseline);
      baseline += size * 0.88;
    }

    canvas.font = '700 44px "Sofia Sans"';
    canvas.fillStyle = `oklch(0.88 0.12 ${hue})`;
    const asked = balanceText(canvas, quiz.title, width - margin * 2).slice(0, 2);
    asked.forEach((line, i) => canvas.fillText(line, margin, top - 34 - (asked.length - 1 - i) * 52));
  };
}
