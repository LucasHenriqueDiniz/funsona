import type { StreakDay } from "@funsona/shared";
import { MARGIN, poster, type Pictured } from "@/components/quiz/play/share-card";
import { DAILY_PATH, dayNumber, inDays, longDay, monthOf, weekdayIndex, type DailyLook } from "@/lib/daily";
import { BULB_HUES } from "./Week";

/** The words that go with the picture. The link is the one of the challenge, which tomorrow is another quiz. The server writes them too,
 *  so the address does not come from the window. */
export function dailyMessage(day: string, days: number, result?: string): { text: string; url: string } {
  const [, month, date] = day.split("-");
  const streak = days > 1 ? ` Já são ${inDays(days)} seguidos.` : "";
  return { text: `Desafio do dia do FunSona, ${date}/${month}: ${result ? `deu ${result}` : "já joguei"}.${streak} E você?`, url: new URL(DAILY_PATH, import.meta.env.SITE).href };
}

interface DailyPicture {
  quiz: Pictured;
  day: string;
  week: StreakDay[];
  days: number;
  look: DailyLook;
  title?: string;
  imageUrl?: string;
}

/** The poster of a result, with the day and the streak on it. */
export function dailyCard({ quiz, day, week, days, look, title, imageUrl }: DailyPicture) {
  return poster(quiz, {
    answer: title ?? "Já joguei o de hoje",
    emblem: imageUrl,
    at: look === "lights" ? { x: 540, y: 565, radius: 235 } : { x: 730, y: 340, radius: 250 },
    over(canvas, hue) {
      if (look === "lights") drawLights(canvas, week, day);
      else drawLeaf(canvas, day, hue);
      drawStreak(canvas, inDays(days), hue);
    },
  });
}

/** At the bottom right, across from the address. */
function drawStreak(canvas: CanvasRenderingContext2D, text: string, hue: number) {
  const right = canvas.canvas.width - MARGIN;
  canvas.font = '900 62px "Sofia Sans Extra Condensed"';
  const label = `${text} de sequência`.toLocaleUpperCase("pt-BR");
  const width = canvas.measureText(label).width + 56;
  canvas.fillStyle = `oklch(0.82 0.13 ${hue})`;
  canvas.beginPath();
  canvas.roundRect(right - width, canvas.canvas.height - 130, width, 80, 22);
  canvas.fill();
  canvas.fillStyle = `oklch(0.2 0.06 ${hue})`;
  canvas.textBaseline = "alphabetic";
  canvas.fillText(label, right - width + 28, canvas.canvas.height - 69);
}

function drawLights(canvas: CanvasRenderingContext2D, week: StreakDay[], day: string) {
  const { width } = canvas.canvas;
  const [top, sag] = [34, 78];
  canvas.strokeStyle = "#373546";
  canvas.lineWidth = 7;
  canvas.beginPath();
  canvas.moveTo(0, top);
  canvas.quadraticCurveTo(width / 2, top + sag * 2, width, top);
  canvas.stroke();
  week.forEach(({ day: date, state }, i) => {
    const part = (i + 0.5) / week.length;
    const [x, y] = [part * width, top + sag * 4 * part * (1 - part)];
    const hue = state === "shield" ? 235 : BULB_HUES[weekdayIndex(date)];
    const on = state === "played" || state === "shield";
    if (on) {
      const glow = canvas.createRadialGradient(x, y + 72, 10, x, y + 72, 150);
      glow.addColorStop(0, `oklch(0.85 0.17 ${hue} / 0.75)`);
      glow.addColorStop(1, `oklch(0.85 0.17 ${hue} / 0)`);
      canvas.fillStyle = glow;
      canvas.fillRect(x - 150, y - 78, 300, 300);
    }
    canvas.fillStyle = on ? `oklch(0.86 0.16 ${hue})` : `oklch(0.42 0.07 ${hue} / 0.85)`;
    canvas.beginPath();
    canvas.ellipse(x, y + 74, 40, 48, 0, 0, Math.PI * 2);
    canvas.fill();
    canvas.fillStyle = "#373546";
    canvas.beginPath();
    canvas.roundRect(x - 19, y - 4, 38, 38, 9);
    canvas.fill();
  });
  canvas.font = '750 46px "Sofia Sans"';
  canvas.fillStyle = "#ffffff";
  canvas.textAlign = "center";
  canvas.textBaseline = "alphabetic";
  canvas.fillText(`Desafio do dia, ${longDay(day)}`, width / 2, 290);
  canvas.textAlign = "left";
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
  canvas.fillText("Desafio do dia", 0, 188);
  canvas.restore();
}
