import type { History, Precision } from "../codec/raf/raf-compressed";
import {
  BayerOrder,
  FineKinds,
  guessEven,
  guessOdd,
  historyOf,
  Kinds,
  Lead,
  lineLengthOf,
  Lines,
  lowBitsOf,
  placesOf,
  precisionOf,
  remember,
  XTransOrder,
} from "../codec/raf/raf-compressed";
import { BitWriter } from "./bits";

const StripWidth = 768;
const GroupHeight = 6;
const HeaderLength = 16;

export interface CompressedFixture {
  readonly width: number;
  /** A multiple of 6. */
  readonly height: number;
  readonly bits: number;
  readonly data: Uint16Array;
  readonly pattern: readonly number[];
  readonly isXTrans: boolean;
  /** How far off samples may be in a group of a strip; lossless without. */
  readonly bases?: (strip: number, group: number) => number;
}

/** Which sample each pixel is, seen from the sample. -1 is not in the file. */
function pixelsAt(places: Int32Array, count: number): Int32Array {
  const pixels = new Int32Array(count).fill(-1);
  places.forEach((place, pixel) => (pixels[place] = pixel));
  return pixels;
}

/** Writes one strip as a camera would, with what a reader will know by then. */
function writeStrip(
  { width, height, bits, data, pattern, isXTrans, bases }: CompressedFixture,
  strip: number,
): Uint8Array {
  const writer = new BitWriter();
  const highest = 2 ** bits - 1;
  const length = lineLengthOf(isXTrans);
  const stride = length + 2;
  const samples = new Int32Array(stride * Lines.all);
  const pixelOf = pixelsAt(placesOf(isXTrans, pattern), samples.length);
  const order = isXTrans ? XTransOrder : BayerOrder;
  const fine = [0, 1, 2].map((base) => {
    const precision = precisionOf(base, highest);
    return { precision, history: historyOf(6 * FineKinds, precision) };
  });

  const put = (
    precision: Precision,
    history: History,
    kind: number,
    off: number,
  ) => {
    const low = lowBitsOf(history, kind);
    const code = off < 0 ? -2 * off - 1 : 2 * off;
    const most = 4 * bits - 1 - precision.bits;
    if (code >> low < most) {
      writer.put(1, (code >> low) + 1);
      writer.put(code & (2 ** low - 1), low);
    } else {
      writer.put(1, most + 1);
      writer.put(code - 1, precision.bits);
    }
    remember(history, kind, Math.abs(off));
  };

  let precision = precisionOf(bases?.(strip, 0) ?? 0, highest);
  let history = historyOf(6 * Kinds, precision);

  /** Writes how far a sample is from its guess, and gives what is read. */
  const correct = (
    wanted: number,
    guess: number,
    turn: number,
    one: number,
    other: number,
  ): number => {
    let [own, ownHistory, kinds, weight] = [precision, history, Kinds, 9];
    const size = Math.abs(one) + Math.abs(other);
    const finer = fine
      .slice(0, precision.base)
      .find(({ precision: { base } }) => size <= 5 + base);
    if (finer) {
      [own, ownHistory] = [finer.precision, finer.history];
      [kinds, weight] = [FineKinds, 3];
    }
    const { base, step, levels, corrections } = own;
    const slope = weight * levels[highest + one]! + levels[highest + other]!;
    const sign = slope < 0 ? -1 : 1;
    const error = sign * (wanted - guess);
    let off = Math.sign(error) * Math.floor((Math.abs(error) + base) / step);
    const read = guess + sign * off * step;
    // The short way around, as the reader comes back to the range.
    if (off < -(corrections >> 1)) off += corrections;
    else if (off >= (corrections + 1) >> 1) off -= corrections;
    put(own, ownHistory, turn * kinds + Math.abs(slope), off);
    return Math.min(highest, Math.max(0, read));
  };

  for (let group = 0; group < height / GroupHeight; group++) {
    const base = bases?.(strip, group) ?? 0;
    if (base !== precision.base) {
      precision = precisionOf(base, highest);
      history = historyOf(6 * Kinds, precision);
    }
    for (const [first, end] of [
      [Lines.red, Lines.green],
      [Lines.green, Lines.blue],
      [Lines.blue, Lines.all],
    ] as const) {
      samples.copyWithin(first * stride, (end - 2) * stride, end * stride);
    }
    const wantedAt = (at: number, guess: number): number => {
      const pixel = pixelOf[at]!;
      const x = strip * StripWidth + (pixel % StripWidth);
      const y = group * GroupHeight + Math.floor(pixel / StripWidth);
      // Columns past the photo cost least when they are as guessed.
      return x < width ? data[y * width + x]! : guess;
    };
    order.forEach((pair, i) => {
      const turn = i % 3;
      for (const { line } of pair) {
        const start = line * stride + 1;
        samples[start - 1] = samples[start - stride]!;
        samples[start + length] = samples[start - stride + length - 1]!;
      }
      for (let even = 0; even < length + 2 * Lead; even += 2) {
        for (const { line, coded } of pair) {
          if (even >= length) continue;
          const at = line * stride + 1 + even;
          const above = samples[at - stride]!;
          const left = samples[at - stride - 1]!;
          const higher = samples[at - 2 * stride]!;
          const right = samples[at - stride + 1]!;
          const guess = guessEven(above, left, right, higher);
          samples[at] =
            coded & (even & 2 ? 2 : 1)
              ? correct(
                  ...([wantedAt(at, guess), guess, turn] as const),
                  ...([above - higher, left - above] as const),
                )
              : guess;
        }
        const odd = even - 2 * Lead + 1;
        for (const { line } of pair) {
          if (odd < 1) continue;
          const at = line * stride + 1 + odd;
          const above = samples[at - stride]!;
          const aboveLeft = samples[at - stride - 1]!;
          const left = samples[at - 1]!;
          const guess = guessOdd(
            ...([above, aboveLeft, samples[at - stride + 1]!] as const),
            ...([left, samples[at + 1]!] as const),
          );
          samples[at] = correct(
            ...([wantedAt(at, guess), guess, turn + 3] as const),
            ...([above - aboveLeft, aboveLeft - left] as const),
          );
        }
      }
    });
  }
  return writer.finish();
}

