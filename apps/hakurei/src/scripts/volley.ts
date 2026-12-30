import type { Caster } from "../lib/danmaku";
import { looks, patternOf, placeOf } from "../lib/danmaku";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
/** In milliseconds. */
const lasts = 1900;
/** The last volley on each canvas. */
const flying = new WeakMap<HTMLCanvasElement, symbol>();

/** The size the canvas is shown at, and its pen, cleared. */
function sheet(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d");
  const { width, height } = canvas.getBoundingClientRect();
  if (!pen) return undefined;
  const fine = Math.min(devicePixelRatio, 2);
  canvas.width = width * fine;
  canvas.height = height * fine;
  pen.scale(fine, fine);
  return { pen, width, height };
}

/** Takes the bullets that still fly off the canvas. */
export function clear(canvas: HTMLCanvasElement): void {
  flying.delete(canvas);
  sheet(canvas);
}

/**
 * Lets the bullets of a card fly once, from a point of the canvas. Nothing flies
 * for people who asked their device for less motion.
 */
export function volley(
  canvas: HTMLCanvasElement,
  caster: Caster,
  from: { left: number; top: number },
  radius: number,
): void {
  if (calm.matches) return;
  const drawn = sheet(canvas);
  if (!drawn) return;
  const { pen, width, height } = drawn;
  const { colour, shape } = looks[caster];
  const outline = new Path2D(shape);
  const bullets = patternOf(caster);
  // A second card takes over the canvas from the first.
  const own = Symbol(caster);
  flying.set(canvas, own);
  const size = Math.max(1, Math.min(1.9, width / 640));
  let began: number | undefined;

  const draw = (now: number) => {
    if (flying.get(canvas) !== own) return;
    began ??= now;
    const time = (now - began) / lasts;
    pen.clearRect(0, 0, width, height);
    if (time >= 1) return;
    for (const bullet of bullets) {
      const placed = placeOf(bullet, time, radius);
      if (!placed) continue;
      pen.save();
      pen.translate(from.left + placed.left, from.top + placed.top);
      pen.rotate(placed.turned);
      pen.scale(size, size);
      pen.globalAlpha = placed.light * 0.28;
      pen.fillStyle = colour;
      pen.beginPath();
      pen.arc(0, 0, 18, 0, Math.PI * 2);
      pen.fill();
      pen.globalAlpha = placed.light;
      pen.lineWidth = 4;
      pen.lineJoin = "round";
      pen.strokeStyle = colour;
      pen.stroke(outline);
      pen.fillStyle = "#fff";
      pen.fill(outline);
      pen.restore();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
