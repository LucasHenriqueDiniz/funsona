import { MARGIN, poster, type Pictured } from "@/components/quiz/play/share-card";
import { DAILY_PATH, dayNumber, inDays, monthOf } from "@/lib/daily";
import { say } from "@/lib/say";

/** The words that go with the picture. The link is the one of the challenge, which tomorrow is another quiz. The server writes them too,
 *  so the address does not come from the window. */
export function dailyMessage(day: string, days: number, result?: string): { text: string; url: string } {
  const [, month, date] = day.split("-");
  const streak = days > 1 ? say(" Já são {0} seguidos.", inDays(days)) : "";
  return { text: say("Desafio do dia do FunSona, {0}/{1}: {2}.{3} E você?", date, month, result ? say("deu {0}", result) : say("já joguei"), streak), url: new URL(DAILY_PATH, import.meta.env.SITE).href };
}

interface DailyPicture {
  quiz: Pictured;
  day: string;
  days: number;
  title?: string;
  imageUrl?: string;
}

/** The poster of a result, with the day and the streak on it. */
export function dailyCard({ quiz, day, days, title, imageUrl }: DailyPicture) {
  return poster(quiz, {
    answer: title ?? say("Já joguei o de hoje"),
    emblem: imageUrl,
    at: { x: 730, y: 340, radius: 250 },
    over(canvas, hue) {
      drawLeaf(canvas, day, hue);
      drawStreak(canvas, inDays(days), hue);
    },
  });
}

/** At the bottom right, across from the address. */
function drawStreak(canvas: CanvasRenderingContext2D, text: string, hue: number) {
  const right = canvas.canvas.width - MARGIN;
  canvas.font = '900 62px "Sofia Sans Extra Condensed"';
  const label = say("{0} de sequência", text).toLocaleUpperCase("pt-BR");
  const width = canvas.measureText(label).width + 56;
  canvas.fillStyle = `oklch(0.82 0.13 ${hue})`;
  canvas.beginPath();
  canvas.roundRect(right - width, canvas.canvas.height - 130, width, 80, 22);
  canvas.fill();
  canvas.fillStyle = `oklch(0.2 0.06 ${hue})`;
  canvas.textBaseline = "alphabetic";
  canvas.fillText(label, right - width + 28, canvas.canvas.height - 69);
}

function drawLeaf(canvas: CanvasRenderingContext2D, day: string, hue: number) {
  canvas.save();
  canvas.translate(MARGIN + 170, 330);
  canvas.rotate(-0.06);
  canvas.textAlign = "center";
  canvas.textBaseline = "alphabetic";
  for (const [turn, light] of [[0.09, 0.78], [0.045, 0.87]]) {
    canvas.save();
    canvas.rotate(turn);
    canvas.fillStyle = `oklch(${light} 0.05 ${hue})`;
    canvas.beginPath();
    canvas.roundRect(-170, -230, 340, 460, 30);
    canvas.fill();
    canvas.restore();
  }
  canvas.fillStyle = `oklch(0.97 0.02 ${hue})`;
  canvas.beginPath();
  canvas.roundRect(-170, -230, 340, 460, 30);
  canvas.fill();
  canvas.fillStyle = `oklch(0.5 0.19 ${hue + 150})`;
  canvas.beginPath();
  canvas.roundRect(-170, -230, 340, 96, [30, 30, 0, 0]);
  canvas.fill();
  canvas.fillStyle = "#ffffff";
  canvas.font = '800 46px "Sofia Sans"';
  canvas.fillText(monthOf(day), 0, -166);
  canvas.fillStyle = `oklch(0.24 0.08 ${hue})`;
  canvas.font = '900 330px "Sofia Sans Extra Condensed"';
  canvas.fillText(String(dayNumber(day)), 0, 118);
  canvas.font = '750 38px "Sofia Sans"';
  canvas.fillText(say("Desafio do dia"), 0, 188);
  canvas.restore();
}
