import { BitReader } from "../sensor/bit-reader";

/**
 * Reads the pixels of a compressed RAF, lossless or not.
 *
 * The sensor is cut into strips of 768 columns, each with its own bits. A strip
 * is made of groups of six rows. Their pixels are sorted by color into lines:
 * three of red, six of green, three of blue. Each sample is guessed from those
 * next to it, and the file only says how far off that is. How many bits this
 * takes depends on how far off it was before, where the samples around were as
 * uneven as here.
 */

export interface CompressedHeader {
  readonly isLossless: boolean;
  readonly isXTrans: boolean;
  readonly bits: number;
  readonly width: number;
  readonly height: number;
  readonly strips: number;
}

const Signature = 0x4953;
export const CompressedHeaderLength = 16;
const StripWidth = 768;
const GroupHeight = 6;
const XTransType = 16;

/** What is in front of compressed pixels; `null` when they are not. */
export function readCompressedHeader(data: DataView): CompressedHeader | null {
  if (
    data.byteLength < CompressedHeaderLength ||
    data.getUint16(0) !== Signature
  ) {
    return null;
  }
  const [bits, height] = [data.getUint8(4), data.getUint16(5)];
  const [width, stripWidth] = [data.getUint16(9), data.getUint16(11)];
  const [strips, groups] = [data.getUint8(13), data.getUint16(14)];
  const isKnown =
    [12, 14, 16].includes(bits) &&
    stripWidth === StripWidth &&
    width > 0 &&
    width % 2 === 0 &&
    strips === Math.ceil(width / StripWidth) &&
    height === groups * GroupHeight;
  if (!isKnown) return null;
  return {
    isLossless: data.getUint8(2) === 1,
    isXTrans: data.getUint8(3) === XTransType,
    ...{ bits, width, height, strips },
  };
}

/** Lines that are kept of each color: two before the group, then its own. */
export const Lines = { red: 0, green: 5, blue: 13, all: 18 } as const;

/** Which samples of a line are in the file. All others are only guessed. */
const Coded = { none: 0, first: 1, second: 2, all: 3 } as const;

interface CodedLine {
  readonly line: number;
  /** Of the samples at even places, whether the first and second of two are. */
  readonly coded: number;
}

const red = (line: number, coded: number): CodedLine => ({
  line: Lines.red + 2 + line,
  coded,
});
const green = (line: number, coded: number): CodedLine => ({
  line: Lines.green + 2 + line,
  coded,
});
const blue = (line: number, coded: number): CodedLine => ({
  line: Lines.blue + 2 + line,
  coded,
});

/** The lines of a group, two of which take turns in the file. */
export const XTransOrder: ReadonlyArray<readonly [CodedLine, CodedLine]> = [
  [red(0, Coded.none), green(0, Coded.all)],
  [green(1, Coded.all), blue(0, Coded.none)],
  [red(1, Coded.second), green(2, Coded.none)],
  [green(3, Coded.all), blue(1, Coded.first)],
  [red(2, Coded.first), green(4, Coded.all)],
  [green(5, Coded.none), blue(2, Coded.second)],
];

/** Of a sensor with cells of 2 by 2 pixels, every sample is in the file. */
export const BayerOrder = XTransOrder.map(
  ([one, other]) =>
    [
      { ...one, coded: Coded.all },
      { ...other, coded: Coded.all },
    ] as const,
);

/** Samples at odd places wait for this many at even places. */
export const Lead = 4;

/** How exact samples are, and how uneven their surroundings are said to be. */
export interface Precision {
  /** Values this close to each other are taken for the same. */
  readonly base: number;
  readonly step: number;
  /** How many different corrections there are. */
  readonly corrections: number;
  /** How many bits any of them takes. */
  readonly bits: number;
  /** From -4 to 4 for a difference, which is `highest` lower than its index. */
  readonly levels: Int8Array;
}

const bitsFor = (count: number): number => Math.ceil(Math.log2(count));

