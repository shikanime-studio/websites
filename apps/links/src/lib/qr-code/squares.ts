import type { Version } from "./versions";
import { bitsOf } from "./bytes";

/** Whether a square is dark, by its column and its row. */
export type IsDark = (x: number, y: number) => boolean;

/** What is the same in every code of a size. Undefined where the text goes. */
export type Fixed = (x: number, y: number) => boolean | undefined;

export const sizeOf = ({ number }: Version): number => number * 4 + 17;

const isEven = (value: number) => value % 2 === 0;

/** The large squares in three corners, with the light line around them. */
function cornerAt(size: number): Fixed {
  const middles = [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const;
  return (x, y) => {
    for (const [cx, cy] of middles) {
      const away = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      if (away <= 4) return away !== 2 && away !== 4;
    }
    return undefined;
  };
}

/** The small squares, which are not where a large one is. */
const markAt =
  (size: number, marks: readonly number[]): Fixed =>
  (x, y) => {
    for (const cy of marks) {
      for (const cx of marks) {
        const isCorner =
          (cx === 6 && (cy === 6 || cy === size - 7)) ||
          (cx === size - 7 && cy === 6);
        const away = Math.max(Math.abs(x - cx), Math.abs(y - cy));
        if (!isCorner && away <= 2) return away !== 1;
      }
    }
    return undefined;
  };

/** The two dotted lines that squares are counted by. */
const lineAt: Fixed = (x, y) =>
  x === 6 ? isEven(y) : y === 6 ? isEven(x) : undefined;

/**
 * `value`, of up to six bits, with what is left of it once it is divided by
 * `divisor`, so that a reader can check it.
 */
function checked(value: number, divisor: number): number {
  const top = 31 - Math.clz32(divisor);
  let rest = value << top;
  for (const bit of [5, 4, 3, 2, 1, 0]) {
    const isOver = ((rest >>> (bit + top)) & 1) === 1;
    if (isOver) rest ^= divisor << bit;
  }
  return (value << top) | rest;
}

/** The number of the version, which only the larger ones say. */
function numberAt(number: number, size: number): Fixed {
  const bits = bitsOf(checked(number, 0x1f25), 18).reverse();
  return (x, y) => {
    const [along, across] = x < y ? [x, y] : [y, x];
    const isThere = number >= 7 && along < 6 && across - (size - 11) >= 0;
    if (!isThere || across > size - 9) return undefined;
    return bits[along * 3 + across - (size - 11)] === 1;
  };
}

/** Everything but the text and the mask, for any code of this version. */
export function fixedOf(version: Version): Fixed {
  const size = sizeOf(version);
  const parts = [
    cornerAt(size),
    markAt(size, version.marks),
    lineAt,
    numberAt(version.number, size),
  ];
  return (x, y) => {
    for (const part of parts) {
      const isDark = part(x, y);
      if (isDark !== undefined) return isDark;
    }
    return undefined;
  };
}

/** Keeps what says the mask from being the same in every square. */
const FormatMask = 0b101010000010010;

/** Where the bits that say the mask are, twice, the last bit first. */
const formatPlaces = (size: number) => [
  ...[0, 1, 2, 3, 4, 5, 7, 8].map((y, bit) => ({ x: 8, y, bit })),
  ...[7, 5, 4, 3, 2, 1, 0].map((x, at) => ({ x, y: 8, bit: at + 8 })),
  ...bitsOf(0, 8).map((_, bit) => ({ x: size - 1 - bit, y: 8, bit })),
  ...bitsOf(0, 7).map((_, at) => ({ x: 8, y: size - 7 + at, bit: at + 8 })),
];

/** Which mask is over the text. The level is the second of four, a zero. */
export function formatOf(size: number, mask: number): Map<string, boolean> {
  const format = checked(mask, 0x537) ^ FormatMask;
  return new Map([
    ...formatPlaces(size).map(
      ({ x, y, bit }) => [`${x},${y}`, ((format >> bit) & 1) === 1] as const,
    ),
    // This one is always dark.
    [`8,${size - 8}`, true],
  ]);
}
