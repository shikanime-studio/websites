/** Places of a grid that touch, as one. */
export interface Region {
  /** How many places it has. */
  readonly size: number;
  /** The first and the last column and row that it has a place in. */
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  /** Its middle, across and down. */
  readonly middle: readonly [number, number];
}

export interface Regions {
  readonly regions: readonly Region[];
  /** For every place the region it is in, by number, or `None`. */
  readonly labels: Int32Array;
}

export const None = -1;

/** Goes to the places next to one: beside it, above and below. */
export function besides(
  at: number,
  width: number,
  count: number,
  visit: (next: number) => void,
): void {
  const x = at % width;
  if (x > 0) visit(at - 1);
  if (x < width - 1) visit(at + 1);
  if (at >= width) visit(at - width);
  if (at + width < count) visit(at + width);
}

/** The regions of the places that are in, in the order of their first place. */
export function regionsOf(
  isIn: (at: number) => boolean,
  width: number,
  count: number,
): Regions {
  const labels = new Int32Array(count).fill(None);
  const regions: Region[] = [];
  const ahead: number[] = [];
  const visit = (next: number) => {
    if (labels[next] !== None || !isIn(next)) return;
    labels[next] = regions.length;
    ahead.push(next);
  };
  for (let first = 0; first < count; first++) {
    if (labels[first] !== None || !isIn(first)) continue;
    let [size, across, down] = [0, 0, 0];
    let [left, right, top, bottom] = [width, 0, count, 0];
    visit(first);
    for (let at = ahead.pop(); at !== undefined; at = ahead.pop()) {
      const x = at % width;
      const y = Math.floor(at / width);
      size++;
      across += x;
      down += y;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      besides(at, width, count, visit);
    }
    const middle = [across / size, down / size] as const;
    regions.push({ ...{ size, left, right, top, bottom }, middle });
  }
  return { regions, labels };
}

/**
 * Gives every place without a label that of the nearest one that has it, going
 * only through places that are in. Those that cannot be reached stay as is.
 */
export function spread(
  labels: Int32Array,
  isIn: (at: number) => boolean,
  width: number,
): void {
  // In the order they are reached, so that the nearest comes first.
  const reached: number[] = [];
  labels.forEach((label, at) => {
    if (label !== None) reached.push(at);
  });
  for (let i = 0; i < reached.length; i++) {
    const at = reached[i]!;
    besides(at, width, labels.length, (next) => {
      if (labels[next] !== None || !isIn(next)) return;
      labels[next] = labels[at]!;
      reached.push(next);
    });
  }
}
