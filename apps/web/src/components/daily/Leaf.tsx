import type { ReactNode } from "react";
import { coverPicture } from "@/lib/picture";
import { dayNumber, monthOf, weekdayOf } from "@/lib/daily";
import { say } from "@/lib/say";

/** Today on a wall calendar, with the picture of the quiz. Once it is played the leaf is gone, and what shows is tomorrow, with
 *  `children` on it. */
export default function Leaf({ day, cover, tomorrow = false, tearing, children }: { day: string; cover: string | null; tomorrow?: boolean; tearing?: string; children?: ReactNode }) {
  const page = (date: string, next: boolean, className = "") => (
    <div className={`leaf-page ${className}`} data-next={next ? "" : undefined}>
      {cover && <img src={coverPicture(cover, 640)} alt="" width={640} height={480} decoding="async" />}
      <p className="leaf-head" aria-hidden="true"><span>{monthOf(date)}</span><span>{next ? say("amanhã") : weekdayOf(date).replace("-feira", "")}</span></p>
      <b className="leaf-number title" aria-hidden="true">{dayNumber(date)}</b>
      {next && children}
      <i className="leaf-corner" />
    </div>
  );
  return (
    <div className="leaf">
      <i className="leaf-under" /><i className="leaf-under" />
      {page(day, tomorrow)}
      {tearing && page(tearing, false, "leaf-torn")}
      <i className="leaf-bar" />
    </div>
  );
}
