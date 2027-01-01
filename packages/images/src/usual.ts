import type { Duration } from "effect";

/** What this package does when the app that uses it doesn't say otherwise. */

/** Pictures on the GPU that are kept from one drawing to the next. */
export interface PictureLimits {
  /** One with no side longer than this is small, and takes little memory. */
  readonly smallSide: number;
  /** The sizes that textures to draw in are kept ready for. */
  readonly sizes: number;
  readonly smallSizes: number;
  /** What pictures of steps take together, and how many there are. */
  readonly bytes: number;
  readonly large: number;
  readonly small: number;
  /**
   * About how many pixels are drawn at once of a drawing that is larger than
   * what is shown. Between two such bands, others can draw.
   */
  readonly bandPixels: number;
}
/**
 * The whole photo and the part in view are drawn in turns, and small pictures of
 * its steps in between. At the size of a phone a picture takes some 15 MB, and
 * at that of a large screen up to 80. Of a photo that is zoomed in, the whole
 * and the part in view each have a few.
 */
export const usualPictures: PictureLimits = {
  smallSide: 256,
  sizes: 2,
  smallSizes: 4,
  bytes: 256 * 1024 * 1024,
  large: 6,
  small: 32,
  bandPixels: 4 * 1024 * 1024,
};

/** How long a page waits for drawings. */
export interface DrawingPatience {
  /**
   * With effects that someone added. Drawings without such effects take as long
   * as they need.
   */
  readonly added: Duration.Input;
  /**
   * How long a drawing has to be the newest before it is drawn again as a file
   * will show it. While a slider moves, each step of it comes sooner.
   */
  readonly rest: Duration.Input;
  /** After the GPU was lost, which fails the frame it was on. */
  readonly again: { readonly pause: Duration.Input; readonly times: number };
}
/**
 * A slow GPU has done with any effects that end in this time, also when it
 * starts over in between.
 */
export const usualPatience: DrawingPatience = {
  added: "20 seconds",
  rest: "150 millis",
  again: { pause: "100 millis", times: 3 },
};

/** How working copies of photos are written. */
export interface CopyOptions {
  /** The bytes that are in memory at once. */
  readonly chunk: number;
  /** Edits this close together share one flush to disk. */
  readonly flushAfter: Duration.Input;
}
export const usualCopies: CopyOptions = {
  chunk: 4 * 1024 * 1024,
  flushAfter: "250 millis",
};

/** The bytes in memory at once, when a part of a file moves within it. */
export const usualMoved = 1024 * 1024;

/** How far notes in a photo are read. Anyone may have made the photo. */
export interface NotesLimits {
  /** Read at first. Most often the notes are within these bytes. */
  readonly first: number;
  /** Some cameras put a second small picture among the notes. */
  readonly most: number;
}
export const usualNotes: NotesLimits = {
  first: 128 * 1024,
  most: 32 * 1024 * 1024,
};

/**
 * A longer one is no packet of XMP. Lightroom's masks and the edits of a photo
 * with much healing take some megabytes.
 */
export const usualPacket = 32 * 1024 * 1024;
