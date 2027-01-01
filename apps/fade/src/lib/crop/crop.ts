import type {
  CropParams,
  Graph,
  ModuleSettings,
  Size,
} from "@shikanime-studio/images";
import { cropValues, SmallestCrop } from "@shikanime-studio/images";
import { Equal, Schema } from "effect";

/**
 * The crop as something to pull at. Sides are how much is cut off, as fractions
 * of the photo once it is turned and straightened.
 */

export const cropOf = (modules: ModuleSettings): CropParams =>
  cropValues(modules);

export type Sides = Pick<CropParams, "left" | "top" | "right" | "bottom">;

export const uncropped: CropParams = cropOf({});

export const isCropped = (values: CropParams): boolean =>
  !Equal.equals(values, uncropped);

/** Less than what a pull at the frame can change. */
const SmallestPull = 0.002;

/** Whether two crops leave the same part, as far as anyone can see. */
export const sameSides = (one: Sides, other: Sides): boolean =>
  (["left", "top", "right", "bottom"] as const).every(
    (side) => Math.abs(one[side] - other[side]) < SmallestPull,
  );

/** What to draw while cropping: the photo turned, with all of its sides. */
export const withoutCut = (graph: Graph): Graph =>
  graph.map((overlay) => {
    if ("branches" in overlay) {
      return { ...overlay, branches: overlay.branches.map(withoutCut) };
    }
    const { crop: values, ...others } = overlay.modules;
    if (!values) return overlay;
    const { left, top, right, bottom, ...turn } = values;
    return { ...overlay, modules: { ...others, crop: turn } };
  });

/** Turn what is shown a quarter clockwise. What is cut off stays cut off. */
export function turnClockwise(values: CropParams): CropParams {
  const { left, top, right, bottom, turns } = values;
  return {
    ...values,
    turns: (turns + 1) % 4,
    ...{ left: bottom, top: left, right: top, bottom: right },
  };
}

export const turnCounterclockwise = (values: CropParams): CropParams =>
  turnClockwise(turnClockwise(turnClockwise(values)));

/** Mirror what is shown, left to right. */
export function flipHorizontally(values: CropParams): CropParams {
  const { left, right, turns, angle, mirrored } = values;
  return {
    ...values,
    ...{ left: right, right: left, mirrored: 1 - mirrored },
    turns: (4 - turns) % 4,
    angle: 0 - angle,
  };
}

/** Mirror what is shown, top to bottom. */
export const flipVertically = (values: CropParams): CropParams =>
  turnClockwise(turnClockwise(flipHorizontally(values)));

/** Shapes to keep while cropping, as width to height. */
export const Aspects = [
  "Free",
  "Original",
  ...["1:1", "5:4", "4:5", "4:3", "3:4", "3:2", "2:3", "16:9", "9:16"],
] as const;
export type Aspect = (typeof Aspects)[number];
export const isAspect = Schema.is(Schema.Literals(Aspects));

/**
 * How many times wider than tall the rest is to be, counted in fractions of a
 * frame of this size. `null` when any shape will do.
 */
export function ratioOf(aspect: Aspect, frame: Size): number | null {
  if (aspect === "Free") return null;
  if (aspect === "Original") return 1;
  const [width = 1, height = 1] = aspect.split(":").map(Number);
  return ((width / height) * frame.height) / frame.width;
}

/** How far a shape may be off for pixels to be whole. */
const ShapeSlack = 0.01;

/** Whether a crop of a frame of this size has a shape. Any is free. */
export function hasShape(sides: Sides, frame: Size, aspect: Aspect): boolean {
  const ratio = ratioOf(aspect, frame);
  const across = 1 - sides.left - sides.right;
  const down = 1 - sides.top - sides.bottom;
  return ratio === null || Math.abs(across / down / ratio - 1) < ShapeSlack;
}

