import { afterEach, expect, test, vi } from "vitest";
import { shrinkPicture } from "./shrink-picture";

/** About what a drawing weighs in each type. */
const BYTES_A_PIXEL: Record<string, number> = { "image/png": 1.9, "image/jpeg": 0.37, "image/webp": 0.16 };

/** A browser that opened a picture of this size. Safari answers a PNG when it is asked for a WebP. */
function browser(name: "chrome" | "safari", width: number, height: number, alpha = 255) {
  vi.stubGlobal("createImageBitmap", async () => ({ width, height, close() {} }));
  const createElement = () => {
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => ({ canvas, drawImage() {}, getImageData: () => ({ data: [0, 0, 0, 255, 0, 0, 0, alpha] }) }),
      toBlob(done: (blob: Blob) => void, asked: string) {
        const type = asked === "image/webp" && name === "safari" ? "image/png" : asked;
        done(new Blob([new Uint8Array(Math.round(canvas.width * canvas.height * BYTES_A_PIXEL[type]))], { type }));
      },
    };
    return canvas;
  };
  vi.stubGlobal("document", { createElement });
}
afterEach(() => void vi.unstubAllGlobals());

const file = (type: string, kb: number) => new File([new Uint8Array(kb * 1024)], "picture", { type });

test("a heavy PNG becomes a WebP, and a JPEG in Safari", async () => {
  browser("chrome", 1672, 941);
  expect(await shrinkPicture(file("image/png", 2657), 1600)).toMatchObject({ type: "image/webp", size: 1600 * 900 * 0.16 });
  browser("safari", 1672, 941);
  expect(await shrinkPicture(file("image/png", 2657), 1600)).toMatchObject({ type: "image/jpeg", size: 1600 * 900 * 0.37 });
});

test("in Safari a see-through picture stays a PNG, and is light too", async () => {
  browser("safari", 1672, 941, 0);
  const sent = await shrinkPicture(file("image/png", 3062), 1600);
  expect(sent.type).toBe("image/png");
  expect(sent.size).toBeLessThan(600 * 1024);
  expect(sent.size).toBeGreaterThan(300 * 1024);
});

test("a drawing that is already light goes as it is, and a photo never does", async () => {
  browser("safari", 96, 96, 0);
  const icon = file("image/png", 2);
  expect(await shrinkPicture(icon, 1600)).toBe(icon);
  const photo = file("image/jpeg", 2);
  expect(await shrinkPicture(photo, 1600)).not.toBe(photo);
});
