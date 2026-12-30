import type { Blemish } from "@shikanime-studio/people";

/** Telling whether two photos show nearly the same. */

/** Cells along each side of what is kept of a photo to compare it. */
export const Cells = 16;
const Channels = 3;
export const LookLength = Cells * Cells * Channels;

/**
 * A photo as very few colors: red, green and blue of each cell, in bytes. It is
 * stretched to a square, so it says nothing of the shape of the photo.
 */
export function lookOf({ width, height, data }: Blemish.Picture): Uint8Array {
  const look = new Uint8Array(LookLength);
  const edge = (cell: number, length: number) =>
    Math.floor((cell * length) / Cells);
  for (let row = 0; row < Cells; row++) {
    for (let column = 0; column < Cells; column++) {
      const [left, top] = [edge(column, width), edge(row, height)];
      const right = Math.max(left + 1, edge(column + 1, width));
      const bottom = Math.max(top + 1, edge(row + 1, height));
      const sums = [0, 0, 0];
      for (let y = top; y < bottom; y++) {
        for (let x = left; x < right; x++) {
          const at = (y * width + x) * 4;
          for (let c = 0; c < Channels; c++) sums[c]! += data[at + c]!;
        }
      }
      const count = (right - left) * (bottom - top);
      const start = (row * Cells + column) * Channels;
      sums.forEach((sum, c) => (look[start + c] = Math.round(sum / count)));
    }
  }
  return look;
}

/** Brightness, and how far it is from grey towards red and blue. */
export interface Layers {
  readonly brightness: Float32Array;
  readonly red: Float32Array;
  readonly blue: Float32Array;
}

/** Each cell with those around it, so that a move by half a cell shows less. */
const smoothed = (layer: Float32Array): Float32Array =>
  layer.map((_, cell) => {
    const [row, column] = [Math.floor(cell / Cells), cell % Cells];
    let [sum, count] = [0, 0];
    for (let y = Math.max(0, row - 1); y <= row + 1 && y < Cells; y++) {
      for (let x = Math.max(0, column - 1); x <= column + 1; x++) {
        if (x >= Cells) break;
        sum += layer[y * Cells + x]!;
        count++;
      }
    }
    return sum / count;
  });

/** What a photo is compared by. Colors are parts of its own brightness. */
export function layersOf(look: Uint8Array): Layers {
  const count = look.length / Channels;
  const brightness = new Float32Array(count);
  const red = new Float32Array(count);
  const blue = new Float32Array(count);
  let sum = 0;
  for (let cell = 0; cell < count; cell++) {
    const [r, g, b] = [0, 1, 2].map((c) => look[cell * Channels + c]!);
    const y = 0.299 * r! + 0.587 * g! + 0.114 * b!;
    brightness[cell] = y;
    red[cell] = r! - y;
    blue[cell] = b! - y;
    sum += y;
  }
  const mean = Math.max(1, sum / count);
  for (let cell = 0; cell < count; cell++) {
    red[cell]! /= mean;
    blue[cell]! /= mean;
  }
  return {
    brightness: smoothed(brightness),
    red: smoothed(red),
    blue: smoothed(blue),
  };
}

/** Added to what photos vary by, so that two empty walls are alike. */
const Grain = 4;
/** Another exposure is still the same photo, so brightness may differ in all. */
const LeastTogether = 0.9;
/** How far colors may be apart, next to the brightness. */
const MostApart = 0.08;
/** How far the camera may have moved, in cells. */
const Moved = 2;

/** Whether they are alike with one moved so many cells. */
function areAlikeMoved(
  a: Layers,
  b: Layers,
  across: number,
  down: number,
): boolean {
  let [count, sumA, sumB, ofA, ofB, both, apart] = [0, 0, 0, 0, 0, 0, 0];
  const [top, bottom] = [Math.max(0, down), Cells + Math.min(0, down)];
  const [left, right] = [Math.max(0, across), Cells + Math.min(0, across)];
  for (let row = top; row < bottom; row++) {
    for (let column = left; column < right; column++) {
      const i = row * Cells + column;
      const j = (row - down) * Cells + column - across;
      const [x, y] = [a.brightness[i]!, b.brightness[j]!];
      count++;
      sumA += x;
      sumB += y;
      ofA += x * x;
      ofB += y * y;
      both += x * y;
      apart +=
        Math.abs(a.red[i]! - b.red[j]!) + Math.abs(a.blue[i]! - b.blue[j]!);
    }
  }
  if (apart / 2 / count > MostApart) return false;
  const varied = (squares: number, sum: number) =>
    Math.max(0, squares - (sum * sum) / count) + Grain * count;
  const together = both - (sumA * sumB) / count + Grain * count;
  return (
    together >= LeastTogether * Math.sqrt(varied(ofA, sumA) * varied(ofB, sumB))
  );
}

/** Whether two photos show nearly the same, also when the camera moved a bit. */
export function areAlike(a: Layers, b: Layers): boolean {
  for (let down = -Moved; down <= Moved; down++) {
    for (let across = -Moved; across <= Moved; across++) {
      if (areAlikeMoved(a, b, across, down)) return true;
    }
  }
  return false;
}

/** A photo is compared with so many sets before it: those of the same moment. */
const Recent = 12;

/**
 * Sets of things that are alike, by their places in the list, with at least two
 * in each. All of a set are like its first, so that it can't drift to others.
 */
export function setsOf<A>(
  items: readonly A[],
  alike: (first: A, other: A) => boolean,
): number[][] {
  const sets: number[][] = [];
  items.forEach((item, index) => {
    const own = sets
      .slice(-Recent)
      .reverse()
      .find(([first]) => alike(items[first!]!, item));
    if (own) own.push(index);
    else sets.push([index]);
  });
  return sets.filter(({ length }) => length > 1);
}