const alignTo16 = (length: number): number => (length + 15) & ~15;

/** The compressed pixels of a RAF, as cameras write them. */
export function compressPixels(fixture: CompressedFixture): Uint8Array {
  const { width, height, bits, isXTrans, bases } = fixture;
  const count = Math.ceil(width / StripWidth);
  const groups = height / GroupHeight;
  const strips = Array.from({ length: count }, (_, strip) =>
    writeStrip(fixture, strip),
  );
  const basesAt = HeaderLength + alignTo16(count * 4);
  const dataAt = basesAt + (bases ? count * alignTo16(groups) : 0);
  const sizes = strips.map(({ length }) => alignTo16(length));
  const bytes = new Uint8Array(sizes.reduce((a, b) => a + b, dataAt));
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0x4953);
  bytes.set([bases ? 0 : 1, isXTrans ? 16 : 0, bits], 2);
  view.setUint16(5, height);
  // As wide as whole strips, and then as wide as the photo.
  view.setUint16(7, count * StripWidth);
  view.setUint16(9, width);
  view.setUint16(11, StripWidth);
  view.setUint8(13, count);
  view.setUint16(14, groups);
  let at = dataAt;
  strips.forEach((strip, i) => {
    view.setUint32(HeaderLength + i * 4, sizes[i]!);
    bytes.set(strip, at);
    at += sizes[i]!;
    if (!bases) return;
    for (let group = 0; group < groups; group++) {
      bytes[basesAt + i * alignTo16(groups) + group] = bases(i, group);
    }
  });
  return bytes;
}
