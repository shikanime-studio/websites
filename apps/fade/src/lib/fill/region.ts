import type { PatchArea, Size, View } from "@shikanime-studio/images";
import type { BrushMask } from "../masks/brush";
import type { FillPolicy } from "../policy";
import { Array, Order } from "effect";
import { round } from "../masks/brush";

/**
 * Which part of a photo a model is shown to fill what was painted: that, and
 * enough around it to go on from.
 */

const pairsOf = (points: readonly number[]) =>
  Array.chunksOf(points, 2).flatMap(([x, y]) =>
    x === undefined || y === undefined ? [] : [{ x, y }],
  );

/** From the lowest to the highest value, kept on the photo. */
interface Side {
  readonly from: number;
  readonly to: number;
}

const onPhoto = ({ from, to }: Side): Side => ({
  from: Math.min(1, Math.max(0, from)),
  to: Math.min(1, Math.max(0, to)),
});

/** Longer, on both ends alike, or more on one where the photo ends. */
function grown({ from, to }: Side, length: number): Side {
  const wanted = Math.min(1, Math.max(length, to - from));
  const start = (from + to - wanted) / 2;
  const first = Math.min(Math.max(start, 0), 1 - wanted);
  return { from: first, to: first + wanted };
}

const lengthOf = ({ from, to }: Side) => to - from;

const areaOf = (across: Side, down: Side): PatchArea => ({
  ...{ left: across.from, top: down.from },
  ...{ width: lengthOf(across), height: lengthOf(down) },
});

/** The box around all that was painted, in fractions of the photo, if any was. */
export function paintedArea(
  { strokes }: Pick<BrushMask, "strokes">,
  photo: Size,
): PatchArea | null {
  const aspect = photo.width / photo.height;
  const ends = strokes
    .filter(({ erase }) => !erase)
    .flatMap(({ points, size }) =>
      pairsOf(points).map(({ x, y }) => ({
        ...{ left: x - size / aspect, right: x + size / aspect },
        ...{ top: y - size, bottom: y + size },
      })),
    );
  if (ends.length === 0) return null;
  const sideOf = (low: "left" | "top", high: "right" | "bottom") =>
    onPhoto({
      from: Math.min(...ends.map((end) => end[low])),
      to: Math.max(...ends.map((end) => end[high])),
    });
  const area = areaOf(sideOf("left", "right"), sideOf("top", "bottom"));
  return area.width > 0 && area.height > 0 ? area : null;
}

/** The width for each height that "4:3" stands for, or null for other words. */
function proportionOf(ratio: string): number | null {
  const [width = 0, height = 0] = ratio.split(":").map(Number);
  return width > 0 && height > 0 ? width / height : null;
}

/** The one of these that is the least wider or higher than wanted. */
export function nearestRatio(
  ratios: readonly string[],
  wanted: number,
): { readonly ratio: string; readonly proportion: number } | null {
  const known = ratios.flatMap((ratio) => {
    const proportion = proportionOf(ratio);
    return proportion === null ? [] : [{ ratio, proportion }];
  });
  const isNearer = Order.mapInput(
    Order.Number,
    ({ proportion }: (typeof known)[number]) =>
      Math.abs(Math.log(proportion / wanted)),
  );
  return Array.isReadonlyArrayNonEmpty(known)
    ? Array.min(known, isNearer)
    : null;
}

export interface Region {
  readonly area: PatchArea;
  /** How large to send it. */
  readonly size: Size;
  /** What to ask the model for, if it can be asked. */
  readonly ratio?: string;
}

const sizeFor = (proportion: number, longEdge: number): Size => ({
  width: Math.max(1, Math.round(longEdge * Math.min(1, proportion))),
  height: Math.max(1, Math.round(longEdge / Math.max(1, proportion))),
});

/**
 * What to send for a painted part. It takes the proportions that the model
 * makes. Where the photo ends too early for that, it is stretched on the way
 * there and back again.
 */
export function regionFor(
  painted: PatchArea,
  photo: Size,
  ratios: readonly string[],
  {
    around,
    leastAround,
    longEdge,
  }: Pick<FillPolicy, "around" | "leastAround" | "longEdge">,
): Region {
  const aspect = photo.width / photo.height;
  const sides = {
    across: { from: painted.left, to: painted.left + painted.width },
    down: { from: painted.top, to: painted.top + painted.height },
  };
  // In heights of the photo from here on.
  const longer = Math.max(painted.width * aspect, painted.height);
  const margin = 2 * Math.max(longer * around, leastAround);
  const width = Math.min(aspect, painted.width * aspect + margin);
  const height = Math.min(1, painted.height + margin);
  const nearest = nearestRatio(ratios, width / height);
  const wanted = nearest?.proportion ?? width / height;
  const area = areaOf(
    grown(sides.across, Math.max(width, height * wanted) / aspect),
    grown(sides.down, Math.max(height, width / wanted)),
  );
  const [left, top] = [round(area.left), round(area.top)];
  return {
    area: {
      ...{ left, top },
      width: Math.min(1 - left, round(area.width)),
      height: Math.min(1 - top, round(area.height)),
    },
    size: sizeFor(wanted, longEdge),
    ...(nearest && { ratio: nearest.ratio }),
  };
}

/** The same part, as the photo is drawn: as large as it is sent, or smaller. */
export function viewOf({ area, size }: Region, photo: Size): View {
  const scale = Math.min(
    1,
    Math.max(
      size.width / (area.width * photo.width),
      size.height / (area.height * photo.height),
    ),
  );
  const [width, height] = [photo.width * scale, photo.height * scale];
  return {
    scale,
    ...{ left: area.left * width, top: area.top * height },
    ...{ width: area.width * width, height: area.height * height },
  };
}

/** Whether an answer has another shape, so that nothing in it is in its place. */
export const isOtherShape = (
  sent: Size,
  made: Size,
  { otherShape }: Pick<FillPolicy, "otherShape">,
): boolean =>
  Math.abs(Math.log((made.width / made.height) * (sent.height / sent.width))) >
  Math.log(1 + otherShape);
