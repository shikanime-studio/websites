import type { Section } from "./scenes";

/** The rows of the grid: photos, and over those of a scene what it is called. */

export interface PhotoRow {
  readonly _tag: "photos";
  /** The place of its first photo in the list, and how many it has. */
  readonly first: number;
  readonly count: number;
}
export type GridRow =
  | PhotoRow
  | { readonly _tag: "scene"; readonly section: Section };

const rowsOf = (first: number, count: number, columns: number): PhotoRow[] =>
  Array.from({ length: Math.ceil(count / columns) }, (_, row) => ({
    _tag: "photos",
    first: first + row * columns,
    count: Math.min(columns, count - row * columns),
  }));

/** Each scene starts with a row of its own. Without any, photos just follow. */
export const gridRowsOf = (
  count: number,
  columns: number,
  sections: readonly Section[],
): readonly GridRow[] =>
  sections.length === 0
    ? rowsOf(0, count, columns)
    : sections.flatMap((section) => [
        { _tag: "scene", section },
        ...rowsOf(section.first, section.count, columns),
      ]);

/** The first photo of a row, or of the ones under what a scene is called. */
export const firstOf = (row: GridRow): number =>
  row._tag === "photos" ? row.first : row.section.first;

/** The row that a photo is in. */
export const rowOfPhoto = (rows: readonly GridRow[], index: number): number =>
  Math.max(
    0,
    rows.findIndex(
      (row) =>
        row._tag === "photos" &&
        index >= row.first &&
        index < row.first + row.count,
    ),
  );
