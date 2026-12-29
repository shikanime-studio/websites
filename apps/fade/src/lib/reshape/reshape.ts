import type { ReshapeStroke, Size } from "@shikanime-studio/images";
import type { Point } from "../photos/zoom";
import { ReshapeStrokeSchema } from "@shikanime-studio/images";
import { isFarther, round } from "../masks/brush";

/** Bending a photo by hand, as data. Places are fractions of the photo. */

/** What a stroke does to what is under it. */
export const ReshapeKinds = ReshapeStrokeSchema.fields.kind.literals;
export type ReshapeKind = ReshapeStroke["kind"];

/** How the next stroke is made. */
export type ReshapeTool = Omit<ReshapeStroke, "points">;
export const defaultReshape: ReshapeTool = {
  ...{ kind: "push", size: 0.12, strength: 0.6 },
};

const within = (value: number) => round(Math.min(Math.max(value, 0), 1));

/** The strokes, and one more that starts here. */
export const startReshape = (
  strokes: readonly ReshapeStroke[],
  tool: ReshapeTool,
  { x, y }: Point,
): readonly ReshapeStroke[] => [
  ...strokes,
  { ...tool, points: [within(x), within(y)] },
];

/** The last stroke, on to these places. Those too close to tell are left out. */
export function continueReshape(
  strokes: readonly ReshapeStroke[],
  places: readonly Point[],
  photo: Size,
): readonly ReshapeStroke[] {
  const last = strokes.at(-1);
  if (!last) return strokes;
  const points = [...last.points];
  for (const place of places) {
    const [x, y] = [within(place.x), within(place.y)];
    const [fromX = x, fromY = y] = points.slice(-2);
    if (isFarther({ x: fromX, y: fromY }, { x, y }, last.size, photo)) {
      points.push(x, y);
    }
  }
  if (points.length === last.points.length) return strokes;
  return [...strokes.slice(0, -1), { ...last, points }];
}

/** Whether a stroke does anything yet: a push has to go somewhere. */
export const isReshaping = ({ kind, points }: ReshapeStroke): boolean =>
  kind !== "push" || points.length > 2;