export function precisionOf(base: number, highest: number): Precision {
  const steps = [base, 3 * base + 18, 5 * base + 67, 7 * base + 276];
  // Of values with few bits, some steps are out of reach.
  const [same = 0, some = 0, more = 0, most = 0] = steps.reduce<number[]>(
    (sorted, step) => {
      const before = sorted.at(-1) ?? 0;
      const least = sorted.length === 1 ? base + 1 : before;
      return [...sorted, step > highest || step < least ? least : step];
    },
    [],
  );
  const levelOf = (size: number): number => {
    if (size <= same) return 0;
    if (size < some) return 1;
    if (size < more) return 2;
    return size < most ? 3 : 4;
  };
  const step = 2 * base + 1;
  const corrections = Math.floor((highest + 2 * base) / step) + 1;
  return {
    ...{ base, step, corrections, bits: bitsFor(corrections) },
    levels: Int8Array.from({ length: 2 * highest + 1 }, (_, i) =>
      i < highest ? -levelOf(highest - i) : levelOf(i - highest),
    ),
  };
}

/** Kinds of surroundings: of 9 by 9 levels, those with the other sign alike. */
export const Kinds = 41;
/** Fine precisions for even surroundings, and the kinds each tells apart. */
export const FineKinds = 5;
const Fine = 3;

/** How far off guesses were, for every kind of surroundings. */
export interface History {
  readonly sums: Int32Array;
  readonly counts: Int32Array;
}

export function historyOf(kinds: number, { corrections }: Precision): History {
  return {
    sums: new Int32Array(kinds).fill(Math.max(2, (corrections + 32) >> 6)),
    counts: new Int32Array(kinds).fill(1),
  };
}

/** After this many guesses, older ones count half. */
const Memory = 64;

export function remember(history: History, kind: number, off: number): void {
  const { sums, counts } = history;
  sums[kind]! += off;
  if (counts[kind] === Memory) {
    sums[kind]! >>= 1;
    counts[kind]! >>= 1;
  }
  counts[kind]! += 1;
}

/** How many low bits of a correction are written as they are. */
export function lowBitsOf({ sums, counts }: History, kind: number): number {
  const sum = sums[kind]!;
  const count = counts[kind]!;
  let bits = 0;
  while (bits < 15 && count << bits < sum) bits += 1;
  return bits;
}

/** Guess a sample at an even place: `above` it, beside that, and higher up. */
export function guessEven(
  above: number,
  left: number,
  right: number,
  higher: number,
): number {
  const byLeft = Math.abs(left - above);
  const byRight = Math.abs(right - above);
  const byHigher = Math.abs(higher - above);
  // Leave out the one that is least like the sample above.
  if (byLeft > byHigher && byLeft > byRight) {
    return (higher + right + 2 * above) >> 2;
  }
  if (byRight > byLeft && byRight > byHigher) {
    return (higher + left + 2 * above) >> 2;
  }
  return (left + right + 2 * above) >> 2;
}

/** Guess a sample at an odd place, between two that are known. */
export function guessOdd(
  above: number,
  aboveLeft: number,
  aboveRight: number,
  left: number,
  right: number,
): number {
  const isPeak =
    (above > aboveLeft && above > aboveRight) ||
    (above < aboveLeft && above < aboveRight);
  return isPeak ? (left + right + 2 * above) >> 2 : (left + right) >> 1;
}

/** The samples of a group by line, with one more at each end of a line. */
class Strip {
  readonly samples: Uint16Array;
  readonly length: number;
  readonly #stride: number;
  readonly #highest: number;
  readonly #bits: BitReader;
  /** A correction with more zeros in front than this is written whole. */
  readonly #mostZeros: number;
  readonly #fine: ReadonlyArray<
    Precision & { readonly history: History; readonly reach: number }
  >;
  #precision: Precision;
  #history: History;

