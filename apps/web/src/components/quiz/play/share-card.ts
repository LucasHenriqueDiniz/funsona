import { balanceText, loadForCanvas } from "@/lib/share-result";
import { coverHue, coverPicture, medalPicture } from "@/lib/picture";
import type { QuizPayload, QuizResult } from "./quiz-content";

/** The picture a friend gets: the medal, the wheel it came from, whose result it is and where to play. */
export function shareCard(quiz: QuizPayload, result: QuizResult, medals: string[]) {
  return async (canvas: CanvasRenderingContext2D, width: number, height: number) => {
    const centre = { x: width / 2, y: 505 };
    canvas.fillStyle = "#0e1133";
    canvas.fillRect(0, 0, width, height);

    const round = (image: HTMLImageElement, x: number, y: number, radius: number, alpha = 1) => {
      canvas.save();
      canvas.globalAlpha = alpha;
      canvas.beginPath();
      canvas.arc(x, y, radius, 0, Math.PI * 2);
      canvas.clip();
      const scale = (radius * 2) / Math.min(image.naturalWidth, image.naturalHeight);
      const [w, h] = [image.naturalWidth * scale, image.naturalHeight * scale];
      canvas.drawImage(image, x - w / 2, y - h / 2, w, h);
      canvas.restore();
    };

    // The same plate as on the page, in the colour of the cover, with its marks at the edge.
    const hue = coverHue(quiz.cover_url);
    canvas.fillStyle = `oklch(0.27 0.07 ${hue})`;
    canvas.beginPath();
    canvas.arc(centre.x, centre.y, 465, 0, Math.PI * 2);
    canvas.fill();
    canvas.strokeStyle = `oklch(0.5 0.1 ${hue})`;
    canvas.lineWidth = 14;
    canvas.setLineDash([3, (Math.PI * 2 * 448) / 120 - 3]);
    canvas.beginPath();
    canvas.arc(centre.x, centre.y, 448, 0, Math.PI * 2);
    canvas.stroke();
    canvas.setLineDash([]);

    const won = result.type === "outcome" ? result.imageUrl : undefined;
    const others = await Promise.all(medals.filter((url) => url !== won).map((url) => loadForCanvas(medalPicture(url, 240))));
    others.forEach((image, i) => {
      if (!image) return;
      const angle = ((i + 0.5) / others.length) * Math.PI * 2 - Math.PI / 2;
      round(image, centre.x + Math.cos(angle) * 356, centre.y + Math.sin(angle) * 356, 78, 0.75);
    });
    const big = await loadForCanvas(won ? medalPicture(won, 640) : quiz.cover_url && coverPicture(quiz.cover_url, 640));
    if (big) round(big, centre.x, centre.y, 262);

    canvas.textAlign = "center";
    canvas.textBaseline = "alphabetic";
    canvas.fillStyle = "#c6c8ec";
    canvas.font = "500 42px Outfit";
    const asked = balanceText(canvas, quiz.title, width - 160).slice(0, 2);
    asked.forEach((line, i) => canvas.fillText(line, centre.x, 1036 + i * 52));

    const answer = result.type === "score" ? `${result.value} ${result.title}` : result.title;
    let size = 136;
    let lines: string[];
    do {
      size -= 6;
      canvas.font = `800 ${size}px Sora`;
      lines = balanceText(canvas, answer, width - 140);
    } while ((lines.length * size > 140 || lines.some((line) => canvas.measureText(line).width > width - 140)) && size > 40);
    canvas.fillStyle = "#ffffff";
    const top = 1036 + (asked.length - 1) * 52 + 28 + size * 0.85;
    lines.forEach((line, i) => canvas.fillText(line, centre.x, top + i * size * 1.1));

    const logo = await loadForCanvas("/android-chrome-192x192.png");
    canvas.font = "700 40px Sora";
    const label = "funsona.com";
    const labelWidth = canvas.measureText(label).width;
    const left = centre.x - (labelWidth + 76) / 2;
    if (logo) canvas.drawImage(logo, left, height - 106, 60, 60);
    canvas.textAlign = "left";
    canvas.fillStyle = "#5ce1f2";
    canvas.fillText(label, left + 76, height - 62);
  };
}
