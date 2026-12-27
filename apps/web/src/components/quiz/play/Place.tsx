import type { CSSProperties } from "react";
import { coverPicture } from "@/lib/picture";

/** With no picture there is nothing over the question to look at, so on a computer the question comes to the middle of the
 *  screen, and larger when all of them are short: styles/global.css. The size is the same from the first to the last. */
export const bareStage = (cover: string | null | undefined, asked: string[]) =>
  cover ? {} : { "data-bare": Math.max(...asked.map(({ length }) => length)) <= 60 ? "short" : "long" };

/** The place the quiz happens in, in three depths: the cover, the light of the quiz over it and, nearer than everything,
 *  specks out of focus. `at` and `up` say where the camera looks and `lit` how bright it is, from 0 to 1. The picture
 *  gives way to the words, which are what people wait for. */
export function Place({ cover, at, up, lit = 0.6 }: { cover: string | null | undefined; at: number; up: number; lit?: number }) {
  return (
    <div className="scene" style={{ "--at": at, "--up": up, "--lit": lit } as CSSProperties} aria-hidden="true">
      {cover && <img src={coverPicture(cover, 1280)} alt="" fetchPriority="low" />}
      <div className="scene-light" />
      <div className="scene-dust" />
      <div className="scene-near" />
    </div>
  );
}
