import type { Duration } from "effect";

/** How parts of photos are filled by a model. */

export interface FillPolicy {
  /** Longest side of what is sent, and of what comes back, in pixels. */
  readonly longEdge: number;
  /** What providers call a picture of that size. */
  readonly size: string;
  /** How much around the painted part is sent, by the longer side of that. */
  readonly around: number;
  /** The same at the least, by the height of the photo. */
  readonly leastAround: number;
  /** The models to begin with. The first one that is there is taken. */
  readonly models: readonly string[];
  /** How much wider or higher than asked for an answer can be, as a factor. */
  readonly otherShape: number;
  /** By how much colors are moved at most to meet those around, up to 255. */
  readonly mostShift: number;
  /** After that it is given up. */
  readonly patience: Duration.Input;
  /** Of the JPEG that is sent, and of the one that is kept. */
  readonly quality: number;
}

export const fillPolicy: FillPolicy = {
  ...{ longEdge: 1024, size: "1K" },
  ...{ around: 0.5, leastAround: 0.08 },
  // They change a picture for a cent or a few.
  models: [
    "black-forest-labs/flux-3-image-klein",
    "google/gemini-2.5-flash-image",
  ],
  ...{ otherShape: 1.1, mostShift: 24 },
  patience: "4 minutes",
  quality: 0.95,
};
