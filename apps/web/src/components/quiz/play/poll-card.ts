import { hueOf } from "@/lib/quiz-look";
import { number, say } from "@/lib/say";
import { balanceText, loadForCanvas } from "@/lib/share-result";
import { askOf, ranked, votersOf, type Voted } from "./poll";
import type { QuizPayload } from "./quiz-content";
import { drawAddress, drawCover, drawPlace } from "./share-card";

const TITLE = (size: number) => `900 ${size}px "Sofia Sans Extra Condensed"`;
const TEXT = (size: number) => `700 ${size}px "Sofia Sans"`;
/** The most questions that the picture shows. */
const ON_CARD = 4;

/** Sets the largest font that fits a text in the width, and says its size. */
function fit(canvas: CanvasRenderingContext2D, text: string, width: number, largest: number, font: (size: number) => string): number {
  let size = largest;
  canvas.font = font(size);
  while (canvas.measureText(text).width > width && size > 26) canvas.font = font((size -= 2));
  return size;
}

/** The totals as a picture to send. With one question it shows every option; with more, the winner of each. */
export function pollCard(quiz: QuizPayload, all: Voted[]) {
  return async (canvas: CanvasRenderingContext2D, width: number, height: number) => {
    const hue = hueOf(quiz);
    const margin = 72;
    const right = width - margin;
    await drawPlace(canvas, quiz, width, height);
    const shade = canvas.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, `oklch(0.155 0.035 ${hue} / 0.55)`);
    shade.addColorStop(0.45, `oklch(0.155 0.035 ${hue} / 0.86)`);
    shade.addColorStop(1, `oklch(0.155 0.035 ${hue} / 0.98)`);
    canvas.fillStyle = shade;
    canvas.fillRect(0, 0, width, height);

    canvas.textBaseline = "alphabetic";
    let size = 130;
    let lines: string[];
    do {
      size -= 6;
      canvas.font = TITLE(size);
      lines = balanceText(canvas, quiz.title.toLocaleUpperCase("pt-BR"), right - margin);
    } while ((lines.length > 3 || lines.length * size > 300) && size > 50);
    canvas.fillStyle = "#ffffff";
    let y = 90 + size * 0.75;
    for (const line of lines.slice(0, 5)) {
      canvas.fillText(line, margin, y);
      y += size * 0.88;
    }

    const rows = all.length === 1
      ? ranked(all[0]).map((option) => ({ over: "", option, share: all[0].count?.shares[option.id] ?? 0 }))
      : all.slice(0, ON_CARD).map((voted) => ({ over: askOf(voted.question), option: ranked(voted)[0], share: voted.count?.shares[ranked(voted)[0].id] ?? 0 }));
    const pictures = await Promise.all(rows.map(({ option }) => loadForCanvas(option.imageUrl)));
    const top = y + 6 - size * 0.4;
    const tall = Math.min((height - 160 - top) / rows.length, 290);
    const side = Math.min(tall - 44, 200);
    rows.forEach(({ over, option, share }, i) => {
      const at = top + i * tall;
      const picture = pictures[i];
      const x = picture ? margin + side + 34 : margin;
      if (picture) {
        canvas.save();
        canvas.beginPath();
        canvas.roundRect(margin, at + 14, side, side, 26);
        canvas.clip();
        drawCover(canvas, picture, margin, at + 14, side, side);
        canvas.restore();
      }
      let line = at + 14;
      if (over) {
        canvas.fillStyle = `oklch(0.88 0.12 ${hue})`;
        fit(canvas, over, right - x, 38, TEXT);
        line += 36;
        canvas.fillText(over, x, line);
        line += 6;
      }
      const big = Math.min(104, side * 0.5);
      canvas.fillStyle = "#ffffff";
      canvas.font = TITLE(big);
      const percent = `${share}%`;
      const taken = canvas.measureText(percent).width;
      canvas.fillText(percent, right - taken, line + big * 0.8);
      const name = option.label.toLocaleUpperCase("pt-BR");
      fit(canvas, name, right - x - taken - 30, big, TITLE);
      canvas.fillText(name, x, line + big * 0.8);
      for (const [length, color] of [[right - x, `oklch(0.36 0.06 ${hue})`], [Math.max(22, ((right - x) * share) / 100), `oklch(0.82 0.13 ${hue})`]] as const) {
        canvas.fillStyle = color;
        canvas.beginPath();
        canvas.roundRect(x, line + big * 0.8 + 24, length, 22, 11);
        canvas.fill();
      }
    });

    await drawAddress(canvas, hue, height);
    const people = votersOf(all);
    if (people > 1) {
      canvas.textAlign = "right";
      canvas.font = TEXT(38);
      canvas.fillStyle = "#ffffff";
      canvas.fillText(say("{0} votaram", number(people)), right, height - 76);
      canvas.textAlign = "left";
    }
  };
}
