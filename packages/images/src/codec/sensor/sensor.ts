import type { LensProfile } from "./lens-profile";

/** What a pixel of the sensor measures. */
export const Cfa = { red: 0, green: 1, blue: 2 } as const;

/** Sensor data, with all it takes to turn it into a color image. */
export interface SensorImage {
  /** The recorded area, whose pixels `data` holds row by row. */
  readonly width: number;
  readonly height: number;
  readonly data: Uint16Array<ArrayBuffer>;
  /** The part of it that is the photo. */
  readonly crop: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /** Which color each pixel measures: 6 by 6, repeated from the top left. */
  readonly pattern: readonly number[];
  readonly black: number;
  readonly white: number;
  /** What to multiply red, green and blue by so that gray is gray. */
  readonly whiteBalance: readonly [number, number, number];
  /** Balanced camera colors to linear sRGB, row by row. */
  readonly colorMatrix: readonly number[];
  /** What the lens did to the photo, if the camera says. */
  readonly lens?: LensProfile | undefined;
  /** The camera says something of the lens that cannot be true. */
  readonly isLensDamaged: boolean;
}

/**
 * `compressed`: in a way that is not known here. `diagonal`: a SuperCCD, whose
 * pixels do not sit on rows and columns.
 */
export type SensorProblem = "malformed" | "compressed" | "diagonal";

/** The 6 by 6 pattern of a sensor that repeats a cell of 2 by 2 pixels. */
export const patternOf = (cell: readonly number[]): number[] =>
  Array.from(
    { length: 36 },
    (_, i) => cell[(Math.floor(i / 6) % 2) * 2 + (i % 2)]!,
  );

const WordBits = 32;

/**
 * A pixel out of the word it starts in, of which `left` bits are its own and of
 * later pixels, and out of the next word, which is 0 if it ends before that.
 */
type Join = (word: number, next: number, left: number, bits: number) => number;

const lowBitFirst: Join = (word, next, left) =>
  (word >>> (WordBits - left)) | (next << left);

const highBitFirst: Join = (word, next, left, bits) =>
  left < bits
    ? (word << (bits - left)) | (next >>> (WordBits - bits + left))
    : word >>> (left - bits);

/** How many bytes packed pixels take, in whole words. */
export const packedLengthOf = (count: number, bits: number): number =>
  Math.ceil((count * bits) / WordBits) * 4;

/** Spread out pixels that share bytes: `bits` each, in little-endian words. */
export function unpackPixels(
  packed: DataView,
  count: number,
  bits: number,
  isHighBitFirst: boolean,
): Uint16Array<ArrayBuffer> {
  const pixels = new Uint16Array(count);
  const join = isHighBitFirst ? highBitFirst : lowBitFirst;
  const mask = 2 ** bits - 1;
  const last = packed.byteLength - 4;
  for (let i = 0; i < count; i++) {
    const position = i * bits;
    const at = Math.floor(position / WordBits) * 4;
    const left = WordBits - (position % WordBits);
    const word = packed.getUint32(at, true);
    // A pixel may end in the next word.
    const next = left < bits && at < last ? packed.getUint32(at + 4, true) : 0;
    pixels[i] = join(word, next, left, bits) & mask;
  }
  return pixels;
}

/** Of a thousand pixels, one may be more than it can. */
const Strays = 0.001;

/** Whether pixels fit their bits, which those of damaged files seldom do. */
export function haveBits(pixels: Uint16Array, bits: number): boolean {
  const highest = 2 ** bits - 1;
  let strays = 0;
  for (let i = 0; i < pixels.length; i++) {
    if (pixels[i]! > highest) strays += 1;
  }
  return strays <= pixels.length * Strays;
}

/** What white balance multiplies red and blue by, at most and at least. */
const Balance = { least: 0.1, most: 20 } as const;

/**
 * Whether these numbers can be of a photo. Wrong ones would still give a
 * picture, but one in other colors or of nothing.
 */
export const isSensible = ({
  crop,
  black,
  white,
  whiteBalance,
}: Pick<SensorImage, "black" | "crop" | "white" | "whiteBalance">): boolean =>
  crop.width > 0 &&
  crop.height > 0 &&
  black >= 0 &&
  black < white / 2 &&
  whiteBalance.every((one) => one >= Balance.least && one <= Balance.most);

/** Pixels of two bytes each, the low one first. */
export function plainPixels(
  { buffer, byteOffset }: DataView<ArrayBuffer>,
  offset: number,
  count: number,
): Uint16Array<ArrayBuffer> {
  const start = byteOffset + offset;
  // An array of shorts starts on an even byte, or is a copy that does.
  return start % 2 === 0
    ? new Uint16Array(buffer, start, count)
    : new Uint16Array(buffer.slice(start, start + count * 2));
}
