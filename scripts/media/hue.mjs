import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

/** The cover's strongest colour, as an OKLCH hue. The page picks lightness and chroma, so text on it stays legible. */
export async function hueOf(file) {
  const { stdout } = await run("magick", [file, "-resize", "64x64!", "-depth", "8", "rgb:-"], { encoding: "buffer", maxBuffer: 1e6 });
  let x = 0;
  let y = 0;
  for (let i = 0; i < stdout.length; i += 3) {
    const [r, g, b] = [0, 1, 2].map((k) => {
      const v = stdout[i + k] / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const chroma = Math.hypot(A, B);
    // Squared again, so a small vivid area outweighs a large dull one.
    x += A * chroma * chroma;
    y += B * chroma * chroma;
  }
  return Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
}
