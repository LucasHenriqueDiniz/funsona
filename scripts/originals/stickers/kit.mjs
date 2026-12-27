// The pieces of a drawing, as HTML: rays, a photo with a white edge, words with a dark outline, balloons, emoji and shapes.
// Every x and y is the middle of the piece, in pixels of the picture.

import { isEmoji, PHOTOS } from "./assets.mjs";
import { INK, SHAPES } from "./shapes.mjs";

const edge = (w) => `filter:drop-shadow(${w}px 0 0 #fff) drop-shadow(-${w}px 0 0 #fff) drop-shadow(0 ${w}px 0 #fff) drop-shadow(0 -${w}px 0 #fff) drop-shadow(0 ${w * 1.4}px 0 rgba(20,5,40,.28))`;

/** [text, x, y, size, turn, colour]. It gets smaller until it takes `most` pixels, and never starts before `from`. */
export const word = ([text, x, y, size, turn = 0, colour = "#fff"], most = 0, from = 34) =>
  `<div class="w"${most ? ` data-most="${most}" data-from="${from}"` : ""} style="left:${x}px;top:${y}px;font-size:${size}px;color:${colour};-webkit-text-stroke:${Math.round(size * 0.13)}px ${INK};transform:translate(-50%,-50%) rotate(${turn}deg)">${text}</div>`;

/** ["say", x, y, width, turn, words]: the tail is at the left, or at the right in "sayl". "<br>" breaks the line. */
const say = ([name, x, y, w, turn = 0, words]) => {
  const lines = words.split("<br>");
  const px = Math.min(w * 0.36, (w * 0.8) / (Math.max(...lines.map((line) => line.length)) * 0.4));
  const h = px * lines.length * 0.95 + px * 0.75;
  const tail = name === "say" ? `M${w * 0.16} ${h - 14} L${w * 0.08} ${h + 46} L${w * 0.36} ${h - 14}` : `M${w * 0.84} ${h - 14} L${w * 0.92} ${h + 46} L${w * 0.64} ${h - 14}`;
  return `<div class="b" style="left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;transform:rotate(${turn}deg);font-size:${px}px"><svg viewBox="0 0 ${w} ${h + 60}" width="${w}" height="${h + 60}" style="position:absolute;left:0;top:0;overflow:visible"><rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="${Math.min(46, h / 3)}" fill="#fff" stroke="${INK}" stroke-width="9"/><path d="${tail}" fill="#fff" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/><path d="M${name === "say" ? w * 0.175 : w * 0.655} ${h - 16} h${w * 0.17}" stroke="#fff" stroke-width="16"/></svg><span style="position:relative">${words}</span></div>`;
};

