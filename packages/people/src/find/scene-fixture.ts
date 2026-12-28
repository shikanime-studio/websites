import type { PhotoPart } from "@shikanime-studio/images/people";
import type { Look, Size } from "./part-map";
import { PhotoParts } from "@shikanime-studio/images/people";
import { Effect } from "effect";
import * as fc from "fast-check";

/** Photos of simple figures, of which it is known what is where. */

/** Someone upright. Lengths are fractions of the height of the photo. */
export interface Figure {
  /** The middle of the face. */
  readonly x: number;
  readonly y: number;
  /** The size of the head. */
  readonly head: number;
}

/** What is at a place, and whose it is. */
export function partAt(
  figures: readonly Figure[],
  photo: Size,
  across: number,
  down: number,
): { part: PhotoPart; figure: number | null } {
  const aspect = photo.width / photo.height;
  for (const [figure, { x, y, head }] of figures.entries()) {
    const [right, below] = [
      Math.abs(across * aspect - x) / head,
      (down - y) / head,
    ];
    if (Math.hypot(right, below) < 0.5) return { part: "face", figure };
    if (Math.hypot(right, below + 0.2) < 0.7) return { part: "hair", figure };
    if (right < 0.3 && below > 0 && below < 0.8)
      return { part: "body", figure };
    if (right < 1 && below >= 0.8 && below < 4) {
      return { part: "clothes", figure };
    }
  }
  return { part: "backdrop", figure: null };
}

const Side = 128;

/** Sees what is at the middle of each cell. */
export const lookAt =
  (figures: readonly Figure[], photo: Size): Look<never, never> =>
  (area) =>
    Effect.sync(() => {
      const shares = new Float32Array(Side * Side * PhotoParts.length);
      for (let at = 0; at < Side * Side; at++) {
        const across = area.left + (((at % Side) + 0.5) / Side) * area.width;
        const row = Math.floor(at / Side);
        const down = area.top + ((row + 0.5) / Side) * area.height;
        const { part } = partAt(figures, photo, across, down);
        shares[PhotoParts.indexOf(part) * Side * Side + at] = 1;
      }
      return { width: Side, height: Side, shares };
    });

/** Up to four figures of different sizes, side by side. */
export const scene = fc
  .record({
    height: fc.integer({ min: 200, max: 400 }),
    aspect: fc.double({ min: 0.8, max: 1.8, noNaN: true }),
    heads: fc.array(
      fc.record({
        size: fc.double({ min: 0.6, max: 1, noNaN: true }),
        y: fc.double({ min: 0.2, max: 0.5, noNaN: true }),
      }),
      { maxLength: 4 },
    ),
  })
  .map(({ height, aspect, heads }) => {
    const room = aspect / Math.max(1, heads.length);
    return {
      photo: { width: Math.round(height * aspect), height },
      figures: heads.map(({ size, y }, index): Figure => ({
        ...{ x: room * (index + 0.5), y },
        head: Math.min(0.25, room / 2.6) * size,
      })),
    };
  });
