import { say } from "@/lib/say";
export const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
/** What a person may choose. It leaves the browser much smaller. */
const CHOSEN_MB = 25;
/** What the API takes. */
const SENT_MB = 5;

/** Draws the picture again with at most `longest` pixels a side, in WebP. Safari does not write WebP, and gets a JPEG, or
 *  a PNG when some part of the picture is see-through. Drawing it again also leaves behind what a phone writes in a photo, such as
 *  where it was taken. Throws, in the words that the person reads, when the picture cannot be sent. */
export async function shrinkPicture(file: File, longest: number): Promise<File> {
  if (!PICTURE_TYPES.includes(file.type)) throw new Error(say("Formato não suportado. Use JPEG, PNG, WebP ou AVIF."));
  if (file.size > CHOSEN_MB * 1024 * 1024) throw new Error(say("Arquivo muito grande. Máximo: {0} MB.", CHOSEN_MB));
  const smaller = await redraw(file, longest).catch(() => null);
  if (!smaller) throw new Error(say("Não deu para abrir esta imagem. Tente outra."));
  // A photo always goes redrawn. A drawing that was already small and light goes as it is.
  const sent = smaller.size < file.size || file.type === "image/jpeg" ? smaller : file;
  if (sent.size > SENT_MB * 1024 * 1024) throw new Error(say("Não deu para reduzir esta imagem. Escolha uma menor."));
  return sent;
}

async function redraw(file: File, longest: number): Promise<File | null> {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return null;
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();

  const write = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));
  let blob = await write("image/webp");
  if (blob?.type !== "image/webp") blob = await write(file.type === "image/jpeg" || isSolid(context) ? "image/jpeg" : "image/png");
  return blob && new File([blob], file.name, { type: blob.type });
}

/** Whether the drawing has no see-through part, which a JPEG would paint black. Under 250 of 255 the eye starts to see it. */
function isSolid(context: CanvasRenderingContext2D): boolean {
  const { data } = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return false;
  return true;
}
