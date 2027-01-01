import { Array } from "effect";

/** Cards of any height, in two columns on a phone and up to five. */
export const galleryColumns =
  "columns-2 gap-3 md:columns-3 lg:columns-4 xl:columns-5";

/** So many cards share their columns, as columns balance all that is in them. */
const sheetCards = 40;

/** The cards in parts that are drawn by themselves, once they come in sight. */
export const sheetsOf = <A>(cards: readonly A[]): readonly (readonly A[])[] =>
  Array.chunksOf(cards, sheetCards);

export const galleryItem = "mb-4 break-inside-avoid";
