import type { Spot } from "../graph/overlay";
import type { Area, View } from "../part";
import type { Size } from "../passes/framing";
import type { Fill, FillCell } from "./cells";
import { spotPieces } from "../passes/retouch";
import { packCells } from "./cells";
import { CellStep, Pixel } from "./level";

/** Which part of a photo to look at to remove an object, and at what size. */

/** What was painted over: round, or as long as the stroke. */
type Shape = Pick<Spot, "x" | "y" | "size" | "path">;

/** The most pixels of a hole. More would take long, and much room. */
const MostHole = 25_600;
/** The longest side of what is looked at, in pixels. */
const MostSide = 768;
/** How far around the hole to look, as part of its size, and at the least. */
const Around = 0.75;
const LeastAround = 0.15;

const piecesFor = (shape: Shape, photo: Size) =>
  spotPieces({ ...shape, fromX: shape.x, fromY: shape.y, clone: true }, photo);

/** The part of the photo to look at, drawn large enough and no larger. */
export function viewFor(shape: Shape, photo: Size): View {
  const pieces = piecesFor(shape, photo);
  const { size } = shape;
  const side = (axis: "x" | "y", most: number) => {
    const values = pieces.flatMap(({ start, end }) => [start[axis], end[axis]]);
    const [least, last] = [Math.min(...values), Math.max(...values)];
    const around = Math.max((last - least + 2 * size) * Around, LeastAround);
    const from = Math.min(Math.max(least - size - around, 0), most);
    const to = Math.max(Math.min(last + size + around, most), from);
    return [from, to - from] as const;
  };
  const [left, width] = side("x", photo.width / photo.height);
  const [top, height] = side("y", 1);
  const lengths = pieces.map(({ start, end }) =>
    Math.hypot(end.x - start.x, end.y - start.y),
  );
  const painted =
    lengths.reduce((sum, length) => sum + 2 * size * length, 0) +
    Math.PI * size ** 2;
  /** Pixels for the whole height of the photo. */
  const pixels = Math.min(
    photo.height,
    Math.sqrt(MostHole / painted),
    MostSide / Math.max(width, height),
  );
  return {
    scale: pixels / photo.height,
    ...{ left: left * pixels, top: top * pixels },
    ...{ width: width * pixels, height: height * pixels },
  };
}

/** What was drawn of the photo: `area`, in a drawing of `whole` pixels. */
export interface Drawn {
  readonly area: Area;
  readonly whole: Size;
}

/**
 * What each pixel of a drawing is: of the hole, or of a place that was healed
 * before. That one looks as it should, but the photo has something else there.
 */
export function marksFor(
  hole: Shape,
  healed: readonly Shape[],
  { area, whole }: Drawn,
): Uint8Array<ArrayBuffer> {
  const marks = new Uint8Array(area.width * area.height);
  const mark = (shape: Shape, as: number) => {
    // A pixel that is only touched counts too.
    const reach = shape.size * whole.height + 1;
    for (const { start, end } of piecesFor(shape, whole)) {
      const [fromX, fromY] = [start.x, start.y].map((at) => at * whole.height);
      const [toX, toY] = [end.x, end.y].map((at) => at * whole.height);
      const [alongX, alongY] = [toX! - fromX!, toY! - fromY!];
      const length = Math.max(alongX ** 2 + alongY ** 2, 1e-9);
      const rows = [fromY!, toY!].map((y) => y - area.top);
      const columns = [fromX!, toX!].map((x) => x - area.left);
      const lastRow = Math.min(area.height, Math.max(...rows) + reach);
      const lastColumn = Math.min(area.width, Math.max(...columns) + reach);
      const firstColumn = Math.max(0, Math.floor(Math.min(...columns) - reach));
      for (
        let row = Math.max(0, Math.floor(Math.min(...rows) - reach));
        row < lastRow;
        row++
      ) {
        for (let column = firstColumn; column < lastColumn; column++) {
          const x = column + area.left + 0.5 - fromX!;
          const y = row + area.top + 0.5 - fromY!;
          const along = (x * alongX + y * alongY) / length;
          const nearest = Math.min(Math.max(along, 0), 1);
          const away = Math.hypot(x - alongX * nearest, y - alongY * nearest);
          if (away <= reach) marks[row * area.width + column] = as;
        }
      }
    }
  };
  healed.forEach((shape) => mark(shape, Pixel.barred));
  mark(hole, Pixel.hole);
  return marks;
}

/** What was found in a drawing, for a photo of any size. */
export const fillOf = (
  cells: readonly FillCell[],
  { area, whole }: Drawn,
): Fill => ({
  left: (area.left + 0.5) / whole.height,
  top: (area.top + 0.5) / whole.height,
  step: CellStep / whole.height,
  cells: packCells(cells),
});