/** The shape that a crop has by itself. One that has no name is free. */
export const aspectOf = (sides: Sides, frame: Size): Aspect =>
  (!sameSides(sides, uncropped) &&
    Aspects.slice(1).find((aspect) => hasShape(sides, frame, aspect))) ||
  "Free";

/** Whether a crop is as large as its shape lets it be, wherever it is. */
export const isWidest = (sides: Sides, ratio: number | null): boolean =>
  ratio === null
    ? sameSides(sides, uncropped)
    : sides.left + sides.right < SmallestPull ||
      sides.top + sides.bottom < SmallestPull;

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

/** The largest crop of a shape, as near to the middle of this one as fits. */
export function fitRatio(sides: Sides, ratio: number): Sides {
  const width = Math.min(1, ratio);
  const height = Math.min(1, 1 / ratio);
  const left = clamp((1 + sides.left - sides.right - width) / 2, 0, 1 - width);
  const top = clamp((1 + sides.top - sides.bottom - height) / 2, 0, 1 - height);
  return { left, top, right: 1 - width - left, bottom: 1 - height - top };
}

/** Which sides a handle pulls: 0 for none, so the middle moves it all. */
export interface Handle {
  readonly x: -1 | 0 | 1;
  readonly y: -1 | 0 | 1;
}

export const Handles: readonly Handle[] = ([-1, 0, 1] as const)
  .flatMap((y) => ([-1, 0, 1] as const).map((x) => ({ x, y })))
  .filter(({ x, y }) => x !== 0 || y !== 0);

/** One axis: where it starts and ends once it is `size` long. */
function resized(start: number, end: number, pull: -1 | 0 | 1, size: number) {
  if (pull === -1) return [end - size, end] as const;
  if (pull === 1) return [start, start + size] as const;
  const middle = (start + end) / 2;
  return [middle - size / 2, middle + size / 2] as const;
}

/** How long an axis can get before it leaves the photo. */
function room(start: number, end: number, pull: -1 | 0 | 1): number {
  if (pull === -1) return end;
  if (pull === 1) return 1 - start;
  const middle = (start + end) / 2;
  return 2 * Math.min(middle, 1 - middle);
}

/** Pull a handle by a part of the frame, and keep the shape if one is given. */
export function pullHandle(
  sides: Sides,
  { x, y }: Handle,
  dx: number,
  dy: number,
  ratio: number | null,
): Sides {
  const [left, right] = [sides.left, 1 - sides.right];
  const [top, bottom] = [sides.top, 1 - sides.bottom];
  if (x === 0 && y === 0) {
    const across = clamp(dx, -left, sides.right);
    const down = clamp(dy, -top, sides.bottom);
    return {
      left: left + across,
      top: top + down,
      right: sides.right - across,
      bottom: sides.bottom - down,
    };
  }

  const [roomX, roomY] = [room(left, right, x), room(top, bottom, y)];
  let width = right - left + x * dx;
  let height = bottom - top + y * dy;
  if (ratio === null) {
    width = clamp(width, SmallestCrop, roomX);
    height = clamp(height, SmallestCrop, roomY);
  } else {
    // A corner follows whichever way it was pulled further.
    if (x === 0) width = height * ratio;
    else if (y !== 0) width = Math.max(width, height * ratio);
    const least = SmallestCrop * Math.max(1, ratio);
    width = Math.min(Math.max(width, least), roomX, roomY * ratio);
    height = width / ratio;
  }
  const [newLeft, newRight] = resized(left, right, x, width);
  const [newTop, newBottom] = resized(top, bottom, y, height);
  const cut = (value: number) => clamp(value, 0, 1);
  return {
    left: cut(newLeft),
    top: cut(newTop),
    right: cut(1 - newRight),
    bottom: cut(1 - newBottom),
  };
}

/** What a handle is called, by the sides that it pulls at. */
export const handleName = ({ x, y }: Handle) =>
  [["top", "", "bottom"][y + 1], ["left", "", "right"][x + 1]]
    .filter(Boolean)
    .join("-") || "middle";
