import { useEffect, useRef, type CSSProperties } from "react";
import { medalPicture } from "@/lib/picture";

/** What the cast does when somebody answers: one gesture for each answer, so it follows what the person chose and says
 *  nothing about who is winning. */
const GESTURES: Keyframe[][] = [
  [{ transform: "none" }, { transform: "translateY(-42%)", offset: 0.35 }, { transform: "translateY(6%)", offset: 0.75 }, { transform: "none" }],
  [{ transform: "none" }, { transform: "rotateY(180deg)", offset: 0.5 }, { transform: "rotateY(360deg)" }],
  [{ transform: "none" }, { transform: "rotate(-24deg)", offset: 0.25 }, { transform: "rotate(18deg)", offset: 0.6 }, { transform: "none" }],
  [{ transform: "none" }, { transform: "scale(1.28)", offset: 0.4 }, { transform: "scale(0.94)", offset: 0.75 }, { transform: "none" }],
];

interface CastProps {
  pictures: string[];
  /** The answer just given: `id` changes at every one, `option` picks the gesture, `from` is the side it starts on. */
  answer: { id: number; option: number; from: number };
  /** How much of the quiz is behind, from 0 to 1. The cast comes out of the dark with it. */
  lit: number;
  /** In a ring, at the end: who the light is on, and whether it stays there. */
  ring?: { on: number | null; won: boolean } | null;
}

/** Everybody the person can turn out to be, in the scene. They listen during the quiz and make a ring at the end. */
export default function Cast({ pictures, answer, lit, ring }: CastProps) {
  const faces = useRef<(HTMLSpanElement | null)[]>([]);
  const count = pictures.length;

  useEffect(() => {
    if (!answer.id || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    faces.current.forEach((face, i) => {
      const far = Math.abs((count > 1 ? i / (count - 1) : 0.5) - answer.from);
      face?.animate(GESTURES[answer.option % GESTURES.length], { duration: 560, delay: far * 260, easing: "cubic-bezier(0.3, 0.7, 0.3, 1)" });
    });
  }, [answer.id, answer.option, answer.from, count]);

  return (
    <div className="cast-room" data-crowd={count > 5 ? "" : undefined} style={{ "--n": count, "--lit": lit } as CSSProperties} data-ring={ring ? (ring.won ? "won" : "turning") : undefined} aria-hidden="true">
      {pictures.map((url, i) => (
        <span
          key={url}
          className="cast-member"
          data-on={ring?.on === i ? "" : undefined}
          style={{ "--t": count > 1 ? (i / (count - 1)) * 2 - 1 : 0, "--a": `${(i / count) * 360 - 90}deg`, "--i": i, "--front": i % 2 === 0 ? 1 : 0 } as CSSProperties}
        >
          <span className="cast-idle">
            <span className="cast-face" ref={(face) => { faces.current[i] = face; }}>
              <img src={medalPicture(url, 240)} alt="" width={240} height={240} fetchPriority="low" decoding="async" />
            </span>
          </span>
        </span>
      ))}
    </div>
  );
}