/** [name, x, y, size, turn, colour]: a shape, an emoji, a balloon, or any other text as yellow words. */
export function sticker([name, x, y, size, turn = 0, colour]) {
  if (name === "say" || name === "sayl") return say([name, x, y, size, turn, colour]);
  const place = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;transform:translate(-50%,-50%) rotate(${turn}deg);${edge(Math.max(3, Math.round(size / 36)))}`;
  if (SHAPES[name]) return `<svg class="s" viewBox="-6 -6 112 112" style="${place}">${SHAPES[name](colour)}</svg>`;
  if (isEmoji(name)) return `<img class="s" data-emoji="${name}" style="${place}">`;
  return word([name, x, y, size, turn, colour ?? "#ffe11a"]);
}

/** A photo, by the middle of its face and how wide the face is. "name~" is the photo in a mirror. */
export function subject({ photo, turn = 0, tone = "", wide }, [x, y], line = 9) {
  const flip = photo.endsWith("~");
  const { size: [w, h], face: [faceX, faceY, faceWide] } = PHOTOS[photo.replace("~", "")];
  const scale = wide / (faceWide * w);
  const fx = flip ? 1 - faceX : faceX;
  return `<div class="p" style="left:${x - fx * w * scale}px;top:${y - faceY * h * scale}px;width:${w * scale}px;height:${h * scale}px;transform-origin:${fx * 100}% ${faceY * 100}%;transform:rotate(${turn}deg)"><img data-photo="${photo.replace("~", "")}" style="width:100%;height:100%;${flip ? "transform:scaleX(-1);" : ""}filter:${tone} url(#edge${line})"></div>`;
}

export function ground({ rays, at = [50, 28], glow = "rgba(255,255,255,.55)", many = 15 }) {
  // The turn has to close with no half ray, so a list of colours goes round four times.
  const one = rays.length > 2 ? 360 / (rays.length * 4) : many / 2;
  const middle = `circle at ${at[0]}% ${at[1]}%`;
  return `<div class="g" style="background:repeating-conic-gradient(from 4deg at ${at[0]}% ${at[1]}%, ${rays.map((c, i) => `${c} ${i * one}deg ${(i + 1) * one}deg`).join(", ")})"></div>
   <div class="g" style="background:radial-gradient(${middle}, ${glow} 0, transparent 46%)"></div>
   <div class="g dots" style="-webkit-mask-image:radial-gradient(${middle}, transparent 34%, #000 92%)"></div>`;
}

/** What stands in front of a photo that ends at the chest: a wave of a colour, or the name of one of these. */
const FRONTS = {
  flames: (y, W, H) => {
    let row = "";
    for (let i = 0, x = -70; x < W + 90; x += 104, i++) {
      const h = 330 + ((i * 97) % 150);
      row += `<svg x="${x}" y="${y + 215 - h}" width="230" height="${h}" viewBox="0 0 100 100" preserveAspectRatio="none">${SHAPES.flame()}</svg>`;
    }
    return `<svg class="g" viewBox="0 0 ${W} ${H}">${row}<rect x="0" y="${y + 170}" width="${W}" height="${H}" fill="#ff5a1f"/></svg>`;
  },
  clouds: (y, W, H) => {
    let puffs = "";
    for (let i = 0; i < 14; i++) puffs += `<circle cx="${i * (W / 12) - 20}" cy="${y + 90 + ((i * 53) % 60)}" r="${95 + ((i * 31) % 45)}"/>`;
    return `<svg class="g" viewBox="0 0 ${W} ${H}" style="filter:drop-shadow(0 -8px 0 rgba(120,80,0,.16))"><g fill="#fff">${puffs}<rect x="0" y="${y + 110}" width="${W}" height="${H}"/></g></svg>`;
  },
};
export function front(y, colour, W, H) {
  if (!y) return "";
  if (FRONTS[colour]) return FRONTS[colour](y, W, H);
  return `<svg class="g" viewBox="0 0 ${W} ${H}" style="filter:drop-shadow(0 -10px 0 rgba(20,5,40,.18))"><path d="M-20 ${y + 30} Q ${W * 0.12} ${y - 26} ${W * 0.27} ${y + 12} T ${W * 0.52} ${y + 8} T ${W * 0.78} ${y + 10} T ${W + 20} ${y - 4} V ${H + 20} H -20 Z" fill="${colour}" stroke="#fff" stroke-width="12"/></svg>`;
}

/** A string of coloured lights across the top. */
export function lights(y, W) {
  const colours = ["#ff2447", "#ffd21a", "#21c4ff", "#3ddc5b", "#ff5ad1", "#ff8a00"];
  let wire = `M-20 ${y}`;
  let bulbs = "";
  for (let i = 0, x = 0; x < W + 100; i++, x += 118) {
    wire += ` Q ${x + 40} ${y + 74} ${x + 98} ${y + ((i * 29) % 30) - 14}`;
    const [bx, by, colour] = [x + 44, y + 44, colours[i % colours.length]];
    bulbs += `<circle cx="${bx}" cy="${by + 42}" r="62" fill="${colour}" opacity=".28"/><rect x="${bx - 9}" y="${by - 6}" width="18" height="18" rx="4" fill="#123"/><path d="M${bx} ${by + 78}c-20-14-24-30-18-46 4-12 32-12 36 0 6 16 2 32-18 46z" fill="${colour}" stroke="#fff" stroke-width="5"/>`;
  }
  return `<svg class="g" viewBox="0 0 ${W} 960" preserveAspectRatio="xMidYMin slice"><path d="${wire}" fill="none" stroke="#0b1a12" stroke-width="8"/>${bulbs}</svg>`;
}

export const button = (text, [x, y], size = 54) => `<div class="go" style="font-size:${size}px;left:${x}px;top:${y}px">${text}</div>`;

/** The page Chrome photographs. The white edge of a photo is a filter: the shape of the photo grown by some pixels, in white. */
export const page = ([W, H], font, body) => `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:T;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:900}
*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;overflow:hidden;position:relative;font:900 100px T}
.g{position:absolute;inset:0;width:100%;height:100%}.p,.s,.w{position:absolute}.p{filter:drop-shadow(0 16px 0 rgba(20,5,40,.24))}
.dots{background-image:radial-gradient(circle,rgba(255,255,255,.34) 0 5px,transparent 6px);background-size:26px 26px}
.w{white-space:nowrap;line-height:.86;paint-order:stroke fill;text-align:center;letter-spacing:.005em;filter:drop-shadow(0 8px 0 rgba(20,5,40,.3))}
.b{position:absolute;display:flex;align-items:center;justify-content:center;text-align:center;line-height:.95;color:${INK};filter:drop-shadow(0 9px 0 rgba(20,5,40,.28))}
.stack{position:absolute;left:0;width:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}.stack .w{position:static}
.go{position:absolute;white-space:nowrap;line-height:1;padding:14px 34px 16px;border-radius:60px;background:#fff;color:${INK};box-shadow:0 9px 0 rgba(20,5,40,.32);transform:translate(-50%,-50%) rotate(-2deg)}
</style><svg width="0" height="0" style="position:absolute">${[9, 12].map((r) => `<filter id="edge${r}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feMorphology in="SourceAlpha" operator="dilate" radius="${r}"/><feGaussianBlur stdDeviation="${r / 2.4}"/><feComponentTransfer result="s"><feFuncA type="linear" slope="9" intercept="-3.4"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="s" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`).join("")}</svg>${body}`;
