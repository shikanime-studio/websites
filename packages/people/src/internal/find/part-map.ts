import type { Effect } from "effect";
import { Full, PhotoParts } from "@shikanime-studio/images/people";

/**
 * A map of the parts of a photo, put together from looks at the whole of it and
 * then, closer, at some of it.
 */

/** Part of a photo, as fractions of it. */
export interface Area {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export const Whole: Area = { left: 0, top: 0, width: 1, height: 1 };

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** How much of each part is where, a grid for each after the other, up to 1. */
export interface PartGrids extends Size {
  readonly shares: Float32Array;
}

/** Tells the parts of an area of the photo, in a grid of any size. */
export type Look<E, R> = (area: Area) => Effect.Effect<PartGrids, E, R>;

/** Cells of the map along its longest side, unless the photo has fewer. */
const MapSide = 1024;

export function mapSizeOf({ width, height }: Size): Size {
  const scale = Math.min(1, MapSide / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export const emptyMap = ({ width, height }: Size): PartGrids => ({
  ...{ width, height },
  shares: new Float32Array(width * height * PhotoParts.length),
});

/** The part of an area next to its edge where a look at it fades out. */
const Fade = 0.1;

/** How a cell of the map sits along one side of an area. */
function along(cell: number, cells: number, start: number, length: number) {
  const place = (cell + 0.5) / cells;
  const at = (place - start) / length;
  // What is past the edge of the photo is not missing.
  const near = start <= 0 ? 1 : at / Fade;
  const far = start + length >= 1 - 1e-9 ? 1 : (1 - at) / Fade;
  return { at, weight: Math.min(1, near, far) };
}

/** The two cells of a grid that a place is between, and how far along it is. */
function between(at: number, cells: number) {
  const place = Math.min(Math.max(at * cells - 0.5, 0), cells - 1);
  const first = Math.floor(place);
  return { first, second: Math.min(first + 1, cells - 1), by: place - first };
}

/** Lays a look at an area over the map. What it adds up to stays the same. */
export function layOver(map: PartGrids, look: PartGrids, area: Area): void {
  const count = map.width * map.height;
  const seen = look.width * look.height;
  const columns = Array.from({ length: map.width }, (_, x) => {
    const { at, weight } = along(x, map.width, area.left, area.width);
    return { x, weight, ...between(at, look.width) };
  }).filter(({ weight }) => weight > 0);
  for (let y = 0; y < map.height; y++) {
    const row = along(y, map.height, area.top, area.height);
    if (row.weight <= 0) continue;
    const down = between(row.at, look.height);
    const [above, below] = [down.first * look.width, down.second * look.width];
    for (const { x, weight: across, first, second, by } of columns) {
      const weight = Math.min(row.weight, across);
      for (let part = 0; part < PhotoParts.length; part++) {
        const start = part * seen;
        const read = (at: number) => look.shares[start + at]!;
        const upper =
          read(above + first) * (1 - by) + read(above + second) * by;
        const lower =
          read(below + first) * (1 - by) + read(below + second) * by;
        const value = upper * (1 - down.by) + lower * down.by;
        const to = part * count + y * map.width + x;
        map.shares[to] = map.shares[to]! * (1 - weight) + value * weight;
      }
    }
  }
}

/** The map in whole numbers, which add up to all there is at every place. */
export function toBytes({
  width,
  height,
  shares,
}: PartGrids): Uint8Array<ArrayBuffer> {
  const count = width * height;
  const bytes = new Uint8Array(shares.length);
  for (let at = 0; at < count; at++) {
    let total = 0;
    for (let i = at; i < shares.length; i += count) total += shares[i]!;
    let [left, largest] = [Full, at];
    for (let i = at; i < shares.length; i += count) {
      const amount = Math.floor((shares[i]! / (total || 1)) * Full);
      bytes[i] = amount;
      left -= amount;
      if (shares[i]! > shares[largest]!) largest = i;
    }
    bytes[largest]! += left;
  }
  return bytes;
}
