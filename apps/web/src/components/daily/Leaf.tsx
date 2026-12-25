import { coverPicture } from "@/lib/picture";
import { dayNumber, monthOf, weekdayOf } from "@/lib/daily";

/** Today on a wall calendar, with the picture of the quiz. Once it is played the leaf is gone, and what shows is tomorrow. */
export default function Leaf({ day, cover, tomorrow = false, tearing }: { day: string; cover: string | null; tomorrow?: boolean; tearing?: string }) {
  const page = (date: string, next: boolean, className = "") => (
    <div className={`leaf-page ${className}`} data-next={next ? "" : undefined}>
      {cover && <img src={coverPicture(cover, 640)} alt="" width={640} height={480} decoding="async" />}
      <p className="leaf-head"><span>{monthOf(date)}</span><span>{next ? "amanhã" : weekdayOf(date).replace("-feira", "")}</span></p>
      <b className="leaf-number title">{dayNumber(date)}</b>
      <i className="leaf-corner" />
    </div>
  );
  return (
    <div className="leaf" aria-hidden="true">
      <i className="leaf-under" /><i className="leaf-under" />
      {page(day, tomorrow)}
      {tearing && page(tearing, false, "leaf-torn")}
      <i className="leaf-bar" />
    </div>
  );
}
