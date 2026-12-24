import type { Framing, Mask, Size, Stroke } from "@shikanime-studio/images";
import type { Point } from "./zoom";
import { photoUvOf } from "@shikanime-studio/images";

/** Painting a mask by hand, as data. */

export type BrushMask = Extract<Mask, { kind: "brush" }>;

/** How the next stroke is made. Lengths are fractions of the photo's height. */
export type Brush = Omit<Stroke, "points">;

export const defaultBrush: Brush = { erase: false, size: 0.06, softness: 0.5 };

/** Where in the photo a place in its frame is, both as fractions. */
export const photoPlaceOf = (
  framing: Framing,
  at: Point,
): Point => {
  const [x, y] = photoUvOf(framing, [at.x, at.y]);
  return { x, y };
};

/** Part of the radius that the brush goes before it leaves another point. */
const Spacing = 0.15;
/** Finer than a pixel of any photo, and short to store. */
const Precision = 1e5;
const round = (value: number) => Math.round(value * Precision) / Precision;

export const startStroke = (
  mask: BrushMask,
  brush: Brush,
  { x, y }: Point,
): BrushMask => ({
  ...mask,
  strokes: [...mask.strokes, { ...brush, points: [round(x), round(y)] }],
});

/** The last stroke, on to these places. Those too close to tell are left out. */
export function continueStroke(
  mask: BrushMask,
  places: readonly Point[],
  photo: Size,
): BrushMask {
  const last = mask.strokes.at(-1);
  if (!last) return mask;
  const aspect = photo.width / photo.height;
  const points = [...last.points];
  for (const { x, y } of places) {
    const [fromX, fromY] = points.slice(-2) as [number, number];
    const away = Math.hypot((x - fromX) * aspect, y - fromY);
    if (away >= last.size * Spacing) points.push(round(x), round(y));
  }
  if (points.length === last.points.length) return mask;
  return { ...mask, strokes: [...mask.strokes.slice(0, -1), { ...last, points }] };
}
