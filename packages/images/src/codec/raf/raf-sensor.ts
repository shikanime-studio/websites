import type { RafDataView } from "./raf";
import type { LensProfile } from "./raf-lens";
import { Result } from "effect";
import { cameraToSrgb } from "./camera-color";
import { readLens } from "./raf-lens";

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
}

/** `diagonal`: a SuperCCD, whose pixels do not sit on rows and columns. */
export type SensorProblem = "malformed" | "compressed" | "diagonal";

const HeaderTag = {
  fullSize: 0x100,
  cropOrigin: 0x110,
  croppedSize: 0x111,
  layout: 0x130,
  pattern: 0x131,
  whiteBalance: 0x2ff0,
} as const;

/** The sensor block is itself a small TIFF file, whose directory is this. */
const SensorTag = {
  directory: 0xf000,
  width: 0xf001,
  height: 0xf002,
  bits: 0xf003,
  bitOrder: 0xf006,
  offset: 0xf007,
  length: 0xf008,
  black: 0xf00a,
  whiteBalance: 0xf00e,
} as const;

const ModelOffset = 28;
const ModelLength = 32;

/** What the low two bits of a layout byte stand for. */
const LayoutColors = [Cfa.blue, Cfa.green, Cfa.red, Cfa.green];
/** Red and green over green and blue, as cameras without the tag have it. */
const DefaultLayout = [2, 3, 1, 0];

/** The 6 by 6 pattern of a 2 by 2 sensor, which is any but an X-Trans. */
const bayerPattern = (layout: readonly number[]): number[] =>
  Array.from({ length: 36 }, (_, i) => {
    const cell = (Math.floor(i / 6) % 2) * 2 + (i % 2);
    return LayoutColors[layout[cell]! & 3]!;
  });

function readModel(view: DataView): string {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + ModelOffset, ModelLength);
  return new TextDecoder().decode(bytes).split("\0", 1)[0]!.trim();
}

/** Tag to position of its value, for the big-endian list in the CFA header. */
function headerTags(view: DataView): Map<number, number> {
  const tags = new Map<number, number>();
  const count = view.getUint32(0);
  let offset = 4;
  for (let i = 0; i < count && offset + 4 <= view.byteLength; i++) {
    tags.set(view.getUint16(offset), offset + 4);
    offset += 4 + view.getUint16(offset + 2);
  }
  return tags;
}

/** How to read a number, by its TIFF type. The others are read as longs. */
const Short = {
  width: 2,
  read: (view: DataView, at: number) => view.getUint16(at, true),
};
const Long = {
  width: 4,
  read: (view: DataView, at: number) => view.getUint32(at, true),
};
const Rational = {
  width: 8,
  read: (view: DataView, at: number) =>
    view.getUint32(at, true) / view.getUint32(at + 4, true),
};
const SignedRational = {
  width: 8,
  read: (view: DataView, at: number) =>
    view.getInt32(at, true) / view.getInt32(at + 4, true),
};
const NumberTypes: Readonly<Record<number, typeof Long>> = {
  3: Short,
  5: Rational,
  10: SignedRational,
};

/** The numbers of every entry of a TIFF directory. */
function directory(view: DataView, start: number): Map<number, number[]> {
  const entries = new Map<number, number[]>();
  const count = view.getUint16(start, true);
  for (let i = 0; i < count; i++) {
    const entry = start + 2 + i * 12;
    const type = view.getUint16(entry + 2, true);
    const { width, read } = NumberTypes[type] ?? Long;
    const length = view.getUint32(entry + 4, true);
    const at =
      length * width <= 4 ? entry + 8 : view.getUint32(entry + 8, true);
    if (length > 64 || at + length * width > view.byteLength) continue;
    const values = Array.from({ length }, (_, n) => read(view, at + n * width));
    entries.set(view.getUint16(entry, true), values);
  }
  return entries;
}

interface SensorBlock {
  readonly width: number;
  readonly height: number;
  readonly bits: number;
  /** Packed pixels start at the high bit of each word, not the low one. */
  readonly highBitFirst: boolean;
  readonly offset: number;
  readonly length: number;
  readonly black: number;
  /** Green, red, blue. */
  readonly whiteBalance: number[] | undefined;
  readonly lens: LensProfile | undefined;
}

const LittleEndianTiff = 0x49492a00;

function readBlock(cfa: DataView, header: DataView): SensorBlock | null {
  const isTiff =
    cfa.byteLength > 8 && cfa.getUint32(0) === LittleEndianTiff;
  if (isTiff) {
    const root = directory(cfa, cfa.getUint32(4, true));
    const [start] = root.get(SensorTag.directory) ?? [];
    if (start === undefined) return null;
    const entries = directory(cfa, start);
    const one = (tag: number) => entries.get(tag)?.[0];
    const [width, height] = [one(SensorTag.width), one(SensorTag.height)];
    const [offset, length] = [one(SensorTag.offset), one(SensorTag.length)];
    if (!width || !height || !offset || !length) return null;
    const blacks = entries.get(SensorTag.black) ?? [0];
    return {
      width,
      height,
      bits: one(SensorTag.bits) ?? 14,
      highBitFirst: one(SensorTag.bitOrder) === 1,
      offset,
      length,
      black: blacks.reduce((sum, value) => sum + value, 0) / blacks.length,
      whiteBalance: entries.get(SensorTag.whiteBalance),
      lens: readLens(entries),
    };
  }

  // Older cameras: bare pixels, sized by the header.
  const size = headerTags(header).get(HeaderTag.fullSize);
  if (size === undefined) return null;
  return {
    height: header.getUint16(size),
    width: header.getUint16(size + 2),
    bits: 14,
    highBitFirst: false,
    offset: 0,
    length: cfa.byteLength,
    black: 0,
    whiteBalance: undefined,
    lens: undefined,
  };
}