  constructor(
    bytes: Uint8Array,
    length: number,
    bits: number,
    fine: readonly Precision[],
    precision: Precision,
  ) {
    this.length = length;
    this.#stride = length + 2;
    this.samples = new Uint16Array(this.#stride * Lines.all);
    this.#highest = 2 ** bits - 1;
    this.#bits = new BitReader(bytes);
    this.#mostZeros = 4 * bits - 1;
    this.#fine = fine.map((one) => ({
      ...one,
      history: historyOf(6 * FineKinds, one),
      reach: 5 + one.base,
    }));
    this.#precision = precision;
    this.#history = historyOf(6 * Kinds, precision);
  }

  /** What was learned is of no use at another precision. */
  usePrecision(precision: Precision): void {
    if (precision.base === this.#precision.base) return;
    this.#precision = precision;
    this.#history = historyOf(6 * Kinds, precision);
  }

  /** The two lines before a group are the last two of the one before. */
  startGroup(): void {
    const { red, green, blue, all } = Lines;
    for (const [first, end] of [
      [red, green],
      [green, blue],
      [blue, all],
    ] as const) {
      const [from, to] = [(end - 2) * this.#stride, end * this.#stride];
      this.samples.copyWithin(first * this.#stride, from, to);
    }
  }

  /** Throws a `RangeError` when bits are missing, or many are left. */
  finish(): void {
    this.#bits.finish();
  }

  /** `turn` is which of the six histories they add to, from 0 to 2. */
  readLines([one, other]: readonly [CodedLine, CodedLine], turn: number): void {
    const [first, second] = [this.#open(one.line), this.#open(other.line)];
    const { length } = this;
    for (let even = 0; even < length + 2 * Lead; even += 2) {
      if (even < length) {
        const which = even & 2 ? Coded.second : Coded.first;
        this.#readEven(first + even, turn, (one.coded & which) !== 0);
        this.#readEven(second + even, turn, (other.coded & which) !== 0);
      }
      const odd = even - 2 * Lead + 1;
      if (odd > 0) {
        this.#readOdd(first + odd, turn);
        this.#readOdd(second + odd, turn);
      }
    }
  }

  /** Where the samples of a line start. Beside them go those from above. */
  #open(line: number): number {
    const start = line * this.#stride + 1;
    const above = start - this.#stride;
    this.samples[start - 1] = this.samples[above]!;
    this.samples[start + this.length] = this.samples[above + this.length - 1]!;
    return start;
  }

  #readEven(at: number, turn: number, isCoded: boolean): void {
    const { samples } = this;
    const row = at - this.#stride;
    const above = samples[row]!;
    const left = samples[row - 1]!;
    const right = samples[row + 1]!;
    const higher = samples[row - this.#stride]!;
    const guess = guessEven(above, left, right, higher);
    samples[at] = isCoded
      ? this.#correct(guess, turn, above - higher, left - above)
      : guess;
  }

  #readOdd(at: number, turn: number): void {
    const { samples } = this;
    const row = at - this.#stride;
    const above = samples[row]!;
    const aboveLeft = samples[row - 1]!;
    const left = samples[at - 1]!;
    const guess = guessOdd(
      above,
      aboveLeft,
      samples[row + 1]!,
      left,
      samples[at + 1]!,
    );
    samples[at] = this.#correct(
      guess,
      turn + 3,
      above - aboveLeft,
      aboveLeft - left,
    );
  }

  /** The sample, from its guess and what the file says it is off by. */
  #correct(guess: number, turn: number, one: number, other: number): number {
    const highest = this.#highest;
    let precision = this.#precision;
    let history = this.#history;
    let kinds = Kinds;
    let weight = 9;
    if (precision.base > 0) {
      const size = Math.abs(one) + Math.abs(other);
      const last = Math.min(Fine, precision.base);
      for (let i = 0; i < last; i++) {
        const fine = this.#fine[i]!;
        if (size <= fine.reach) {
          precision = fine;
          history = fine.history;
          kinds = FineKinds;
          weight = 3;
          break;
        }
      }
    }
    const { levels, base, step, corrections } = precision;
    const slope = weight * levels[highest + one]! + levels[highest + other]!;
    const off = this.#readOff(
      precision,
      history,
      turn * kinds + Math.abs(slope),
    );
    let value = slope < 0 ? guess - off * step : guess + off * step;
    if (value < -base) value += corrections * step;
    else if (value > base + highest) value -= corrections * step;
    if (value < 0) return 0;
    return value > highest ? highest : value;
  }

  #readOff(precision: Precision, history: History, kind: number): number {
    const zeros = this.#bits.takeZeros();
    let code;
    if (zeros < this.#mostZeros - precision.bits) {
      const low = lowBitsOf(history, kind);
      code = (zeros << low) | this.#bits.take(low);
    } else {
      code = this.#bits.take(precision.bits) + 1;
    }
    if (code >= precision.corrections) {
      throw new RangeError("No sample is that far off");
    }
    const off = code & 1 ? -1 - (code >> 1) : code >> 1;
    remember(history, kind, Math.abs(off));
    return off;
  }
}

/** How many samples a line has: all colors have as many as green. */
export const lineLengthOf = (isXTrans: boolean): number =>
  isXTrans ? (StripWidth * 2) / 3 : StripWidth / 2;

