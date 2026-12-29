import { Result, Schema } from "effect";
import { Base64 } from "effect/encoding";
import { CellStep } from "./level";

/** What covers an object that was removed, as it is kept with the edits. */

/** A square of the hole, and where it is copied from. */
export interface FillCell {
  readonly column: number;
  readonly row: number;
  /** From the square to its source, in pixels of the copy it was found in. */
  readonly across: number;
  readonly down: number;
  /** What to add to the source to match: red, green and blue, from 0 to 1. */
  readonly change: readonly [red: number, green: number, blue: number];
}

export const FillSchema = Schema.Struct({
  /** Where the middle of the first square is, in photo heights. */
  left: Schema.Finite,
  top: Schema.Finite,
  /** From one square to the next, in photo heights. */
  step: Schema.Finite.check(Schema.isGreaterThan(0)),
  /** The squares, as `packCells` writes them. */
  cells: Schema.String,
});
export type Fill = typeof FillSchema.Type;

/** Seven numbers of two bytes each. */
const CellBytes = 14;
/** Small steps of brightness, and still room for four times white. */
const ChangeScale = 8192;
/** More squares in a row than any search makes. */
export const MostColumns = 512;

const within16 = (value: number) =>
  Math.min(Math.max(Math.round(value), -32768), 32767);

/** The squares as a short text. */
export function packCells(cells: readonly FillCell[]): string {
  const view = new DataView(new ArrayBuffer(cells.length * CellBytes));
  cells.forEach(({ column, row, across, down, change }, cell) => {
    const steps = change.map((value) => value * ChangeScale);
    [column, row, across, down, ...steps].forEach((value, i) =>
      view.setInt16(cell * CellBytes + i * 2, within16(value), true),
    );
  });
  return Base64.encode(new Uint8Array(view.buffer));
}

/** The squares of such a text. Of one that is damaged, there are none. */
export function unpackCells(text: string): readonly FillCell[] {
  const bytes = Result.getOrNull(Base64.decode(text));
  if (!bytes || bytes.length % CellBytes > 0) return [];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const cells = Array.from({ length: bytes.length / CellBytes }, (_, cell) => {
    const read = (i: number) => view.getInt16(cell * CellBytes + i * 2, true);
    return {
      ...{ column: read(0), row: read(1), across: read(2), down: read(3) },
      change: [
        read(4) / ChangeScale,
        read(5) / ChangeScale,
        read(6) / ChangeScale,
      ] as const,
    };
  });
  const isPlace = (value: number) => value >= 0 && value < MostColumns;
  return cells.every(({ column, row }) => isPlace(column) && isPlace(row))
    ? cells
    : [];
}

/** A square as the shader reads it. */
export interface GridCell {
  /** From here to the source, as fractions of the photo. */
  readonly shift: readonly [across: number, down: number];
  readonly change: FillCell["change"];
}

export interface Grid {
  /** The middle of the first square, in photo heights. */
  readonly origin: readonly [x: number, y: number];
  readonly columns: number;
  readonly rows: number;
  /** One row after the other, with nothing where the hole is not. */
  readonly cells: ReadonlyArray<GridCell | null>;
}

/** The squares by their place, with sources that are whole pixels away. */
export function gridOf(
  { left, top, step, cells: text }: Fill,
  photo: { readonly width: number; readonly height: number },
): Grid {
  const cells = unpackCells(text);
  if (cells.length === 0) {
    return { origin: [left, top], columns: 0, rows: 0, cells: [] };
  }
  const range = (of: (cell: FillCell) => number) => {
    const values = cells.map(of);
    return values.reduce(
      ([least, most], value) =>
        [Math.min(least, value), Math.max(most, value)] as const,
      [values[0]!, values[0]!] as const,
    );
  };
  const [firstColumn, lastColumn] = range(({ column }) => column);
  const [firstRow, lastRow] = range(({ row }) => row);
  const columns = lastColumn - firstColumn + 1;
  const rows = lastRow - firstRow + 1;
  const grid = Array.from<GridCell | null>({ length: columns * rows }).fill(
    null,
  );
  /** A photo is as sharp as it was only when copied pixel by pixel. */
  const pixel = (step / CellStep) * photo.height;
  for (const { column, row, across, down, change } of cells) {
    grid[(row - firstRow) * columns + column - firstColumn] = {
      shift: [
        Math.round(across * pixel) / photo.width,
        Math.round(down * pixel) / photo.height,
      ],
      change,
    };
  }
  return {
    origin: [left + firstColumn * step, top + firstRow * step],
    ...{ columns, rows, cells: grid },
  };
}