const WordBits = 32;

/** Spread out pixels that share bytes: `bits` each, in little-endian words. */
export function unpackPixels(
  packed: DataView,
  count: number,
  bits: number,
  highBitFirst: boolean,
): Uint16Array<ArrayBuffer> {
  const pixels = new Uint16Array(count);
  const mask = 2 ** bits - 1;
  const last = packed.byteLength - 4;
  for (let i = 0; i < count; i++) {
    const position = i * bits;
    const at = Math.floor(position / WordBits) * 4;
    const skipped = position % WordBits;
    const left = WordBits - skipped;
    const word = packed.getUint32(at, true);
    // A pixel may end in the next word.
    const next = left < bits && at < last ? packed.getUint32(at + 4, true) : 0;
    const value = highBitFirst
      ? left < bits
        ? (word << (bits - left)) | (next >>> (WordBits - bits + left))
        : word >>> (left - bits)
      : (word >>> skipped) | (left < bits ? next << left : 0);
    pixels[i] = value & mask;
  }
  return pixels;
}

/** Set in a layout byte when pixels sit on rows and columns. */
const StraightLayout = 8;

/** Read the sensor data of a RAF. Compressed files are recognised, not read. */
export function readSensor(
  view: RafDataView<ArrayBuffer>,
): Result.Result<SensorImage, SensorProblem> {
  const malformed = Result.fail("malformed" as const);
  const header = view.getCfaHeader();
  const cfa = view.getCfa();
  if (!header || !cfa) return malformed;
  try {
    const block = readBlock(cfa, header);
    if (!block) return malformed;
    const tags = headerTags(header);
    const layoutAt = tags.get(HeaderTag.layout);
    const layout =
      layoutAt === undefined
        ? DefaultLayout
        : [0, 1, 2, 3].map((i) => header.getUint8(layoutAt + i));
    if (layoutAt !== undefined && !(layout[1]! & StraightLayout)) {
      return Result.fail("diagonal");
    }

    const { width, height, bits, highBitFirst, offset, length } = block;
    const count = width * height;
    const packedLength = Math.ceil((count * bits) / WordBits) * 4;
    const isPacked = length < count * 2;
    if (length < packedLength) return Result.fail("compressed");
    const byteLength = isPacked ? packedLength : count * 2;
    if (offset + byteLength > cfa.byteLength) return malformed;

    const start = cfa.byteOffset + offset;
    const buffer = cfa.buffer as ArrayBuffer;
    const data = isPacked
      ? unpackPixels(
          new DataView(buffer, start, byteLength),
          count,
          bits,
          highBitFirst,
        )
      : start % 2 === 0
        ? new Uint16Array(buffer, start, count)
        : new Uint16Array(buffer.slice(start, start + byteLength));

    const pair = (tag: number): [number, number] | null => {
      const at = tags.get(tag);
      return at === undefined
        ? null
        : [header.getUint16(at), header.getUint16(at + 2)];
    };
    const [y, x] = pair(HeaderTag.cropOrigin) ?? [0, 0];
    const [cropHeight, cropWidth] =
      pair(HeaderTag.croppedSize) ?? [height, width];

    const patternAt = tags.get(HeaderTag.pattern);
    // Stored backwards.
    const pattern =
      patternAt === undefined
        ? bayerPattern(layout)
        : Array.from({ length: 36 }, (_, i) => header.getUint8(patternAt + 35 - i) & 3);

    // Green, red, blue in the sensor block; green, red, green, blue before.
    const balanceAt = tags.get(HeaderTag.whiteBalance);
    let [green, red, blue] = block.whiteBalance ?? [];
    if (!green && balanceAt !== undefined) {
      green = header.getUint16(balanceAt);
      red = header.getUint16(balanceAt + 2);
      blue = header.getUint16(balanceAt + 6);
    }

    return Result.succeed({
        width,
        height,
        data,
        crop: {
          x,
          y,
          width: Math.min(cropWidth, width - x),
          height: Math.min(cropHeight, height - y),
        },
        pattern,
        black: block.black,
        white: 2 ** bits - 1,
        whiteBalance:
          green && red && blue ? [red / green, 1, blue / green] : [1, 1, 1],
        colorMatrix: cameraToSrgb(readModel(view)),
        lens: block.lens,
    });
  } catch (error) {
    // An offset that leads outside the file.
    if (error instanceof RangeError) return malformed;
    throw error;
  }
}