/** Which sample, among all of a group, each pixel of its rows is. */
export function placesOf(
  isXTrans: boolean,
  pattern: readonly number[],
): Int32Array {
  const stride = lineLengthOf(isXTrans) + 2;
  const firstLines = [Lines.red, Lines.green, Lines.blue];
  return Int32Array.from({ length: GroupHeight * StripWidth }, (_, i) => {
    const [x, y] = [i % StripWidth, Math.floor(i / StripWidth)];
    const color = pattern[y * 6 + (x % 6)]!;
    const line = firstLines[color]! + 2 + (color === 1 ? y : y >> 1);
    const third = x % 3;
    const place = isXTrans
      ? (Math.floor((x * 2) / 3) & ~1) + (third & 1) + (third >> 1)
      : x >> 1;
    return line * stride + 1 + place;
  });
}

const alignTo16 = (length: number): number => (length + 15) & ~15;

/** How exact each group of a strip is, kept once it was worked out. */
function precisionsOf(
  data: DataView,
  { height, bits, strips, isLossless }: CompressedHeader,
) {
  const highest = 2 ** bits - 1;
  const known = new Map<number, Precision>();
  const precisionWith = (base: number): Precision => {
    const precision = known.get(base) ?? precisionOf(base, highest);
    known.set(base, precision);
    return precision;
  };
  const basesAt = CompressedHeaderLength + alignTo16(strips * 4);
  const basesLength = alignTo16(height / GroupHeight);
  return {
    fine: isLossless ? [] : [0, 1, 2].map(precisionWith),
    /** It says so for each group, unless all is lossless. */
    of: (strip: number, group: number): Precision =>
      precisionWith(
        isLossless ? 0 : data.getUint8(basesAt + strip * basesLength + group),
      ),
    /** Where the strips start. */
    end: basesAt + (isLossless ? 0 : strips * basesLength),
  };
}

/** The bytes of each strip, one behind the other. */
function* stripsOf(data: DataView, strips: number, start: number) {
  let at = start;
  for (let strip = 0; strip < strips; strip++) {
    const length = data.getUint32(CompressedHeaderLength + strip * 4);
    if (length === 0 || at + length > data.byteLength) {
      throw new RangeError("A strip is missing");
    }
    yield new Uint8Array(data.buffer, data.byteOffset + at, length);
    at += length;
  }
}

/** Puts a group of lines where its pixels are in the photo. */
function placeGroup(
  pixels: Uint16Array,
  width: number,
  samples: ArrayLike<number>,
  places: Int32Array,
  { top, left }: { readonly top: number; readonly left: number },
): void {
  const columns = Math.min(StripWidth, width - left);
  for (let y = 0; y < GroupHeight; y++) {
    const to = (top + y) * width + left;
    const from = y * StripWidth;
    for (let x = 0; x < columns; x++) {
      pixels[to + x] = samples[places[from + x]!]!;
    }
  }
}

/**
 * The pixels, row by row. `pattern` is which color each of them measures.
 * Throws a `RangeError` for a damaged file.
 */
export function readCompressedPixels(
  data: DataView,
  header: CompressedHeader,
  pattern: readonly number[],
): Uint16Array<ArrayBuffer> {
  const { width, height, bits, strips, isXTrans } = header;
  // Every pixel takes a bit at least. This is asked before there is no room.
  if (width * height > data.byteLength * 8) {
    throw new RangeError("Too large for its data");
  }
  const precisions = precisionsOf(data, header);
  const places = placesOf(isXTrans, pattern);
  const order = isXTrans ? XTransOrder : BayerOrder;
  const lineLength = lineLengthOf(isXTrans);
  const pixels = new Uint16Array(width * height);

  let strip = 0;
  for (const bytes of stripsOf(data, strips, precisions.end)) {
    const first = precisions.of(strip, 0);
    const lines = new Strip(bytes, lineLength, bits, precisions.fine, first);
    const left = strip * StripWidth;
    for (let group = 0; group < height / GroupHeight; group++) {
      lines.usePrecision(precisions.of(strip, group));
      lines.startGroup();
      for (let i = 0; i < order.length; i++) lines.readLines(order[i]!, i % 3);
      const top = group * GroupHeight;
      placeGroup(pixels, width, lines.samples, places, { top, left });
    }
    lines.finish();
    strip++;
  }
  return pixels;
}
